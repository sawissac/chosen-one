/**
 * Static tuning values for the RAG knowledge base.
 *
 * Route paths live in `constants/api.ts`; embedding/chat model catalogs live in
 * `constants/ai-models.ts`.
 */

/**
 * How often the documents list is re-fetched while a summary job is in flight.
 *
 * Summarization runs detached from the request that started it and has no push
 * channel, so `running → ready | failed` is only ever observed by asking again.
 * Three seconds keeps a short document's transition feeling immediate without
 * hammering the route during a long map-reduce run; polling stops entirely once
 * no document is `pending` or `running`.
 */
export const SUMMARY_POLL_INTERVAL_MS = 3_000;

/** Summary states that mean a background job is still expected to finish. */
export const IN_FLIGHT_SUMMARY_STATUSES = ["pending", "running"] as const;
