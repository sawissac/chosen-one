import { apiSuccess } from "@/app/api/api";
import { OLLAMA_HEALTH_TIMEOUT_MS } from "@/constants/health";
import { DEFAULT_OLLAMA_BASE_URL, ollamaNativeApiUrl } from "@/lib/embeddings";
import { prisma } from "@/lib/prisma";
import type { HealthDTO, ServiceHealthDTO } from "@/types/health";

/**
 * Runs one probe, timing it and mapping any throw into an `ok: false` result
 * so a dead service can never turn the health endpoint itself into a 500.
 */
async function probe(check: () => Promise<unknown>): Promise<ServiceHealthDTO> {
  const start = Date.now();
  try {
    await check();
    return { ok: true, latencyMs: Date.now() - start };
  } catch (error) {
    return {
      ok: false,
      latencyMs: Date.now() - start,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/** Postgres liveness: the cheapest possible round trip through the pool. */
function checkPostgres() {
  return prisma.$queryRaw`SELECT 1`;
}

/**
 * Ollama liveness: `GET /api/version` on the native surface — the lightest
 * endpoint the server exposes (no model listing, no inference).
 */
async function checkOllama() {
  const url = `${ollamaNativeApiUrl(DEFAULT_OLLAMA_BASE_URL)}/version`;
  const res = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(OLLAMA_HEALTH_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`Ollama responded ${res.status}`);
}

/**
 * GET /api/health
 * Probes Postgres and Ollama in parallel and reports each service's liveness
 * and latency. Always responds 200 — per-service state lives in the body.
 */
export async function GET() {
  const [postgres, ollama] = await Promise.all([
    probe(checkPostgres),
    probe(checkOllama),
  ]);

  const health: HealthDTO = {
    postgres,
    ollama,
    checkedAt: new Date().toISOString(),
  };

  return apiSuccess(health);
}
