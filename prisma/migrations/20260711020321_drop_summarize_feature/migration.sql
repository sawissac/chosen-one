-- NOTE: `prisma migrate dev` generated `DROP INDEX "document_chunks_embedding_idx"`
-- here as well, because the HNSW index lives on an `Unsupported("vector")` column
-- the schema cannot declare. It was removed by hand: dropping it would silently
-- turn every retrieval into a sequential scan.

-- AlterTable
ALTER TABLE "documents" DROP COLUMN "summarizedAt",
DROP COLUMN "summary",
DROP COLUMN "summaryError",
DROP COLUMN "summaryStatus";

-- AlterTable
ALTER TABLE "projects" DROP COLUMN "summaryModel",
DROP COLUMN "summaryProvider";

-- DropEnum
DROP TYPE "SummaryStatus";
