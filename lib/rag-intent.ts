/**
 * Query-intent classification for retrieval-augmented generation.
 *
 * Vector search answers *semantic* questions: it returns the `topK` chunks whose
 * embeddings sit nearest the query's. It cannot answer *aggregate* questions —
 * "how many", "list every", "which document is newest" — for two independent
 * reasons:
 *
 *  1. Top-k truncates. The retriever never sees the rest of the corpus, so a
 *     model counting the chunks it was handed answers `k`, never the truth.
 *  2. Embeddings encode meaning, not cardinality. "3 users" and "300 users"
 *     land in nearly the same place in vector space.
 *
 * A third class fails for a related reason: "what is this document about" is a
 * property of all of its chunks, and the `topK` nearest ones describe only the
 * corner that best matched the query. Those are answered from the precomputed
 * summaries in `lib/rag-summary.ts`.
 *
 * A fourth class — "how many chapters are there?" — is not answerable by SQL over
 * our tables *either*. A chunk is an artefact of the splitter and a document row
 * is an artefact of upload; neither is a chapter. Those come from the headings
 * parsed out of the document's own text in `lib/structure.ts`.
 *
 * Aggregates therefore have to be answered by SQL over the whole corpus (see
 * `lib/rag-stats.ts`), and this module decides which queries need that.
 *
 * Classification is a pure heuristic over the query text: no model call, so no
 * added latency or token cost, and — unlike an LLM classifier — deterministic,
 * so a query that routed correctly yesterday still routes correctly today.
 * Misrouting is cheap in one direction only: a query wrongly sent down the
 * aggregate path costs two indexed `COUNT`s, while a query wrongly kept on the
 * semantic path produces a confidently wrong number. The patterns below are
 * tuned to prefer the former.
 */

/**
 * How a query should be answered.
 *
 * - `semantic`  — vector search only. The default, and the only path that embeds.
 * - `aggregate` — SQL facts only; retrieval is skipped entirely, which also skips
 *   the embedding round-trip. Used when the query asks about the corpus itself
 *   ("how many documents do I have?") rather than about its contents.
 * - `hybrid`    — both. The query asks an aggregate question *about* some subject
 *   ("which documents mention pgvector?"), so it needs exact counts and excerpts.
 */
export type RagIntent = "semantic" | "aggregate" | "hybrid";

/** A class of fact that the database — not the retriever — must supply. */
export type AggregateFact =
  /** Total documents and total embedded chunks in the project. */
  | "corpusSize"
  /** Every document with its title, chunk count, and date. */
  | "documentList"
  /** Literal, case-insensitive occurrence counts for {@link RagIntentResult.terms}. */
  | "termCounts"
  /**
   * Each document's precomputed whole-document summary (see `lib/rag-summary.ts`).
   * Unlike a retrieved chunk, a summary covers every chunk, which is what makes
   * "what is this about?" answerable at all.
   */
  | "documentSummaries"
  /**
   * Headings parsed from each document's own text (see `lib/structure.ts`).
   * The only fact that can answer "how many chapters?", and the only one that can
   * say a document has none.
   */
  | "documentStructure";

/** A specific division named in the query: the `unit 1` of "what is unit 1 about". */
export interface SectionRef {
  kind: string;
  ordinal: number;
}

/** The routing decision for one query. */
export interface RagIntentResult {
  intent: RagIntent;
  /** Which exact figures to compute. Always empty when `intent` is `semantic`. */
  facts: AggregateFact[];
  /** Divisions the query named by number, for title lookup. */
  sectionRefs: SectionRef[];
  /**
   * Literal substrings the user named as the subject of the aggregate, taken
   * from quotes or from an explicit "mentions X" / "about X" clause. Never
   * guessed from the query at large — a wrong term yields a confidently wrong
   * count, so an empty list (which degrades to corpus-level facts) is safer.
   */
  terms: string[];
}

/** Most terms past the first few are noise, and each costs one indexed scan. */
const MAX_TERMS = 5;

/** Below two characters a substring match hits almost every chunk. */
const MIN_TERM_LENGTH = 2;

/** Guards against a pathological "about <entire pasted document>" clause. */
const MAX_TERM_LENGTH = 60;

/** Cardinality questions — the failure mode this whole module exists to fix. */
const COUNTING = /\b(how many|how much|number of|count of|counts?|total|tally)\b/i;

/** Captures the noun being counted: the `chapters` in "how many chapters". */
const COUNTED_NOUN = /\b(?:how many|number of|count of)\s+(?:the\s+)?([a-z][a-z-]{1,30})\b/i;

