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
 *  - {@link retrieveChunks}  embed query → cosine nearest-neighbour search
 *
 * The embedding provider is pinned per project (`Project.embedProvider`) so all
 * of a project's chunks share one embedding space.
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

export { RagError };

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
        data: { projectId, title, sourceType },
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
 * Finds the chunks most semantically similar to `query` within one project.
 *
 * Ordering uses pgvector's cosine-distance operator `<=>`, which is backed by the
 * `document_chunks_embedding_idx` HNSW index. Similarity is reported as
 * `1 - distance`. Cosine distance is scale-invariant, so vectors need no
 * normalization beforehand.
 *
 * @param topK Clamped to [1, {@link MAX_TOP_K}].
 * @returns Chunks ordered most-similar first. Empty when `query` is blank.
 */
export async function retrieveChunks(args: {
  projectId: string;
  query: string;
  topK?: number;
}): Promise<RetrievedChunk[]> {
  const { projectId, query } = args;

  const trimmedQuery = query.trim();
  if (trimmedQuery.length === 0) return [];

  const topK = Math.min(Math.max(Math.trunc(args.topK ?? DEFAULT_TOP_K), 1), MAX_TOP_K);

  const config = await resolveProjectEmbeddingConfig(projectId);
  const queryVector = toPgVector(await embedQuery({ ...config, value: trimmedQuery }));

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
 * @returns An empty string when there is nothing to inject.
 */
export function buildRagContext(chunks: RetrievedChunk[]): string {
  if (chunks.length === 0) return "";

  const sections = chunks.map(
    (chunk, index) =>
      `### Source ${index + 1}: ${chunk.documentTitle} (chunk ${chunk.chunkIndex})\n${chunk.content}`
  );

  return [
    "# Retrieved context",
    "The following excerpts were retrieved from the project's knowledge base because they",
    "are semantically similar to the user's question. Use them when they are relevant, and",
    "say so plainly if they do not contain the answer.",
    "",
    ...sections,
  ].join("\n");
}

/** Everything the caller needs to know about a retrieval performed during chat. */
export interface RagAugmentation {
  /** The system prompt with retrieved context prepended, or the original when nothing matched. */
  system: string | undefined;
  /** The chunks that were injected, for display as sources in the UI. */
  sources: RetrievedChunk[];
}

/**
 * Runs retrieval for a chat turn and merges the result into the system prompt.
 *
 * Degrades to a no-op — returning `baseSystem` untouched — when the project has no
 * embedded chunks, when the query is blank, or when retrieval finds nothing. A
 * retrieval failure must never take down the chat, so errors are logged and swallowed.
 */
export async function augmentSystemPrompt(args: {
  projectId: string;
  query: string;
  baseSystem?: string;
  topK?: number;
}): Promise<RagAugmentation> {
  const { projectId, query, baseSystem, topK } = args;
  const fallback: RagAugmentation = { system: baseSystem || undefined, sources: [] };

  if (query.trim().length === 0) return fallback;

  try {
    if ((await countProjectChunks(projectId)) === 0) return fallback;

    const sources = await retrieveChunks({ projectId, query, topK });
    if (sources.length === 0) return fallback;

    const ragContext = buildRagContext(sources);
    const system = baseSystem ? `${ragContext}\n\n---\n\n${baseSystem}` : ragContext;

    return { system, sources };
  } catch (error) {
    // Retrieval is an enhancement; a failure here should degrade, not break, the chat.
    console.error("RAG retrieval failed, continuing without context:", error);
    return fallback;
  }
}

/** Re-exported so callers can validate dimension expectations without a second import. */
export { EMBEDDING_DIMENSIONS };
