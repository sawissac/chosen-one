-- NOTE: `prisma migrate dev` generated `DROP INDEX "document_chunks_embedding_idx"`
-- here (plus a bogus `DROP INDEX "document_chunks_tsv_idx"` / `DROP DEFAULT` pair)
-- because the HNSW index and the generated tsv column are hand-written — Prisma
-- cannot express either in the schema. Rewritten manually, as in every migration
-- since 20260710041116.

ALTER TABLE "document_chunks" ADD COLUMN "sectionPath" TEXT;

-- Rebuild `tsv` to index the section path alongside the content, so a full-text
-- query like "present perfect" also reaches chunks whose *section* is named
-- that even when the chunk text itself paraphrases. A generated column's
-- expression cannot be altered in place, so drop and re-add.
DROP INDEX "document_chunks_tsv_idx";
ALTER TABLE "document_chunks" DROP COLUMN "tsv";
ALTER TABLE "document_chunks"
  ADD COLUMN "tsv" tsvector
  GENERATED ALWAYS AS (
    to_tsvector('english', coalesce("sectionPath", '') || ' ' || "content")
  ) STORED;

CREATE INDEX "document_chunks_tsv_idx" ON "document_chunks" USING GIN ("tsv");
