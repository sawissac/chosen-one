/**
 * Text chunking for the RAG knowledge base.
 *
 * Splits a document into overlapping, roughly equal-sized windows before they
 * are embedded. Overlap matters: a sentence that straddles a chunk boundary
 * would otherwise lose its surrounding context in every chunk that contains it.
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
