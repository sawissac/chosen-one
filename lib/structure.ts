/**
 * Structural outline extraction for knowledge-base documents.
 *
 * Answers the class of question that neither similarity search nor a corpus
 * `COUNT` can reach: "how many chapters are there?"
 *
 * Retrieval cannot answer it because `topK` chunks are a sample. `COUNT(*)` over
 * `document_chunks` cannot answer it either — a chunk is an artefact of the
 * splitter, not of the document, so counting chunks and calling them chapters is
 * simply a different number wearing the right label. The count has to come from
 * the document's own headings.
 *
 * Extraction is a deterministic scan of the source text: no model call, so it is
 * exact, free, and adds no latency to ingestion. It reports what the source
 * actually contains, which includes reporting honestly that a document has no
 * chapters at all — a book organised into Units has zero chapters, and saying so
 * is the correct answer rather than a failure.
 */

/** Structural labels recognised as a numbered division of a document. */
const SECTION_KINDS = [
  "chapter",
  "unit",
  "section",
  "part",
  "lesson",
  "module",
  "appendix",
  "exercise",
  "step",
  "article",
] as const;

export type SectionKind = (typeof SECTION_KINDS)[number] | "heading";

/**
 * One heading found in a document.
 *
 * A `type` rather than an `interface` on purpose: this is persisted to the
 * `Document.sections` JSON column, and Prisma's `InputJsonValue` only accepts
 * types with an implicit index signature, which interfaces do not have.
 */
export type DocumentSection = {
  /** Lowercased label, or `heading` for a markdown heading with no label. */
  kind: SectionKind;
  /** The number in "Unit 145". Null for unnumbered headings. */
  ordinal: number | null;
  /** The heading text, stripped of markdown emphasis. */
  title: string;
};

/** Per-kind tally, derived from a document's sections. */
export interface SectionKindSummary {
  kind: SectionKind;
  /** Distinct numbered divisions, or heading count when `ordinal` is null. */
  count: number;
  /** Lowest and highest ordinal seen. Null for unnumbered kinds. */
  min: number | null;
  max: number | null;
  /** True when the ordinals are exactly `min..max` with nothing missing. */
  contiguous: boolean;
}

/** Guards against a pathological input producing a multi-megabyte JSON column. */
export const MAX_SECTIONS = 2000;

/** Roman numerals up to a few hundred; enough for `Appendix IV`, `Part VII`. */
const ROMAN_VALUES: Record<string, number> = { i: 1, v: 5, x: 10, l: 50, c: 100, d: 500, m: 1000 };

/** A markdown ATX heading: `## **UNIT 16**`. Captures the text after the hashes. */
const MARKDOWN_HEADING = /^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/;

/** `Chapter 1: The Starter`, `UNIT 145`, `Appendix IV.` — anchored at line start. */
const LABELLED_SECTION = new RegExp(
  `^\\s*(${SECTION_KINDS.join("|")})\\s+(\\d{1,4}|[ivxlcdm]{1,7})\\b`,
  "i"
);

/**
 * Strips markdown emphasis, links, and stray punctuation from a heading so
 * `## **UNIT 16**` and `UNIT 16` produce the same title.
 */
