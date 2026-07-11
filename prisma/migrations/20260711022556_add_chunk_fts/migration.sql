-- NOTE: `prisma migrate dev` generated `DROP INDEX "document_chunks_embedding_idx"`
-- here because the HNSW index was hand-written (Prisma cannot express it in the
-- schema). Removed manually, as in every migration since 20260710041116.

-- Full-text search column for the keyword arm of hybrid retrieval (lib/rag.ts).
-- GENERATED ALWAYS: Postgres computes it from `content` on insert/update, so
-- existing rows are backfilled by this ALTER and new chunks need no app code.
ALTER TABLE "document_chunks"
  ADD COLUMN "tsv" tsvector
  GENERATED ALWAYS AS (to_tsvector('english', "content")) STORED;

CREATE INDEX "document_chunks_tsv_idx" ON "document_chunks" USING GIN ("tsv");
