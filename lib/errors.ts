/**
 * Application error types that carry an HTTP status.
 *
 * Deliberately dependency-free: `app/api/api.ts` imports this to map thrown
 * errors onto responses, and it must not drag heavier modules (Prisma client,
 * AI SDK) into every route bundle.
 */

/** An error that knows which HTTP status it should produce. */
export class HttpError extends Error {
  constructor(
    message: string,
    readonly status: number = 400
  ) {
    super(message);
    this.name = "HttpError";
  }
}

/** A failure inside the RAG pipeline (ingestion, embedding, or retrieval). */
export class RagError extends HttpError {
  constructor(message: string, status = 400) {
    super(message, status);
    this.name = "RagError";
  }
}

/**
 * Pulls a human-readable message out of whatever a failed request threw.
 *
 * RTK Query rejects with a plain `{ status, data }` object rather than an
 * `Error`, so an `instanceof Error` check alone silently loses the server's
 * message (our API puts it in `{ error: string }` — see app/api/api.ts).
 *
 * @returns The server's message, else the Error's message, else `undefined`.
 */
export function getApiErrorMessage(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null && "data" in error) {
    const data = (error as { data?: unknown }).data;
    if (typeof data === "object" && data !== null && "error" in data) {
      const message = (data as { error?: unknown }).error;
      if (typeof message === "string" && message.length > 0) return message;
    }
  }
  if (error instanceof Error && error.message.length > 0) return error.message;
  return undefined;
}