function cleanHeading(text: string): string {
  return text
    .replace(/`+/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_~]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Parses an arabic or roman ordinal. Returns null when it is neither. */
export function parseOrdinal(token: string): number | null {
  if (/^\d+$/.test(token)) {
    const value = Number.parseInt(token, 10);
    return Number.isSafeInteger(value) ? value : null;
  }

  const lower = token.toLowerCase();
  if (!/^[ivxlcdm]+$/.test(lower)) return null;

  let total = 0;
  let previous = 0;
  for (let index = lower.length - 1; index >= 0; index--) {
    const value = ROMAN_VALUES[lower[index]];
    // Subtractive pairs: the `i` in `iv` is smaller than the `v` to its right.
    total += value < previous ? -value : value;
    previous = Math.max(previous, value);
  }
  return total > 0 ? total : null;
}

/**
 * Reads a labelled division out of a single cleaned line.
 *
 * @returns Null when the line does not begin with a recognised label.
 */
function matchLabelled(line: string): DocumentSection | null {
  const match = LABELLED_SECTION.exec(line);
  if (!match) return null;

  const ordinal = parseOrdinal(match[2]);
  if (ordinal === null) return null;

  return { kind: match[1].toLowerCase() as SectionKind, ordinal, title: line };
}

/**
 * Finds every heading in `text`.
 *
 * A line qualifies when it is a markdown ATX heading, or when it begins with a
 * recognised label followed by a number. The second rule is what lets a plain
 * text document — `Chapter 1: The Starter` — be read at all, and the first is
 * what survives a PDF-to-markdown conversion, where headings arrive as
 * `## **UNIT 16**`.
 *
 * A cross-reference such as `see Unit 7` or `➜ **Unit 103**` is deliberately not
 * matched: the label must open the line. Counting references would report a
 * document's outbound links, not its divisions.
 *
 * Results are deduplicated on `kind` + `ordinal`, keeping the first occurrence,
 * because chunk overlap and running headers repeat the same heading.
 */
export function extractSections(text: string): DocumentSection[] {
  const sections: DocumentSection[] = [];
  const seen = new Set<string>();

  for (const rawLine of text.split("\n")) {
    const headingMatch = MARKDOWN_HEADING.exec(rawLine);
    const candidate = cleanHeading(headingMatch ? headingMatch[1] : rawLine);
    if (candidate.length === 0) continue;

    const labelled = matchLabelled(candidate);

    let section: DocumentSection | null = null;
    if (labelled) {
      section = labelled;
    } else if (headingMatch) {
      // A heading with no recognised label still marks a division.
      section = { kind: "heading", ordinal: null, title: candidate.slice(0, 200) };
    }
    if (!section) continue;

    // Unlabelled headings have no ordinal to dedupe on, so key them by title.
    const key =
      section.ordinal === null
        ? `heading:${section.title.toLowerCase()}`
        : `${section.kind}:${section.ordinal}`;

    if (seen.has(key)) continue;
    seen.add(key);
    sections.push({ ...section, title: section.title.slice(0, 200) });

    if (sections.length >= MAX_SECTIONS) break;
  }

  return sections;
}

/** One heading occurrence at a known position in the source text. */
export interface SectionAnchor {
  /** Character offset of the heading line's first character. */
  offset: number;
  section: DocumentSection;
}

/** Guards against pathological input producing an enormous anchor list. */
const MAX_ANCHORS = 5000;

/** A line that is *only* a division label — the `Unit` of a split heading. */
const BARE_LABEL_LINE = new RegExp(`^(${SECTION_KINDS.join("|")})$`, "i");

/** A line that is only a division number — the `1` of a split heading. */
const ORDINAL_LINE = /^\d{1,4}$/;

/** An exercises marker following a bare label: `Exercises 1`, or the same in table junk. */
const EXERCISES_LINE = /\bexercises\b/i;

/** Non-empty lines examined after a bare label before giving up on the split heading. */
const SPLIT_HEADING_LOOKAHEAD = 4;

/**
 * Reads a heading that PDF conversion split across lines:
 *
 *     Unit
 *     Present continuous (I am doing)
 *     1
 *
 * and its exercises-page sibling (`Unit` / `Exercises 1`). Title lines are
 * whatever sits between the label and the ordinal; the exercises form takes
 * the last number on the marker line, which survives even when the line is
 * table debris (`| Exercises |  |  | 2 |`).
 */
function readSplitHeading(
  kind: SectionKind,
  lines: readonly string[],
  labelIndex: number
): DocumentSection | null {
  const titleParts: string[] = [];
  let scanned = 0;

  for (let index = labelIndex + 1; index < lines.length && scanned < SPLIT_HEADING_LOOKAHEAD; index++) {
    const line = cleanHeading(lines[index]);
    if (line.length === 0) continue;
    scanned++;

    if (ORDINAL_LINE.test(line)) {
      const ordinal = Number.parseInt(line, 10);
      return { kind, ordinal, title: titleParts.join(" ").slice(0, 200) || `${kind} ${ordinal}` };
    }

    if (EXERCISES_LINE.test(line)) {
      const numbers = line.match(/\d{1,4}/g);
      if (!numbers) return null;
      const ordinal = Number.parseInt(numbers[numbers.length - 1], 10);
      return { kind, ordinal, title: `${kind} ${ordinal}` };
    }

    titleParts.push(line);
  }

  // Title but no number: still a real division boundary, just anonymous.
  return titleParts.length > 0
    ? { kind, ordinal: null, title: titleParts.join(" ").slice(0, 200) }
    : null;
}

/**
 * Finds every heading *occurrence* in `text` with its character offset.
 *
 * Unlike {@link extractSections} this does not deduplicate: a book repeats
 * `UNIT 19` in its body, its exercises, and its answer key, and each repeat
 * genuinely marks "the text below is about unit 19". Chunks are attributed to
 * the nearest anchor above them, so keeping every occurrence keeps that
 * attribution locally correct instead of pointing an answer-key chunk at a
 * heading hundreds of pages earlier.
 */
export function locateSectionAnchors(text: string): SectionAnchor[] {
  const lines = text.split("\n");
  const anchors: SectionAnchor[] = [];
  let offset = 0;

  for (let index = 0; index < lines.length && anchors.length < MAX_ANCHORS; index++) {
    const rawLine = lines[index];
    const headingMatch = MARKDOWN_HEADING.exec(rawLine);
    const candidate = cleanHeading(headingMatch ? headingMatch[1] : rawLine);

    if (candidate.length > 0) {
      const labelled = matchLabelled(candidate);
      const bareLabel = labelled ? null : BARE_LABEL_LINE.exec(candidate);
      const split = bareLabel
        ? readSplitHeading(bareLabel[1].toLowerCase() as SectionKind, lines, index)
        : null;

      const section =
        labelled ??
        split ??
        (headingMatch
          ? { kind: "heading" as const, ordinal: null, title: candidate.slice(0, 200) }
          : null);

      if (section) anchors.push({ offset, section });
    }

    offset += rawLine.length + 1;
  }

  return anchors;
}

/**
 * Canonical titles by `kind:ordinal`, taken from an outline produced by
 * {@link extractDocumentOutline}. Bare labels (`UNIT 16` and nothing more)
 * carry no title and are skipped; the first informative title per division wins.
 *
 * Titles are tidied for display: a leading restatement of the label
 * (`Appendix 7 American English` → `American English`) and a trailing page
 * number — both artefacts of heading lines lifted from a contents page — are
 * stripped, so {@link formatSectionPath} can prepend the label without
 * duplicating it.
 */
export function buildSectionTitleMap(sections: readonly DocumentSection[]): Map<string, string> {
  const titles = new Map<string, string>();
  for (const section of sections) {
    if (section.ordinal === null || isBareLabel(section)) continue;

    const title = section.title
      .replace(new RegExp(`^${section.kind}\\s+${section.ordinal}\\s*[:.–—-]?\\s*`, "i"), "")
      .replace(/\s+\d{1,4}$/, "")
      .trim();
    if (title.length < 2) continue;

    const key = `${section.kind}:${section.ordinal}`;
    if (!titles.has(key)) titles.set(key, title);
  }
  return titles;
}

/** Keeps a section path short enough to prepend to every chunk it labels. */
const SECTION_PATH_MAX = 120;

/**
 * Renders a heading occurrence as a human-readable path segment for chunk
 * attribution — `Unit 19: They're going to run out of petrol` — preferring the
 * outline's canonical title over the anchor's own line. Body headings are
 * routinely mangled by PDF conversion (a bare `UNIT 19`, or the unit number
 * fused onto exercise text), while the outline's titles were reconciled with
 * the contents page and are the best known name for the division.
 */
export function formatSectionPath(
  section: DocumentSection,
  titles: ReadonlyMap<string, string>
): string {
  if (section.ordinal === null) return section.title.slice(0, SECTION_PATH_MAX);

  const label = `${section.kind[0].toUpperCase()}${section.kind.slice(1)} ${section.ordinal}`;
  const title =
    titles.get(`${section.kind}:${section.ordinal}`) ??
    (isBareLabel(section) ? "" : section.title);

  return title ? `${label}: ${title}`.slice(0, SECTION_PATH_MAX) : label;
}

/** Lines from the top of a document searched for a contents page. */
const CONTENTS_SCAN_LINES = 4000;

/**
 * A line that is the contents page's own heading. When present, the scan starts
 * there: the front matter above it — copyright pages, ISBNs, print-run lines —
 * is full of small numbers, and any of them can be mistaken for entry 1 and
 * silently burn the real first entries' ordinals before the list even begins.
 */
const CONTENTS_ANCHOR = /^\s*(?:table\s+of\s+)?contents\s*$/i;

/** A contents entry may sit mid-line, so this matches anywhere a number opens a title. */
const CONTENTS_ENTRY = /(?:^|\s)(?:[-*•]\s+)?(\d{1,3})\s+(?=\S)/g;

/**
 * How far past `maxOrdinal` the scan keeps accepting entries. The heading scan's
 * max is a floor, not a total — a division whose body heading the conversion
 * mangled is invisible to it, so the contents page routinely continues past that
 * max. The ascent rule still decides what is *accepted*; this only stops the
 * accepted run from being cut off at a number we already know is too low.
 */
const CONTENTS_MAX_EXTENSION = 100;

/**
 * How far an entry's ordinal may jump ahead of the expected one. A contents page
 * mangled by PDF conversion drops the occasional line; without slack the scan
 * would stop dead at the first casualty.
 */
const CONTENTS_ORDINAL_TOLERANCE = 2;

/** Below this fraction of recovered titles, the parse is noise and is discarded. */
const CONTENTS_MIN_COVERAGE = 0.3;

/**
 * Strips markdown, then tidies the spacing a PDF-to-markdown pass leaves behind:
 * `( **I am doing** )` becomes `(I am doing)`. The leading dash is dropped only
 * when real text follows, so the title of `-ing clauses` survives.
 */
function cleanTitle(text: string): string {
  return cleanHeading(text)
    .replace(/\(\s+/g, "(")
    .replace(/\s+\)/g, ")")
    .replace(/\s+([.,;:])/g, "$1")
    .replace(/^[-–—\s]*(?=[A-Za-z(])/, "")
    .trim();
}

/**
 * Reads a document's contents page: a run of `<ordinal> <title>` entries near the
 * top, ascending from 1.
 *
 * This exists because a heading is often not where a division's *title* lives. In
 * a book converted from PDF, the heading may read `## **UNIT 1**` — the number
 * and nothing else — while "Present continuous (I am doing)" appears only on the
 * contents page. Counting headings answers "how many units"; only the contents
 * page answers "what is unit 1 about".
 *
 * Three details do the work:
 *
 *  - An ordinal must be preceded by start-of-line or whitespace, so the `1` in an
 *    ISBN (`978-1-108-…`) can never open an entry.
 *  - Only an *accepted* entry ends the previous entry's title. Any number would
 *    truncate `Present continuous and present simple 1 (I am doing and I do)` at
 *    its own `1`.
 *  - Ordinals must ascend, which keeps the scan inside the contents page. Exercise
 *    text later in the book is full of lines like `1 Julia doesn't drink tea`.
 *
 * @param maxOrdinal Highest ordinal the heading scan saw. The scan may accept up
 *   to {@link CONTENTS_MAX_EXTENSION} beyond it (see above), but the coverage
 *   test is still taken against this figure.
 * @returns Ordinal → title. Empty when too few entries were recovered to trust.
 */
export function extractContents(text: string, maxOrdinal: number): Map<number, string> {
  const titles = new Map<number, string>();
  if (maxOrdinal < 1) return titles;

  const lines = text.split("\n", CONTENTS_SCAN_LINES);
  const anchor = lines.findIndex((line) => CONTENTS_ANCHOR.test(line));
  let expected = 1;

  for (const line of anchor > 0 ? lines.slice(anchor) : lines) {
    if (expected > maxOrdinal + CONTENTS_MAX_EXTENSION) break;

    const accepted: { ordinal: number; at: number; from: number }[] = [];
    for (const match of line.matchAll(CONTENTS_ENTRY)) {
      const ordinal = Number(match[1]);
      if (ordinal < expected || ordinal > expected + CONTENTS_ORDINAL_TOLERANCE) continue;
      accepted.push({ ordinal, at: match.index, from: match.index + match[0].length });
      expected = ordinal + 1;
    }

    for (let index = 0; index < accepted.length; index++) {
      const stop = index + 1 < accepted.length ? accepted[index + 1].at : line.length;
      const title = cleanTitle(line.slice(accepted[index].from, stop));
      if (title.length >= 2 && title.length <= 140) titles.set(accepted[index].ordinal, title);
    }
  }

  return titles.size >= maxOrdinal * CONTENTS_MIN_COVERAGE ? titles : new Map();
}

/**
 * Whether a heading carries no information beyond its own label, as `## **UNIT 1**`
 * does. Such a title is worth replacing with the contents-page entry; a heading
 * that already reads `Chapter 1: The Starter` is not.
 */
function isBareLabel(section: DocumentSection): boolean {
  if (section.ordinal === null) return false;
  const normalized = section.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return normalized === `${section.kind} ${section.ordinal}`;
}

/** The numbered kind with the most divisions — a book's `unit`, not its `appendix`. */
function dominantNumberedKind(sections: readonly DocumentSection[]): SectionKindSummary | null {
  const numbered = summariseSections(sections).filter((kind) => kind.max !== null);
  return numbered.length > 0 ? numbered[0] : null;
}

/**
 * Parses a document's headings and reconciles them with the contents page:
 * a heading that is only a bare label borrows its title from the contents entry,
 * and a contents entry with no matching heading becomes a section of its own.
 *
 * The second half is what makes the *count* survive a bad PDF conversion. In a
 * converted book most body headings arrive mangled — split mid-word, fused onto
 * a neighbouring line — and the heading scan finds a scattered fraction of the
 * divisions that exist. The contents page lists every one of them, so a
 * division it names is real whether or not its body heading was readable.
 * Without the merge, the outline reports the scan's survivors as the document's
 * structure, and "how many units?" gets a floor dressed up as a total.
 *
 * This is what callers want. {@link extractSections} and {@link extractContents}
 * are exported for testing and for reuse on documents that have one but not the
 * other.
 */
export function extractDocumentOutline(text: string): DocumentSection[] {
  const sections = extractSections(text);
  const dominant = dominantNumberedKind(sections);
  if (!dominant || dominant.max === null) return sections;

  const contents = extractContents(text, dominant.max);
  if (contents.size === 0) return sections;

  const retitled = sections.map((section) => {
    if (section.kind !== dominant.kind || section.ordinal === null) return section;
    if (!isBareLabel(section)) return section;

    const title = contents.get(section.ordinal);
    return title ? { ...section, title } : section;
  });

  const scanned = new Set(
    sections.filter((section) => section.kind === dominant.kind).map((section) => section.ordinal)
  );
  const unscanned = [...contents.entries()]
    .filter(([ordinal]) => !scanned.has(ordinal))
    .sort(([a], [b]) => a - b)
    .map(([ordinal, title]) => ({ kind: dominant.kind, ordinal, title }));

  return [...retitled, ...unscanned].slice(0, MAX_SECTIONS);
}

/**
 * Tallies sections by kind.
 *
 * `contiguous` is the honest-reporting knob: `Unit 1..145` with all 145 present
 * means the extractor almost certainly found every division, whereas a gap means
 * some heading was formatted unusually and the count is a floor, not a total.
 * {@link summariseSections} exposes that so the prompt can say which it is.
 */
export function summariseSections(sections: readonly DocumentSection[]): SectionKindSummary[] {
  const byKind = new Map<SectionKind, number[]>();
  const unnumbered = new Map<SectionKind, number>();

  for (const section of sections) {
    if (section.ordinal === null) {
      unnumbered.set(section.kind, (unnumbered.get(section.kind) ?? 0) + 1);
      continue;
    }
    const ordinals = byKind.get(section.kind) ?? [];
    ordinals.push(section.ordinal);
    byKind.set(section.kind, ordinals);
  }

  const summaries: SectionKindSummary[] = [];

  for (const [kind, ordinals] of byKind) {
    const distinct = [...new Set(ordinals)].sort((a, b) => a - b);
    const min = distinct[0];
    const max = distinct[distinct.length - 1];
    summaries.push({
      kind,
      count: distinct.length,
      min,
      max,
      contiguous: distinct.length === max - min + 1,
    });
  }

  for (const [kind, count] of unnumbered) {
    summaries.push({ kind, count, min: null, max: null, contiguous: false });
  }

  return summaries.sort((a, b) => b.count - a.count);
}
