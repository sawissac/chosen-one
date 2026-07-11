/**
 * Exact, corpus-wide figures about a project's knowledge base.
 *
 * This is the half of RAG that vector search cannot do. Every function here
 * aggregates over *all* rows with SQL — `COUNT`, `GROUP BY`, `ORDER BY` — rather
 * than over the top-k slice a similarity search returns. See `lib/rag-intent.ts`
 * for which queries get routed here.
 *
 * The surface is a fixed, bounded set of aggregates, not text-to-SQL. The model
 * chooses nothing; the classifier picks from {@link AggregateFact} and every
 * value that reaches the database does so as a bound parameter. That rules out
 * injection and unbounded scans by construction, at the cost of only answering
 * questions this module was written to answer.
 */

import type { SummaryStatus } from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import type { AggregateFact, SectionRef } from "@/lib/rag-intent";
import { summariseSections, type DocumentSection, type SectionKindSummary } from "@/lib/structure";

/**
 * Documents rendered into the prompt for an exhaustive listing.
 *
 * A knowledge base larger than this cannot be listed in full without swamping
 * the context, so the block reports the true total alongside the truncation.
 */
export const DOCUMENT_LIST_LIMIT = 100;

/** Per-document rows shown for one term. The total count is always exact. */
export const TERM_DOCUMENT_BREAKDOWN_LIMIT = 20;

/** Row counts for a project's knowledge base. */
export interface CorpusStats {
  documentCount: number;
  chunkCount: number;
}

/** One document, with the number of chunks it was split into. */
export interface DocumentSummary {
  id: string;
  title: string;
  sourceType: string;
  createdAt: Date;
  chunkCount: number;
}

/** How often one term appears inside a single document. */
export interface TermMatchDocument {
  title: string;
  chunkCount: number;
}

/** Literal occurrence counts for one term across the whole project. */
export interface TermMatch {
  term: string;
  /** Chunks containing `term`, across every document. Exact. */
  chunkCount: number;
  /** Documents with at least one matching chunk. Exact. */
  documentCount: number;
  /** Highest-hit documents first, capped at {@link TERM_DOCUMENT_BREAKDOWN_LIMIT}. */
  documents: TermMatchDocument[];
}

/** One document's precomputed whole-document summary, with its readiness. */
export interface DocumentSummaryText {
  title: string;
  /** Null unless `status` is `ready`. */
  summary: string | null;
  status: SummaryStatus;
}

/** The outcome of looking up a division the query named, e.g. `unit 1`. */
export interface ResolvedSectionRef {
  kind: string;
  ordinal: number;
  /** The division's title. Null when the division exists but its title was never recovered. */
  title: string | null;
  /** False when the document has no division of this kind and number at all. */
  exists: boolean;
}

/** One document's parsed heading structure. */
export interface DocumentStructure {
  title: string;
  /** Empty when the document was ingested before section parsing, or has no headings. */
  kinds: SectionKindSummary[];
  /** False when `sections` was never populated — absence of data, not absence of structure. */
  parsed: boolean;
  /** Lookups for the divisions the query named. Empty when it named none. */
  refs: ResolvedSectionRef[];
}

/** Whichever aggregates the classifier asked for. Absent keys were not requested. */
export interface KnowledgeBaseFacts {
  corpus?: CorpusStats;
  documents?: {
    /** True total, even when `listed` is truncated. */
    total: number;
    listed: DocumentSummary[];
  };
  terms?: TermMatch[];
  summaries?: DocumentSummaryText[];
  structure?: DocumentStructure[];
}

/** Total documents and embedded chunks in one project. */
export async function getCorpusStats(projectId: string): Promise<CorpusStats> {
  const [documentCount, chunkCount] = await prisma.$transaction([
    prisma.document.count({ where: { projectId } }),
    prisma.documentChunk.count({ where: { projectId } }),
  ]);
  return { documentCount, chunkCount };
}

