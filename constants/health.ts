/**
 * Live status checker tuning.
 */

/** How often the top-bar status indicator re-probes `/api/health`. */
export const HEALTH_POLL_INTERVAL_MS = 15_000;

/** Server-side timeout for the Ollama probe before it is reported down. */
export const OLLAMA_HEALTH_TIMEOUT_MS = 3_000;
