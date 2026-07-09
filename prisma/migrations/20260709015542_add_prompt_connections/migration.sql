-- AlterTable
ALTER TABLE "prompts" ADD COLUMN     "posX" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "posY" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "prompt_connections" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "projectId" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,

    CONSTRAINT "prompt_connections_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "prompt_connections_projectId_idx" ON "prompt_connections"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "prompt_connections_sourceId_targetId_key" ON "prompt_connections"("sourceId", "targetId");

-- AddForeignKey
ALTER TABLE "prompt_connections" ADD CONSTRAINT "prompt_connections_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prompt_connections" ADD CONSTRAINT "prompt_connections_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "prompts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prompt_connections" ADD CONSTRAINT "prompt_connections_targetId_fkey" FOREIGN KEY ("targetId") REFERENCES "prompts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