/**
 * Nouns that name a row in *our* schema rather than a division of the user's
 * document. Only these are answerable from `corpusSize`.
 *
 * The distinction is the whole point. A chunk is an artefact of the splitter: it
 * exists because a 1,000-character window was convenient to embed, and it
 * corresponds to nothing a reader would recognise. Answering "how many chapters
 * are there?" with a chunk count — or even offering it as a maybe — is worse than
 * refusing, because the number looks authoritative and is meaningless.
 */
const CORPUS_NOUNS = new Set([
  "document", "documents", "doc", "docs", "file", "files",
  "chunk", "chunks", "source", "sources", "embedding", "embeddings",
  "vector", "vectors", "record", "records", "row", "rows",
  "entry", "entries", "item", "items",
]);

/** Structural divisions a document may declare in its own headings. */
const STRUCTURE_NOUN =
  /\b(chapters?|units?|sections?|parts?|lessons?|modules?|appendix|appendices|exercises?|articles?|steps?|headings?)\b/i;

/** Verbs that ask for the members of a set rather than a count of it. */
const LISTING = /\b(list|enumerate|name|show me|what are|which are)\b/i;

/**
 * A division named by number, including lists and ranges: `unit 1`, `Chapter 3`,
 * `units 1 and 2`, `chapters 3-5`.
 */
const SECTION_REF =
  /\b(chapter|unit|section|part|lesson|module|appendix|exercise|step|article)s?\s+(\d{1,4}(?:\s*(?:,|and|&|to|-|–|—)\s*\d{1,4})*)/gi;

/** Splits the ordinal spec into its numbers and the separators between them. */
const ORDINAL_SPEC = /\s*(,|and|&|to|-|–|—)\s*/i;

/** Separators that mean "everything between", rather than "these two". */
const RANGE_SEPARATOR = /^(to|-|–|—)$/i;

/** More than a handful of referenced sections is a listing question, not a lookup. */
const MAX_SECTION_REFS = 5;

/** A range wider than this is a listing question wearing a range's clothes. */
const MAX_RANGE_SPAN = 20;

/**
 * Expands an ordinal spec — `1`, `1 and 2`, `3-5` — into the numbers it names.
 */
function parseOrdinalSpec(spec: string): number[] {
  const tokens = spec.split(ORDINAL_SPEC).filter((token) => token !== undefined && token !== "");
  const ordinals: number[] = [];

  let previous: number | null = null;
  let rangePending = false;

  for (const token of tokens) {
    if (!/^\d+$/.test(token)) {
      rangePending = RANGE_SEPARATOR.test(token);
      continue;
    }

    const ordinal = Number.parseInt(token, 10);
    if (rangePending && previous !== null && ordinal > previous && ordinal - previous <= MAX_RANGE_SPAN) {
      for (let index = previous + 1; index <= ordinal; index++) ordinals.push(index);
    } else {
      ordinals.push(ordinal);
    }
    previous = ordinal;
    rangePending = false;
  }

  return ordinals;
}

/**
 * Finds the divisions a query names by number.
 *
 * "What is the unit 1 topic?" counts nothing, lists nothing, and summarizes
 * nothing, so no other signal fires — yet the answer lives in the parsed
 * headings, not in five chunks that happen to mention units.
 */
export function extractSectionRefs(query: string): SectionRef[] {
  const refs: SectionRef[] = [];
  const seen = new Set<string>();

  for (const match of query.matchAll(SECTION_REF)) {
    const kind = match[1].toLowerCase();

    for (const ordinal of parseOrdinalSpec(match[2])) {
      const key = `${kind}:${ordinal}`;
      if (seen.has(key)) continue;
      seen.add(key);
      refs.push({ kind, ordinal });
      if (refs.length >= MAX_SECTION_REFS) return refs;
    }
  }

  return refs;
}

/**
 * Reduces a counted noun to a stem that a substring search will match in either
 * number: `chapters` → `chapter`, so `ILIKE '%chapter%'` finds both.
 */
function singularize(noun: string): string {
  if (noun.length > 4 && noun.endsWith("ies")) return `${noun.slice(0, -3)}y`;
  if (noun.length > 3 && noun.endsWith("s") && !noun.endsWith("ss")) return noun.slice(0, -1);
  return noun;
}

/**
 * Questions demanding the *complete* set. Top-k can never satisfy these: it
 * returns k rows whether the true answer has 3 or 300.
 */
