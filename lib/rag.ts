/**
 * Retrieval-Augmented Generation core.
 *
 * Owns everything that touches the `document_chunks.embedding` pgvector column.
 * That column is declared `Unsupported("vector(768)")` in the Prisma schema, so
 * Prisma's typed client cannot read or write it — every vector operation here
 * goes through raw SQL.
 *
 * Two entry points:
 *  - {@link ingestDocument}  chunk → embed → store
 *  - {@link retrieveChunks}  hybrid retrieval — cosine nearest-neighbour search
 *    fused with Postgres full-text search via Reciprocal Rank Fusion
 *
 * The embedding provider is pinned per project (`Project.embedProvider`) so all
 * of a project's chunks share one embedding space.
 *
 * {@link augmentSystemPrompt} does not send every chat turn through retrieval.
 * Similarity search returns a fixed `topK` slice and embeddings do not encode
 * cardinality, so it can never answer "how many", "list every", or "which is
 * newest". Those queries are routed to SQL aggregates instead — see
 * `lib/rag-intent.ts` for the routing rule and `lib/rag-stats.ts` for the
 * aggregates themselves.
 */

import { chunkText } from "@/lib/chunking";
import {
  EMBEDDING_DIMENSIONS,
  embedDocuments,
  embedQuery,
  isEmbeddingProvider,
  type EmbeddingKeys,
  type EmbeddingProvider,
} from "@/lib/embeddings";
import { RagError } from "@/lib/errors";
import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { classifyRagIntent, type RagIntent } from "@/lib/rag-intent";
import {
  buildFactsContext,
  collectKnowledgeBaseFacts,
  getCorpusStats,
  type CorpusStats,
} from "@/lib/rag-stats";
import { extractDocumentOutline } from "@/lib/structure";

export { RagError };
export type { RagIntent };

/** Default number of chunks pulled into the model's context. */
export const DEFAULT_TOP_K = 5;
/** Upper bound on `topK`, to keep the injected context from swamping the prompt. */
export const MAX_TOP_K = 20;

/** Interactive-transaction budget for ingestion. Generous: a large document writes many rows. */
const INGEST_TRANSACTION_TIMEOUT_MS = 120_000;
const INGEST_TRANSACTION_MAX_WAIT_MS = 15_000;

/**
 * Rows per `UPDATE ... FROM (VALUES ...)` statement when writing vectors.
 *
 * Each row carries 768 floats (~9 KB of SQL text), so a single statement for a
 * book-length document would be tens of megabytes. Batching keeps statements
 * a sane size without giving up the set-based update.
 */
const VECTOR_WRITE_BATCH_SIZE = 100;

/** Splits `items` into consecutive groups of at most `size`. */
function batched<T>(items: T[], size: number): T[][] {
  const batches: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    batches.push(items.slice(index, index + size));
  }
  return batches;
}

/** A chunk returned by similarity search, joined with its parent document's title. */
export interface RetrievedChunk {
  id: string;
  content: string;
  chunkIndex: number;
  documentId: string;
  documentTitle: string;
  /** Cosine similarity in [-1, 1]; 1 means identical direction. */
  similarity: number;
}

/**
 * Serializes a vector into pgvector's text input format, e.g. `[0.1,-0.2,0.3]`.
 *
 * Values are validated as finite numbers. They originate from an embedding
 * provider rather than user input, but this keeps a `NaN` or `Infinity` from
 * silently reaching the database as an unparseable literal.
 *
 * @throws RagError When any component is not a finite number.
 */
export function toPgVector(vector: number[]): string {
  for (const value of vector) {
    if (!Number.isFinite(value)) {
      throw new RagError("Embedding contains a non-finite value", 502);
    }
  }
  return `[${vector.join(",")}]`;
}

/** A project's resolved embedding configuration plus the credentials it needs. */
interface ProjectEmbeddingConfig {
  provider: EmbeddingProvider;
  modelId: string;
  keys: EmbeddingKeys;
}

/**
 * Loads a project's embedding provider/model and resolves its API keys by
 * following `ProjectApiKeys → GlobalApiKeys` — the same chain used by the chat route.
 *
 * @throws RagError 404 when the project does not exist; 400 when its provider is invalid.
 */
async function resolveProjectEmbeddingConfig(projectId: string): Promise<ProjectEmbeddingConfig> {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      embedProvider: true,
      embedModel: true,
      apiKeys: { select: { globalApiKeys: true } },
    },
  });

  if (!project) throw new RagError("Project not found", 404);

  if (!isEmbeddingProvider(project.embedProvider)) {
    throw new RagError(`Project has an unsupported embedding provider: ${project.embedProvider}`);
  }

  const globalKeys = project.apiKeys?.globalApiKeys ?? null;

  return {
    provider: project.embedProvider,
    modelId: project.embedModel,
    keys: { google: globalKeys?.google, ollamaUrl: globalKeys?.ollamaUrl },
  };
}

