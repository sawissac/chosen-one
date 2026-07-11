import { apiError, apiErrorFromException, apiSuccess } from "@/app/api/api";
import { prisma } from "@/lib/prisma";
import { ingestDocument } from "@/lib/rag";
import { summarizeDocument } from "@/lib/rag-summary";
import { after } from "next/server";

/** Source labels accepted by POST. Informational only — how the text reached us. */
const VALID_SOURCE_TYPES = ["paste", "upload"] as const;

/**
 * Ingestion embeds every chunk and then summarizes the whole document, both of
 * which are slow model calls. The platform default would cut the `after()`
 * callback off mid-summary.
 */
export const maxDuration = 800;

/**
 * GET /api/rag/documents?projectId=… — list a project's knowledge-base documents.
 *
 * Returns each document with its chunk count. Embeddings are never sent to the
 * client; they are large and useless outside the database.
 */
export async function GET(request: Request) {
  try {
    const projectId = new URL(request.url).searchParams.get("projectId");

    const documents = await prisma.document.findMany({
      where: projectId ? { projectId } : undefined,
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { chunks: true } } },
    });

    return apiSuccess(
      documents.map(({ _count, ...document }) => ({ ...document, chunkCount: _count.chunks }))
    );
  } catch (error) {
    return apiErrorFromException(error);
  }
}

/**
 * POST /api/rag/documents — ingest a document into a project's knowledge base.
 *
 * Chunks the content, embeds every chunk with the project's configured embedding
 * provider, and stores the vectors in pgvector. This is a slow request: it makes
 * a network call to the embedding provider before writing.
 *
 * Summarization is then scheduled with `after()`, so it runs once the 201 has
 * been sent rather than adding minutes to this request. The document returns with
 * `summaryStatus: "pending"` and the client polls the list endpoint until it
 * flips to `ready` or `failed`. Retrieval works throughout — only overview
 * questions need the summary.
 *
 * Body: { projectId, title, content, sourceType? }
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { projectId, title, content, sourceType } = body ?? {};

    if (typeof projectId !== "string" || projectId.trim().length === 0) {
      return apiError("`projectId` is required");
    }
    if (typeof title !== "string" || title.trim().length === 0) {
      return apiError("`title` is required");
    }
    if (typeof content !== "string" || content.trim().length === 0) {
      return apiError("`content` is required");
    }
    if (sourceType !== undefined && !VALID_SOURCE_TYPES.includes(sourceType)) {
      return apiError(`\`sourceType\` must be one of: ${VALID_SOURCE_TYPES.join(", ")}`);
    }

    const document = await ingestDocument({
      projectId,
      title: title.trim(),
      content,
      ...(sourceType ? { sourceType } : {}),
    });

    // Runs after the response is flushed. `summarizeDocument` records its own
    // failures on the row, so nothing here can reject.
    after(() => summarizeDocument(document.id));

    return apiSuccess(document, 201);
  } catch (error) {
    return apiErrorFromException(error);
  }
}
