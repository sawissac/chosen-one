/**
 * Re-runs the ingestion pipeline over documents that are already stored, so
 * pipeline improvements (ligature repair, section attribution, contextual
 * embedding) reach chunks ingested before those improvements existed.
 *
 * Usage:
 *   npx tsx scripts/rag-reingest.ts                    # every document
 *   npx tsx scripts/rag-reingest.ts --project English  # one project's documents
 *
 * Re-embeds every chunk, so the embedding provider must be reachable. Each
 * document swaps atomically — a crash mid-run leaves it either old or new,
 * never half. Safe to re-run.
 */

import "dotenv/config";

import { prisma } from "@/lib/prisma";
import { reingestDocument } from "@/lib/rag";

async function main(): Promise<void> {
  const flagIndex = process.argv.indexOf("--project");
  const projectName = flagIndex !== -1 ? process.argv[flagIndex + 1] : undefined;

  const documents = await prisma.document.findMany({
    where: projectName ? { project: { name: projectName } } : undefined,
    select: { id: true, title: true, project: { select: { name: true } } },
    orderBy: { createdAt: "asc" },
  });

  if (documents.length === 0) {
    console.log(projectName ? `No documents in project "${projectName}".` : "No documents.");
    return;
  }

  for (const document of documents) {
    console.log(`Re-ingesting "${document.title}" (project: ${document.project.name})…`);
    const started = Date.now();

    const result = await reingestDocument(document.id, (done, total) => {
      if (done % 320 === 0 || done === total) {
        console.log(`  embedded ${done}/${total} chunks`);
      }
    });

    const seconds = ((Date.now() - started) / 1000).toFixed(1);
    console.log(`  done: ${result.chunkCount} chunks in ${seconds}s`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