/** Result of a successful ingestion. */
export interface IngestedDocument {
  id: string;
  title: string;
  sourceType: string;
  projectId: string;
  createdAt: Date;
  updatedAt: Date;
  chunkCount: number;
}

/**
 * Chunks `content`, embeds every chunk, and stores the document with its vectors.
 *
 * Embedding happens *before* the transaction opens — it is the slow, network-bound
 * step and must not hold a database transaction open. Vectors are then written in
 * one set-based `UPDATE ... FROM (VALUES ...)` rather than a statement per chunk.
 *
 * @throws RagError When the project is missing, the content yields no chunks, or
 *   the provider returns the wrong number of vectors.
 */
export async function ingestDocument(args: {
  projectId: string;
  title: string;
  content: string;
  sourceType?: string;
}): Promise<IngestedDocument> {
  const { projectId, title, content, sourceType = "paste" } = args;

  const config = await resolveProjectEmbeddingConfig(projectId);

  const chunks = chunkText(content);
  if (chunks.length === 0) throw new RagError("`content` produced no chunks");

  const sections = extractDocumentOutline(content);

  // Embed outside the transaction: it is the slow, network-bound step and must
  // not hold a database transaction open.
  let embeddings: number[][];
  try {
    embeddings = await embedDocuments({ ...config, values: chunks });
  } catch (error) {
    // Surface the provider's own message (bad key, model not pulled, overload)
    // instead of collapsing it into a generic 500.
    const reason = error instanceof Error ? error.message : "unknown error";
    throw new RagError(
      `Embedding failed via "${config.provider}" model "${config.modelId}": ${reason}`,
      502
    );
  }

  if (embeddings.length !== chunks.length) {
    throw new RagError("Embedding provider returned a mismatched number of vectors", 502);
  }

  return prisma.$transaction(
    async (tx) => {
      const document = await tx.document.create({
        // Sections come from the *raw* text, before chunking. Extracting them
        // later from the stored chunks would miss any heading a chunk boundary
        // happened to split.
        data: { projectId, title, sourceType, sections },
      });

      const rows = await tx.documentChunk.createManyAndReturn({
        data: chunks.map((chunkContent, chunkIndex) => ({
          content: chunkContent,
          chunkIndex,
          documentId: document.id,
          projectId,
        })),
        select: { id: true, chunkIndex: true },
      });

      // `embedding` is an Unsupported() column — unreachable from the typed client.
      // Index by chunkIndex so this stays correct regardless of returned row order.
      // Batched so a book-length document doesn't build one enormous statement.
      for (const batch of batched(rows, VECTOR_WRITE_BATCH_SIZE)) {
        const values = Prisma.join(
          batch.map(
            (row) => Prisma.sql`(${row.id}::text, ${toPgVector(embeddings[row.chunkIndex])}::vector)`
          )
        );

        await tx.$executeRaw`
          UPDATE document_chunks AS c
          SET embedding = v.embedding
          FROM (VALUES ${values}) AS v(id, embedding)
          WHERE c.id = v.id
        `;
      }

      return { ...document, chunkCount: rows.length };
    },
    { timeout: INGEST_TRANSACTION_TIMEOUT_MS, maxWait: INGEST_TRANSACTION_MAX_WAIT_MS }
  );
}

/**
 * Which search arms {@link retrieveChunks} runs.
 *
 * - `hybrid` (default): vector similarity + Postgres full-text, fused with RRF.
 * - `vector`: cosine nearest-neighbour only. Kept so the eval harness can
 *   measure what the full-text arm actually buys (`npm run rag:eval`).
 */
export type RetrievalMode = "hybrid" | "vector";

/**
 * RRF's rank-smoothing constant, from the original paper (Cormack et al. 2009).
 * A document's fused score is Σ 1/(k + rank) over the lists that contain it.
 * 60 keeps a #1 rank from dominating: 1/61 vs 1/62 is a gentle slope, so a chunk
 * ranked well by *both* arms beats a chunk ranked #1 by only one.
 */
const RRF_K = 60;

/**
 * Candidates each arm contributes before fusion. Wider than any final `topK`
 * so a chunk that is mediocre in one list can still be rescued by the other.
 */
const HYBRID_POOL_SIZE = 30;

