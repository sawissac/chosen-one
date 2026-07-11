/**
 * Text chunking for the RAG knowledge base, and its inverse.
 *
 * {@link chunkText} splits a document into overlapping, roughly equal-sized
 * windows before they are embedded. Overlap matters: a sentence that straddles a
 * chunk boundary would otherwise lose its surrounding context in every chunk that
 * contains it.
 *
 * {@link reassembleChunks} glues those windows back into (approximately) the
 * original text. Summarization needs it because `Document` stores no `content`
 * column — once ingested, the chunks *are* the document.
 *
 * The splitter is character-based (not token-based) so it stays dependency-free.
 * It prefers to cut on a natural boundary — paragraph, then sentence, then word —
 * rather than mid-word.
 */

/** Tuning knobs for {@link chunkText}. */
export interface ChunkOptions {
  /** Maximum characters per chunk. Defaults to 1000. */
  size?: number;
  /** Characters of overlap carried from the end of one chunk into the next. Defaults to 200. */
  overlap?: number;
}

export const DEFAULT_CHUNK_SIZE = 1000;
export const DEFAULT_CHUNK_OVERLAP = 200;

/**
 * Separators tried in priority order when looking for a natural cut point.
 * Earlier entries produce more semantically coherent chunks.
 */
const BOUNDARY_SEPARATORS = ["\n\n", ".\n", ". ", "\n", " "] as const;

/**
 * Fraction of a window that must be consumed before a boundary is acceptable.
 * Without this, a separator near the start of the window would produce a tiny chunk.
 */
const MIN_WINDOW_FILL = 0.6;

/**
 * Finds the best natural cut point inside `text` between `start` and `hardEnd`.
 *
 * @returns An absolute index to cut at (exclusive), or `null` when no separator
 *   exists in the acceptable region — the caller should then cut at `hardEnd`.
 */
function findBoundary(text: string, start: number, hardEnd: number): number | null {
  const earliestEnd = start + Math.ceil((hardEnd - start) * MIN_WINDOW_FILL);
  const region = text.slice(earliestEnd, hardEnd);

  for (const separator of BOUNDARY_SEPARATORS) {
    const index = region.lastIndexOf(separator);
    if (index !== -1) return earliestEnd + index + separator.length;
  }

  return null;
}

/**
 * Splits `text` into overlapping chunks suitable for embedding.
 *
 * Line endings are normalized to `\n` and the input is trimmed. Text shorter
 * than `size` yields a single chunk. Empty/whitespace-only input yields `[]`.
 *
 * @param text Raw document text.
 * @param options See {@link ChunkOptions}.
 * @returns Non-empty, trimmed chunks in document order.
 * @throws RangeError If `overlap` is not smaller than `size` (would never advance).
 *
 * @example
 * chunkText("para one\n\npara two", { size: 12, overlap: 4 });
 */
export function chunkText(text: string, options: ChunkOptions = {}): string[] {
  const size = options.size ?? DEFAULT_CHUNK_SIZE;
  const overlap = options.overlap ?? DEFAULT_CHUNK_OVERLAP;

  if (size <= 0) throw new RangeError("`size` must be greater than 0");
  if (overlap < 0) throw new RangeError("`overlap` must not be negative");
  if (overlap >= size) throw new RangeError("`overlap` must be smaller than `size`");

  const normalized = text.replace(/\r\n?/g, "\n").trim();
  if (normalized.length === 0) return [];
  if (normalized.length <= size) return [normalized];

  const chunks: string[] = [];
  let start = 0;

  while (start < normalized.length) {
    const hardEnd = Math.min(start + size, normalized.length);
    const end = hardEnd < normalized.length ? findBoundary(normalized, start, hardEnd) ?? hardEnd : hardEnd;

    const chunk = normalized.slice(start, end).trim();
    if (chunk.length > 0) chunks.push(chunk);

    if (end >= normalized.length) break;
    // `Math.max(..., start + 1)` guarantees forward progress even if a boundary
    // lands inside the overlap window.
    start = Math.max(end - overlap, start + 1);
  }

  return chunks;
}

/**
 * Removes the overlap that {@link chunkText} carried from the end of `previous`
 * into the start of `next`, returning only the new text in `next`.
 *
 * The exact cut points are not recoverable from the chunks alone — each is
 * trimmed and its boundary moved to a separator — so this searches for the
 * longest suffix of `previous` that opens `next`.
 *
 * `maxOverlap` must not exceed the `overlap` the chunks were produced with.
 * `chunkText` starts each chunk at exactly `end - overlap` of the previous one,
 * so the true overlap is at most `overlap` characters (trimming can only shrink
 * it). Searching beyond that bound lets periodic text — `"abc def "` repeated —
 * match a longer, accidental suffix, and stripping it silently deletes real
 * content. Under-stripping merely repeats a clause, which is why the search runs
 * downward from the bound and gives up rather than reaching further.
 */
export function stripOverlap(previous: string, next: string, maxOverlap: number): string {
  const limit = Math.min(maxOverlap, previous.length, next.length);

  for (let length = limit; length > 0; length--) {
    if (previous.endsWith(next.slice(0, length))) return next.slice(length);
  }
  return next;
}

/**
 * Rebuilds an approximation of the original document from its ordered chunks.
 *
 * Two ways the result differs from the original, both harmless to its consumers
 * (heading extraction reads lines, not exact offsets) and both chosen over the
 * alternative of losing text:
 *
 *  - Chunks are re-joined with a single space, because `chunkText` trimmed each
 *    one and did not record which separator it cut on. Word boundaries survive;
 *    a cut that landed inside an unbroken token (a long hash, a base64 blob)
 *    gains a space it did not have.
 *  - When the overlap between two chunks cannot be identified, the whole chunk
 *    is appended, repeating up to `overlap` characters.
 *
 * @param chunks Chunk contents in `chunkIndex` order.
 * @param overlap The `overlap` the chunks were produced with. Passing a larger
 *   value risks deleting content — see {@link stripOverlap}.
 */
export function reassembleChunks(
  chunks: readonly string[],
  overlap: number = DEFAULT_CHUNK_OVERLAP
): string {
  if (chunks.length === 0) return "";

  const parts = [chunks[0]];

  for (let index = 1; index < chunks.length; index++) {
    // Compare against the *whole* previous chunk, not the remainder already
    // pushed onto `parts`: the overlap is a suffix of the original chunk, and a
    // remainder shorter than `overlap` would no longer contain it.
    const remainder = stripOverlap(chunks[index - 1], chunks[index], overlap);
    if (remainder.length > 0) parts.push(remainder);
  }

  return parts.join(" ");
}