/** Every document in a project, newest first, each with its chunk count. */
export async function listDocumentSummaries(
  projectId: string,
  limit: number = DOCUMENT_LIST_LIMIT
): Promise<DocumentSummary[]> {
  const rows = await prisma.document.findMany({
    where: { projectId },
    select: {
      id: true,
      title: true,
      sourceType: true,
      createdAt: true,
      _count: { select: { chunks: true } },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  return rows.map(({ _count, ...document }) => ({ ...document, chunkCount: _count.chunks }));
}

/**
 * Every document's precomputed summary, newest first.
 *
 * Documents whose summary is not `ready` are still returned, with a null
 * `summary`. Hiding them would let the model claim a topic is absent from the
 * knowledge base when the truth is that the summary has not been generated yet —
 * exactly the false-negative the summary exists to prevent.
 */
export async function getDocumentSummaries(projectId: string): Promise<DocumentSummaryText[]> {
  const rows = await prisma.document.findMany({
    where: { projectId },
    select: { title: true, summary: true, summaryStatus: true },
    orderBy: { createdAt: "desc" },
    take: DOCUMENT_LIST_LIMIT,
  });

  return rows.map(({ title, summary, summaryStatus }) => ({
    title,
    summary,
    status: summaryStatus,
  }));
}

/**
 * Resolves each division the query named against one document's parsed sections.
 *
 * A miss is reported, not dropped. "Unit 900" in a book of 145 units and "unit 80"
 * whose title the contents page never yielded are different failures, and the
 * prompt has to be able to tell them apart — otherwise the model fills the silence.
 */
function resolveRefs(
  sections: readonly DocumentSection[],
  refs: readonly SectionRef[]
): ResolvedSectionRef[] {
  return refs.map(({ kind, ordinal }) => {
    const match = sections.find(
      (section) => section.kind === kind && section.ordinal === ordinal
    );
    if (!match) return { kind, ordinal, title: null, exists: false };

    // A title still equal to its own label was never enriched from a contents page.
    const bare = match.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const recovered = bare === `${kind} ${ordinal}` ? null : match.title;

    return { kind, ordinal, title: recovered, exists: true };
  });
}

/**
 * Every document's parsed heading structure, plus lookups for any division the
 * query named by number.
 *
 * `sections` is a JSON column, so Prisma types it as `JsonValue`. It is only ever
 * written by `extractDocumentOutline`, but a hand-edited row should degrade to
 * "not parsed" rather than crash a chat turn, hence the shape check.
 */
export async function getDocumentStructure(
  projectId: string,
  refs: readonly SectionRef[] = []
): Promise<DocumentStructure[]> {
  const rows = await prisma.document.findMany({
    where: { projectId },
    select: { title: true, sections: true },
    orderBy: { createdAt: "desc" },
    take: DOCUMENT_LIST_LIMIT,
  });

  return rows.map(({ title, sections }) => {
    if (!Array.isArray(sections)) return { title, kinds: [], parsed: false, refs: [] };

    const parsed = sections as unknown as DocumentSection[];
    return {
      title,
      kinds: summariseSections(parsed),
      parsed: true,
      refs: resolveRefs(parsed, refs),
    };
  });
}

/**
 * Escapes a term for use as a `ILIKE '%…%'` pattern.
 *
 * `%`, `_`, and `\` are pattern metacharacters; a term containing one would
 * otherwise match far more than the user asked about. Backslash is Postgres's
 * default `ESCAPE` character for `LIKE`/`ILIKE`, so no `ESCAPE` clause is needed.
 */
function likeContains(term: string): string {
  return `%${term.replace(/[\\%_]/g, (character) => `\\${character}`)}%`;
}

/** Shape of one `GROUP BY document` row from {@link countTermMatches}. */
interface TermMatchRow {
  title: string;
  chunkCount: number;
}

/**
 * Counts every chunk in `projectId` whose content contains `term`, grouped by
 * document.
 *
 * This is a literal, case-insensitive substring test, not a semantic one:
 * searching `auth` will not find a chunk that only says `login`. That is the
 * point — the number is verifiable and exact, and {@link buildFactsContext} says
 * so in the prompt, so the model does not present it as a semantic count.
 *
 * `COUNT` is cast to `int` because Postgres returns `bigint`, which Prisma maps
 * to `BigInt` — and `BigInt` throws on `JSON.stringify`.
 */
export async function countTermMatches(projectId: string, term: string): Promise<TermMatch> {
  const pattern = likeContains(term);

  const rows = await prisma.$queryRaw<TermMatchRow[]>`
    SELECT d."title", COUNT(c."id")::int AS "chunkCount"
    FROM "document_chunks" AS c
    JOIN "documents" AS d ON d."id" = c."documentId"
    WHERE c."projectId" = ${projectId}
      AND c."content" ILIKE ${pattern}
    GROUP BY d."id", d."title"
    ORDER BY COUNT(c."id") DESC, d."title" ASC
  `;

  return {
    term,
    chunkCount: rows.reduce((total, row) => total + row.chunkCount, 0),
    documentCount: rows.length,
    documents: rows.slice(0, TERM_DOCUMENT_BREAKDOWN_LIMIT),
  };
}

/**
 * Runs exactly the aggregates named in `facts`, concurrently.
 *
 * @param corpus Pass an already-loaded {@link CorpusStats} to skip re-counting;
 *   `augmentSystemPrompt` loads it first to decide whether retrieval is worth
 *   running at all.
 */
export async function collectKnowledgeBaseFacts(args: {
  projectId: string;
  facts: readonly AggregateFact[];
  terms: readonly string[];
  corpus?: CorpusStats;
  sectionRefs?: readonly SectionRef[];
}): Promise<KnowledgeBaseFacts> {
  const { projectId, facts, terms, corpus, sectionRefs = [] } = args;

  const wantsCorpus = facts.includes("corpusSize");
  const wantsDocuments = facts.includes("documentList");
  const wantsTerms = facts.includes("termCounts") && terms.length > 0;
  const wantsSummaries = facts.includes("documentSummaries");
  const wantsStructure = facts.includes("documentStructure");

  const [corpusStats, documents, termMatches, summaries, structure] = await Promise.all([
    wantsCorpus || wantsDocuments ? (corpus ?? getCorpusStats(projectId)) : undefined,
    wantsDocuments ? listDocumentSummaries(projectId) : undefined,
    wantsTerms ? Promise.all(terms.map((term) => countTermMatches(projectId, term))) : undefined,
    wantsSummaries ? getDocumentSummaries(projectId) : undefined,
    wantsStructure ? getDocumentStructure(projectId, sectionRefs) : undefined,
  ]);

  return {
    ...(wantsCorpus && corpusStats ? { corpus: corpusStats } : {}),
    ...(documents && corpusStats
      ? { documents: { total: corpusStats.documentCount, listed: documents } }
      : {}),
    ...(structure ? { structure } : {}),
    ...(termMatches ? { terms: termMatches } : {}),
    ...(summaries ? { summaries } : {}),
  };
}

/** Formats a date as `YYYY-MM-DD`; the time of day is noise in a prompt. */
function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Renders the document table for an exhaustive listing. */
function renderDocuments(documents: NonNullable<KnowledgeBaseFacts["documents"]>): string[] {
  const { total, listed } = documents;
  const heading =
    listed.length < total
      ? `## Documents (showing ${listed.length} of ${total}, newest first)`
      : `## Documents (all ${total}, newest first)`;

  return [
    heading,
    "",
    "| Title | Chunks | Source | Added |",
    "| --- | --- | --- | --- |",
    ...listed.map(
      (document) =>
        `| ${document.title} | ${document.chunkCount} | ${document.sourceType} | ${isoDate(document.createdAt)} |`
    ),
    ...(listed.length < total
      ? ["", `_${total - listed.length} further document(s) exist but are not listed above._`]
      : []),
  ];
}

/** Renders per-term occurrence counts, with the matching-semantics caveat. */
function renderTerms(terms: TermMatch[]): string[] {
  const lines = ["## Term occurrences", ""];

  for (const match of terms) {
    lines.push(
      `- \`${match.term}\` — ${match.chunkCount} chunk(s) in ${match.documentCount} document(s)`
    );
    for (const document of match.documents) {
      lines.push(`  - ${document.title}: ${document.chunkCount} chunk(s)`);
    }
    if (match.documentCount > match.documents.length) {
      lines.push(`  - _…and ${match.documentCount - match.documents.length} more document(s)_`);
    }
  }

  lines.push(
    "",
    "Matching is a case-insensitive literal substring test, so a synonym or paraphrase",
    "of a term is not counted. Report these as occurrences of the exact string."
  );

  return lines;
}

/** Renders one kind line: `- unit: 145 (numbered 1–145, complete)`. */
function renderKind(kind: SectionKindSummary): string {
  if (kind.min === null || kind.max === null) {
    return `- ${kind.kind}: ${kind.count} (unnumbered)`;
  }
  const completeness = kind.contiguous
    ? "no gaps, so this is the complete set"
    : "with gaps, so this is a lower bound";
  return `- ${kind.kind}: ${kind.count} (numbered ${kind.min}–${kind.max}, ${completeness})`;
}

/**
 * Renders the divisions the query asked about by number.
 *
 * Three outcomes, deliberately worded so the model cannot collapse them into one:
 * the title is known; the division exists but its title was never recovered from
 * the document; the division does not exist. Only the first licenses an answer.
 */
function renderRefs(refs: ResolvedSectionRef[]): string[] {
  const lines = ["Divisions asked about:"];
  let anyUnrecovered = false;

  for (const ref of refs) {
    const label = `${ref.kind} ${ref.ordinal}`;
    if (!ref.exists) {
      lines.push(`- ${label}: DOES NOT EXIST in this document.`);
    } else if (ref.title === null) {
      anyUnrecovered = true;
      lines.push(`- ${label}: exists, but its title is NOT RECORDED in this knowledge base.`);
    } else {
      lines.push(`- ${label}: **${ref.title}**`);
    }
  }

  if (anyUnrecovered) {
    lines.push(
      "",
      "For any division marked NOT RECORDED you do not know its title or its subject.",
      "Reply that the title is not available. Do not infer it from the excerpts: a",
      "document's excerpts are selected by similarity, and the text surrounding a",
      "division usually belongs to its neighbours, so a guess drawn from them names",
      "the wrong division's topic while sounding specific."
    );
  }

  return lines;
}

/**
 * Renders the divisions each document declares in its own headings.
 *
 * The closing instruction is the reason this block exists. Asked "how many
 * chapters are there?" about a book organised into Units, a model handed only a
 * chunk count will offer that count as a hedge — "1561 chunks, which may
 * correspond to sections". Naming the divisions that *do* exist, and stating that
 * an absent kind means zero, turns that into the correct answer: none, it has
 * Units instead.
 */
function renderStructure(structure: DocumentStructure[]): string[] {
  const lines = [
    "## Document structure",
    "",
    "Headings parsed directly from each document's own text. Exact — not inferred from",
    "excerpts, and not a count of chunks. A chunk is an arbitrary ~1000-character window",
    "created for embedding; it is never a chapter, section, or unit.",
    "",
  ];

  for (const document of structure) {
    lines.push(`### ${document.title}`, "");

    if (!document.parsed) {
      lines.push("_Headings have not been parsed for this document, so its divisions are unknown._", "");
      continue;
    }
    if (document.kinds.length === 0) {
      lines.push("_No headings of any kind were found in this document._", "");
      continue;
    }

    lines.push(...document.kinds.map(renderKind), "");
    if (document.refs.length > 0) lines.push(...renderRefs(document.refs), "");
  }

  lines.push(
    "A kind of division absent from the lists above does not exist in that document:",
    "if no `chapter` is listed, the document has zero chapters. Say so plainly and name",
    "the divisions it does have. Never substitute the chunk or document count for it."
  );

  return lines;
}

/** Explains a document whose summary is not available, instead of omitting it. */
function summaryPlaceholder(status: SummaryStatus): string {
  if (status === "pending" || status === "running") {
    return "_Summary is still being generated. Its contents are unknown right now — do not assume this document is empty or irrelevant._";
  }
  return "_Summary generation failed for this document. Its contents are unknown right now — do not assume this document is empty or irrelevant._";
}

/**
 * Renders whole-document summaries.
 *
 * These are the one part of the facts block that is *not* a database aggregate —
 * a model wrote them from the full document text. They are therefore authoritative
 * about coverage ("is topic X in here?") and unreliable for exact wording, which
 * the caveat states so the model quotes excerpts rather than paraphrases.
 */
function renderSummaries(summaries: DocumentSummaryText[]): string[] {
  const lines = [
    "## Document summaries",
    "",
    "Each summary below was generated from the *entire* text of its document, not from a",
    "sample. Use them to judge what a document covers, what it is about, and whether a",
    "topic appears in the knowledge base at all. They are paraphrases: never quote them",
    "as the document's own words — quote a retrieved excerpt instead.",
    "",
  ];

  for (const document of summaries) {
    lines.push(`### ${document.title}`, "");
    lines.push(document.summary ?? summaryPlaceholder(document.status), "");
  }

  return lines;
}

/**
 * Renders {@link KnowledgeBaseFacts} as a markdown block for the system prompt.
 *
 * The preamble matters as much as the numbers. Without it a model that is handed
 * both exact counts and a handful of excerpts will still count the excerpts, so
 * the block states plainly where the figures came from and that they outrank
 * anything inferred from retrieved text.
 *
 * @returns An empty string when no facts were collected.
 */
export function buildFactsContext(facts: KnowledgeBaseFacts): string {
  const sections: string[] = [];

  if (facts.corpus) {
    sections.push(
      "## Corpus size",
      "",
      `- Documents: ${facts.corpus.documentCount}`,
      `- Embedded chunks: ${facts.corpus.chunkCount}`
    );
  }
  if (facts.documents) sections.push(...(sections.length ? [""] : []), ...renderDocuments(facts.documents));
  if (facts.structure) sections.push(...(sections.length ? [""] : []), ...renderStructure(facts.structure));
  if (facts.terms) sections.push(...(sections.length ? [""] : []), ...renderTerms(facts.terms));
  if (facts.summaries) sections.push(...(sections.length ? [""] : []), ...renderSummaries(facts.summaries));

  if (sections.length === 0) return "";

  return [
    "# Knowledge base facts (authoritative)",
    "",
    "Everything below describes this project's knowledge base **in full**. The counts were",
    "computed with SQL aggregates over every row and are exact; the summaries were written",
    "from every document's complete text. Any excerpt shown elsewhere in this prompt is a",
    "small sample of that same knowledge base — never derive a count, a total, a complete",
    "list, or a judgement about what the corpus contains by reading excerpts alone. When",
    "the two appear to disagree, this section is correct.",
    "",
    ...sections,
  ].join("\n");
}