/**
 * Finds the chunks most relevant to `query` within one project.
 *
 * Two search arms, fused with Reciprocal Rank Fusion (`1/(RRF_K + rank)` summed
 * across arms):
 *
 * - **Vector**: pgvector cosine distance `<=>`, backed by the
 *   `document_chunks_embedding_idx` HNSW index. Catches paraphrases — queries
 *   that share no words with the answer.
 * - **Full-text**: `tsv @@ websearch_to_tsquery`, backed by the
 *   `document_chunks_tsv_idx` GIN index. Catches exact tokens — names, codes,
 *   rare terms — that embeddings blur away.
 *
 * `similarity` is still reported as `1 - cosine distance` regardless of which
 * arm surfaced the chunk, so the UI's source display keeps its meaning.
 *
 * @param topK Clamped to [1, {@link MAX_TOP_K}].
 * @returns Chunks ordered most-relevant first. Empty when `query` is blank.
 */
export async function retrieveChunks(args: {
  projectId: string;
  query: string;
  topK?: number;
  mode?: RetrievalMode;
}): Promise<RetrievedChunk[]> {
  const { projectId, query, mode = "hybrid" } = args;

  const trimmedQuery = query.trim();
  if (trimmedQuery.length === 0) return [];

  const topK = Math.min(Math.max(Math.trunc(args.topK ?? DEFAULT_TOP_K), 1), MAX_TOP_K);

  const config = await resolveProjectEmbeddingConfig(projectId);
  const queryVector = toPgVector(await embedQuery({ ...config, value: trimmedQuery }));

  if (mode === "vector") {
    return prisma.$queryRaw<RetrievedChunk[]>`
      SELECT
        c."id",
        c."content",
        c."chunkIndex",
        c."documentId",
        d."title" AS "documentTitle",
        1 - (c."embedding" <=> ${queryVector}::vector) AS "similarity"
      FROM "document_chunks" AS c
      JOIN "documents" AS d ON d."id" = c."documentId"
      WHERE c."projectId" = ${projectId}
        AND c."embedding" IS NOT NULL
      ORDER BY c."embedding" <=> ${queryVector}::vector
      LIMIT ${topK}
    `;
  }

  // Each arm is an ordered LIMIT subquery so its index (HNSW / GIN) drives the
  // scan; ROW_NUMBER then assigns ranks in the outer layer. FULL OUTER JOIN
  // keeps chunks found by only one arm — COALESCE treats "absent from a list"
  // as contributing zero, per RRF.
  return prisma.$queryRaw<RetrievedChunk[]>`
    WITH "vec" AS (
      SELECT "id", ROW_NUMBER() OVER (ORDER BY "distance") AS "rank"
      FROM (
        SELECT c."id", c."embedding" <=> ${queryVector}::vector AS "distance"
        FROM "document_chunks" AS c
        WHERE c."projectId" = ${projectId}
          AND c."embedding" IS NOT NULL
        ORDER BY c."embedding" <=> ${queryVector}::vector
        LIMIT ${HYBRID_POOL_SIZE}
      ) AS "v"
    ),
    "fts" AS (
      SELECT "id", ROW_NUMBER() OVER (ORDER BY "textRank" DESC) AS "rank"
      FROM (
        SELECT
          c."id",
          ts_rank_cd(c."tsv", websearch_to_tsquery('english', ${trimmedQuery})) AS "textRank"
        FROM "document_chunks" AS c
        WHERE c."projectId" = ${projectId}
          AND c."tsv" @@ websearch_to_tsquery('english', ${trimmedQuery})
        ORDER BY "textRank" DESC
        LIMIT ${HYBRID_POOL_SIZE}
      ) AS "f"
    )
    SELECT
      c."id",
      c."content",
      c."chunkIndex",
      c."documentId",
      d."title" AS "documentTitle",
      1 - (c."embedding" <=> ${queryVector}::vector) AS "similarity"
    FROM "vec"
    FULL OUTER JOIN "fts" ON "fts"."id" = "vec"."id"
    JOIN "document_chunks" AS c ON c."id" = COALESCE("vec"."id", "fts"."id")
    JOIN "documents" AS d ON d."id" = c."documentId"
    ORDER BY
      COALESCE(1.0 / (${RRF_K} + "vec"."rank"), 0)
        + COALESCE(1.0 / (${RRF_K} + "fts"."rank"), 0) DESC
    LIMIT ${topK}
  `;
}

/**
 * Number of embedded chunks in a project. Used to decide whether a chat request
 * should bother running retrieval at all.
 */
export async function countProjectChunks(projectId: string): Promise<number> {
  return prisma.documentChunk.count({ where: { projectId } });
}

