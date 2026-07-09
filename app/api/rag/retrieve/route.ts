import { apiError, apiErrorFromException, apiSuccess } from "@/app/api/api";
import { MAX_TOP_K, retrieveChunks } from "@/lib/rag";

/**
 * POST /api/rag/retrieve — semantic search over a project's knowledge base.
 *
 * Embeds `query` with the project's configured embedding provider and returns the
 * most similar chunks, ordered most-similar first. The chat route performs the
 * same retrieval internally; this endpoint exposes it directly so retrieval
 * quality can be inspected and tuned on its own.
 *
 * Body: { projectId, query, topK? }
 * Response: { data: RetrievedChunk[] }
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { projectId, query, topK } = body ?? {};

    if (typeof projectId !== "string" || projectId.trim().length === 0) {
      return apiError("`projectId` is required");
    }
    if (typeof query !== "string" || query.trim().length === 0) {
      return apiError("`query` is required");
    }
    if (topK !== undefined && (typeof topK !== "number" || !Number.isInteger(topK) || topK < 1)) {
      return apiError("`topK` must be a positive integer");
    }
    if (typeof topK === "number" && topK > MAX_TOP_K) {
      return apiError(`\`topK\` must not exceed ${MAX_TOP_K}`);
    }

    const chunks = await retrieveChunks({
      projectId,
      query,
      ...(typeof topK === "number" ? { topK } : {}),
    });

    return apiSuccess(chunks);
  } catch (error) {
    return apiErrorFromException(error);
  }
}
