-- CreateTable
CREATE TABLE "global_api_keys" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "google" TEXT,
    "openRouter" TEXT,
    "ollamaUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "global_api_keys_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_api_keys" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "globalApiKeysId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_api_keys_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "project_api_keys_projectId_key" ON "project_api_keys"("projectId");

-- AddForeignKey
ALTER TABLE "project_api_keys" ADD CONSTRAINT "project_api_keys_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_api_keys" ADD CONSTRAINT "project_api_keys_globalApiKeysId_fkey" FOREIGN KEY ("globalApiKeysId") REFERENCES "global_api_keys"("id") ON DELETE SET NULL ON UPDATE CASCADE;
