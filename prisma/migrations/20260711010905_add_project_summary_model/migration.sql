-- NOTE: `prisma migrate dev` generated `DROP INDEX "document_chunks_embedding_idx"`
-- here and it was deliberately deleted. See 20260710041116_add_document_summary —
-- Prisma cannot represent the HNSW index over the `Unsupported("vector(768)")`
-- column, so every migration diff reports it as drift and proposes dropping it.
-- Dropping it degrades retrieval to a sequential scan. Strip the DROP from future
-- generated migrations. (This migration first shipped with the DROP; the index was
-- manually recreated on the databases it had already run against.)

-- AlterTable
ALTER TABLE "projects" ADD COLUMN     "summaryModel" TEXT,
ADD COLUMN     "summaryProvider" TEXT;