/**
 * Renders retrieved chunks as a markdown block for injection into the system prompt.
 *
 * Each chunk is attributed to its source document so the model can cite it and so
 * a human reading the prompt can trace an answer back to its origin.
 *
 * The preamble states that the excerpts are a top-k *sample*. Left unsaid, a model
 * asked "how many chunks discuss X" answers with however many excerpts it was
 * given, and a model asked "is X in the knowledge base" concludes "no" from a
 * sample that simply ranked X below the cut. Naming the corpus size makes both
 * mistakes visibly wrong from inside the prompt.
 *
 * @param corpus Row counts for the whole knowledge base, used to size the sample.
 * @returns An empty string when there is nothing to inject.
 */
export function buildRagContext(chunks: RetrievedChunk[], corpus?: CorpusStats): string {
  if (chunks.length === 0) return "";

  const sections = chunks.map(
    (chunk, index) =>
      `### Source ${index + 1}: ${chunk.documentTitle} (chunk ${chunk.chunkIndex})\n${chunk.content}`
  );

  const scope = corpus
    ? `the ${chunks.length} chunks most semantically similar to the user's question, out of ${corpus.chunkCount} chunk(s) across ${corpus.documentCount} document(s)`
    : `the ${chunks.length} chunks most semantically similar to the user's question`;

  return [
    "# Retrieved context",
    `The excerpts below are ${scope}.`,
    "They are a sample of the knowledge base, not all of it. Do not count them, do not",
    "treat them as a complete list, and do not conclude that something is absent from the",
    "knowledge base merely because it is missing here. Use them when they are relevant,",
    "and say so plainly if they do not contain the answer.",
    "",
    ...sections,
  ].join("\n");
}

/** Everything the caller needs to know about a retrieval performed during chat. */
export interface RagAugmentation {
  /** The system prompt with retrieved context prepended, or the original when nothing matched. */
  system: string | undefined;
  /** The chunks that were injected, for display as sources in the UI. Empty for pure aggregates. */
  sources: RetrievedChunk[];
  /** Which path the query took. Exposed for debugging retrieval quality. */
  intent: RagIntent;
}

/**
 * Answers a chat turn's information needs and merges the result into the system prompt.
 *
 * The query is classified first (see `lib/rag-intent.ts`), which decides what work
 * runs:
 *
 * | Intent      | SQL aggregates | Vector search |
 * | ----------- | -------------- | ------------- |
 * | `semantic`  | no             | yes           |
 * | `aggregate` | yes            | no            |
 * | `hybrid`    | yes            | yes           |
 *
 * A pure aggregate skips the embedding round-trip entirely: nothing about "how many
 * documents do I have?" is answerable from a nearest-neighbour search, so paying a
 * provider to embed it would buy only latency and noise.
 *
 * Degrades to a no-op — returning `baseSystem` untouched — when the project has no
 * embedded chunks, when the query is blank, or when nothing at all was found. A
 * retrieval failure must never take down the chat, so errors are logged and swallowed.
 */
export async function augmentSystemPrompt(args: {
  projectId: string;
  query: string;
  baseSystem?: string;
  topK?: number;
}): Promise<RagAugmentation> {
  const { projectId, query, baseSystem, topK } = args;
  const fallback: RagAugmentation = {
    system: baseSystem || undefined,
    sources: [],
    intent: "semantic",
  };

  if (query.trim().length === 0) return fallback;

  try {
    // Loaded up front: it decides whether there is a knowledge base at all, and
    // both branches below want the totals anyway.
    const corpus = await getCorpusStats(projectId);
    if (corpus.chunkCount === 0) return fallback;

    const { intent, facts, terms, sectionRefs } = classifyRagIntent(query);

    const [factsContext, sources] = await Promise.all([
      intent === "semantic"
        ? Promise.resolve("")
        : collectKnowledgeBaseFacts({ projectId, facts, terms, corpus, sectionRefs }).then(
            buildFactsContext
          ),
      intent === "aggregate"
        ? Promise.resolve<RetrievedChunk[]>([])
        : retrieveChunks({ projectId, query, topK }),
    ]);

    const ragContext = [factsContext, buildRagContext(sources, corpus)]
      .filter((block) => block.length > 0)
      .join("\n\n---\n\n");

    if (ragContext.length === 0) return { ...fallback, intent };

    const system = baseSystem ? `${ragContext}\n\n---\n\n${baseSystem}` : ragContext;

    return { system, sources, intent };
  } catch (error) {
    // Retrieval is an enhancement; a failure here should degrade, not break, the chat.
    console.error("RAG retrieval failed, continuing without context:", error);
    return fallback;
  }
}

/** Re-exported so callers can validate dimension expectations without a second import. */
export { EMBEDDING_DIMENSIONS };