const EXHAUSTIVE =
  /\b(?:list|show|name|enumerate|give me)\s+(?:me\s+)?(?:all|every|each)\b|\b(?:all|every|each)\s+(?:of\s+)?(?:the\s+)?(?:documents?|docs?|files?|chunks?|sources?)\b|\b(?:which|what)\s+(?:documents?|docs?|files?|sources?)\b/i;

/** Superlatives and order statistics — computable only over the full set. */
const EXTREMA =
  /\b(latest|newest|oldest|earliest|most recent|largest|biggest|smallest|longest|shortest|top|max|maximum|min|minimum|average|mean|median)\b/i;

/**
 * Absence questions. Retrieval ranks by *presence* of similarity, so it cannot
 * demonstrate that something is missing — the chunks that prove absence are
 * exactly the ones a similarity search ranks last.
 */
const NEGATION =
  /\b(?:not mention|does ?n[o']t mention|do ?n[o']t mention|without mentioning|without any mention|no mention of|never mentions?|excluding|other than)\b/i;

/**
 * Whole-document questions. `topK` chunks out of a thousand describe the corner
 * of the document that best matched the query, which is precisely the wrong
 * basis for characterising the document as a whole. Answered from the
 * precomputed summaries instead.
 *
 * The final alternative anchors `about` / `cover` / `contain` to the end of the
 * question. Those words are ordinary prepositions in the middle of a sentence —
 * "what should I do **about** the gummy crumb?" is a plain semantic lookup, and
 * routing it to the summaries would skip retrieval and lose the answer. As the
 * final predicate of a wh-question they instead ask what the corpus is *made of*.
 */
const OVERVIEW =
  /\b(?:summar(?:y|ies|ise|ize|ising|izing)|overview|tl;?dr|gist|abstract|high[- ]level)\b|\b(?:main|key|major|overall|broad)\s+(?:points?|topics?|subjects?|themes?|ideas?|takeaways?)\b|\b(?:what|which)\s+(?:topics?|subjects?|themes?)\b|\b(?:what|which)\b[^?.!]{0,60}\b(?:about|covers?|contains?)\b\s*[?.!]*\s*$/i;

/**
 * An explicit statement of what the aggregate is *about*. Only the tail of this
 * clause is trusted as a search term.
 */
const CONTENT_CLAUSE =
  /\b(?:mentions?|mentioning|contains?|containing|includes?|including|references?|referencing|discusses|discussing|discuss|talks? about|about|regarding|related to|on the topic of)\s+(.+)$/i;

