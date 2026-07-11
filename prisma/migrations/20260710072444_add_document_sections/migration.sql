-- NOTE: `prisma migrate dev` generated `DROP INDEX "document_chunks_embedding_idx"`
-- here and it was deliberately deleted. See 20260710041116_add_document_summary and
-- prompts/project_structure.md — Prisma cannot represent the HNSW index over the
-- `Unsupported("vector(768)")` column and proposes dropping it on every migration.
-- Dropping it breaks nothing loudly; retrieval just degrades to a sequential scan.

-- AlterTable
ALTER TABLE "documents" ADD COLUMN     "sections" JSONB;
