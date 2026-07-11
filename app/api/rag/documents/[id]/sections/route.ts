import { apiError, apiErrorFromException, apiSuccess } from "@/app/api/api";
import { reassembleChunks } from "@/lib/chunking";
import { prisma } from "@/lib/prisma";
import { extractDocumentOutline, summariseSections } from "@/lib/structure";

type Params = Promise<{ id: string }>;

/**
 * POST /api/rag/documents/[id]/sections — (re)parse a document's structural outline.
 *
 * Ingestion extracts sections from the raw upload. This endpoint backfills
 * documents ingested before the `sections` column existed, and re-parses any
 * document after the extractor improves.
 *
 * Because `Document` keeps no `content` column, the source text is rebuilt from
 * the stored chunks. That is very nearly lossless (see `reassembleChunks`), but a
 * heading a chunk boundary split may be missed — which is why ingestion parses
 * the raw text instead, and why this path exists only for documents that no
 * longer have one.
 *
 * Deterministic and cheap: no model call, no embedding, so it runs inline.
 *
 * Response: { data: { id, sectionCount, kinds } }
 */
export async function POST(_request: Request, { params }: { params: Params }) {
  try {
    const { id } = await params;

    const document = await prisma.document.findUnique({
      where: { id },
      select: { chunks: { orderBy: { chunkIndex: "asc" }, select: { content: true } } },
    });

    if (!document) return apiError("Not found", 404);
    if (document.chunks.length === 0) return apiError("Document has no chunks to parse");

    const text = reassembleChunks(document.chunks.map((chunk) => chunk.content));
    const sections = extractDocumentOutline(text);

    await prisma.document.update({ where: { id }, data: { sections } });

    return apiSuccess({ id, sectionCount: sections.length, kinds: summariseSections(sections) });
  } catch (error) {
    return apiErrorFromException(error);
  }
}