/** Matches a quoted phrase in straight, curly, or backtick quotes. */
const QUOTED = /["'“”‘’`]([^"'“”‘’`]{2,60})["'“”‘’`]/g;

/** Words that carry no retrieval signal and would match nearly every chunk. */
const STOPWORDS = new Set([
  "a", "an", "and", "any", "are", "as", "at", "be", "been", "but", "by", "can",
  "did", "do", "does", "for", "from", "had", "has", "have", "how", "i", "if",
  "in", "into", "is", "it", "its", "many", "me", "much", "my", "of", "on", "or",
  "our", "so", "that", "the", "their", "them", "then", "there", "these", "they",
  "this", "those", "to", "up", "was", "we", "were", "what", "when", "where",
  "which", "who", "why", "will", "with", "you", "your",
]);

/** Splits text into word-ish tokens, keeping intra-word `.`, `_`, and `-`. */
function tokenize(text: string): string[] {
  return text.toLowerCase().match(/[a-z0-9][a-z0-9_.-]*/g) ?? [];
}

/** Trims a candidate term and rejects it when it is too short or too long. */
function isUsableTerm(term: string): boolean {
  return term.length >= MIN_TERM_LENGTH && term.length <= MAX_TERM_LENGTH;
}

/**
 * Pulls the literal subject(s) of an aggregate out of `query`.
 *
 * Two sources only, in priority order: quoted phrases, then the tail of an
 * explicit "mentions / contains / about" clause. Anything else returns nothing.
 *
 * The restraint is deliberate. Term counts are reported to the model as exact
 * SQL results, so a term the user never asked about produces an authoritative-
 * looking number for the wrong question. "How many documents do I have?" has no
 * subject, and inferring one from `documents` would count chunks containing the
 * word "documents" — a plausible, useless answer.
 *
 * @returns Deduplicated lowercase terms, at most {@link MAX_TERMS}.
 */
export function extractTerms(query: string): string[] {
  const terms: string[] = [];

  for (const match of query.matchAll(QUOTED)) {
    const term = match[1].trim().toLowerCase();
    if (isUsableTerm(term)) terms.push(term);
  }

  if (terms.length === 0) {
    const clause = CONTENT_CLAUSE.exec(query);
    if (clause) {
      for (const token of tokenize(clause[1])) {
        if (!STOPWORDS.has(token) && isUsableTerm(token)) terms.push(token);
      }
    }
  }

  return [...new Set(terms)].slice(0, MAX_TERMS);
}

/**
 * Decides how `query` should be answered.
 *
 * A query leaves the `semantic` path when it counts, demands the complete set,
 * asks for a superlative, asserts an absence, or asks about a document as a
 * whole.
 *
 * It becomes `aggregate` — skipping retrieval entirely — *only* when the facts it
 * collects can fully answer it. That test is what separates "how many documents"
 * (answerable from `corpusSize`) from "how many chapters" (not answerable from
 * any count of our own rows). Getting this wrong is expensive in one specific
 * way: an `aggregate` query with the wrong facts hands the model an
 * authoritative-looking number for a question nobody asked, *and* denies it the
 * excerpts it would have needed to notice. So a content question always keeps
 * its retrieval.
 *
 * @example classifyRagIntent("how many documents do I have?")
 * // { intent: "aggregate", facts: ["corpusSize"], terms: [] }
 * @example classifyRagIntent("how many chapters are there?")
 * // { intent: "hybrid", facts: ["documentStructure", "termCounts", "documentSummaries"], terms: ["chapter"] }
 * @example classifyRagIntent("which documents mention pgvector?")
 * // { intent: "hybrid", facts: ["corpusSize", "documentList", "termCounts"], terms: ["pgvector"] }
 * @example classifyRagIntent("what is retrieval-augmented generation?")
 * // { intent: "semantic", facts: [], terms: [] }
 */
export function classifyRagIntent(query: string): RagIntentResult {
  const text = query.trim();
  if (text.length === 0) return { intent: "semantic", facts: [], terms: [], sectionRefs: [] };

  const counting = COUNTING.test(text);
  const exhaustive = EXHAUSTIVE.test(text);
  const extrema = EXTREMA.test(text);
  const negation = NEGATION.test(text);
  const overview = OVERVIEW.test(text);

  // "how many chapters" counts a division of the document; "how many chunks"
  // counts our own rows. Only the latter is answerable from corpus statistics.
  const countedNoun = counting ? COUNTED_NOUN.exec(text)?.[1]?.toLowerCase() : undefined;
  const countsContent = countedNoun !== undefined && !CORPUS_NOUNS.has(countedNoun);

  // "list the chapters" names no corpus noun and counts nothing, so none of the
  // signals above fire — but the headings are exactly what it asks for.
  const listsStructure = LISTING.test(text) && STRUCTURE_NOUN.test(text);

  // "what is the unit 1 topic" fires none of the above either.
  const sectionRefs = extractSectionRefs(text);

  const wantsStructure = countsContent || listsStructure || sectionRefs.length > 0;

  if (!counting && !exhaustive && !extrema && !negation && !overview && !wantsStructure) {
    return { intent: "semantic", facts: [], terms: [], sectionRefs: [] };
  }

  const terms = extractTerms(text);
  // Counting a content noun makes that noun the subject, even though the query
  // never wrote "about" or quoted it. A literal occurrence count of `chapter`
  // corroborates (or refutes) the parsed headings.
  if (countsContent && countedNoun && terms.length === 0) terms.push(singularize(countedNoun));

  const facts: AggregateFact[] = [];
  // Withheld from every structural question. Handed a chunk count next to a
  // question about chapters, the model reaches for it and offers it as a hedge —
  // "1561 chunks, which may correspond to sections". The number is real and the
  // inference is nonsense, so the number does not go in the prompt.
  if (!wantsStructure) facts.push("corpusSize");
  // Per-document rows are what let the model name documents, order them by date
  // or size, and — for a negation — see which documents a term never appears in.
  if (exhaustive || extrema || negation) facts.push("documentList");
  if (wantsStructure) facts.push("documentStructure");
  if (terms.length > 0) facts.push("termCounts");
  if (overview || countsContent) facts.push("documentSummaries");

  // A content question needs excerpts as well as facts; a pure corpus question
  // gains nothing from them.
  const intent: RagIntent = wantsStructure || terms.length > 0 ? "hybrid" : "aggregate";

  return { intent, facts, terms, sectionRefs };
}
