-- CreateEnum
CREATE TYPE "SummaryStatus" AS ENUM ('pending', 'running', 'ready', 'failed');

-- NOTE: `prisma migrate dev` generated `DROP INDEX "document_chunks_embedding_idx"`
-- here and it was deliberately deleted. That is the HNSW index created by
-- 20260709064053_add_rag_pgvector. Prisma cannot represent an HNSW index over an
-- `Unsupported("vector(768)")` column, so every migration diff reports it as drift
-- and proposes dropping it. Dropping it breaks nothing loudly — retrieval keeps
-- returning correct rows, it just falls back to a sequential scan and a full sort
-- of every chunk in the project. Strip the DROP from future generated migrations.

-- AlterTable
ALTER TABLE "documents" ADD COLUMN     "summarizedAt" TIMESTAMP(3),
ADD COLUMN     "summary" TEXT,
ADD COLUMN     "summaryError" TEXT,
ADD COLUMN     "summaryStatus" "SummaryStatus" NOT NULL DEFAULT 'pending';
