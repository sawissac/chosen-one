import { apiError, apiErrorFromException, apiSuccess } from "@/app/api/api";
import { prisma } from "@/lib/prisma";

type Params = Promise<{ id: string }>;

/**
 * GET /api/rag/documents/[id] — fetch one document with its chunk metadata.
 *
 * Chunk `content` and `chunkIndex` are returned; the `embedding` column is a
 * pgvector value invisible to Prisma's typed client and is never exposed.
 */
export async function GET(_request: Request, { params }: { params: Params }) {
  try {
    const { id } = await params;

    const document = await prisma.document.findUnique({
      where: { id },
      include: {
        chunks: {
          orderBy: { chunkIndex: "asc" },
          select: { id: true, chunkIndex: true, content: true },
        },
      },
    });

    if (!document) return apiError("Not found", 404);
    return apiSuccess(document);
  } catch (error) {
    return apiErrorFromException(error);
  }
}

/**
 * DELETE /api/rag/documents/[id] — delete a document.
 *
 * Its chunks (and their embeddings) are removed by the `onDelete: Cascade`
 * foreign key on DocumentChunk.
 */
export async function DELETE(_request: Request, { params }: { params: Params }) {
  try {
    const { id } = await params;
    await prisma.document.delete({ where: { id } });
    return apiSuccess({ id });
  } catch (error) {
    return apiErrorFromException(error);
  }
}
