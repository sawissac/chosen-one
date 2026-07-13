/**
 * DTOs for the live service health check (`GET /api/health`).
 */

/** Result of probing one backing service. */
export type ServiceHealthDTO = {
  /** Whether the probe succeeded. */
  ok: boolean;
  /** Round-trip time of the probe in milliseconds. */
  latencyMs: number;
  /** Failure reason when `ok` is false. */
  error?: string;
};

/** Envelope returned by `GET /api/health`. */
export type HealthDTO = {
  postgres: ServiceHealthDTO;
  ollama: ServiceHealthDTO;
  /** ISO timestamp of when the probes ran. */
  checkedAt: string;
};
