/**
 * Retrieval-quality eval harness for the RAG knowledge base.
 *
 * Runs every golden question through {@link retrieveChunks} in both retrieval
 * modes and reports recall@k and MRR, so a change to chunking, embeddings, or
 * search can be judged by measurement instead of vibes.
 *
 * Usage:
 *   npm run rag:eval               # score vector vs hybrid on the golden set
 *   npm run rag:eval -- --verify   # check every `expect` phrase still exists in the corpus
 *   npm run rag:eval -- --golden path/to/other.json
 *
 * Golden-set format: see scripts/rag-eval.golden.json. A retrieved chunk is a
 * hit for a question when its normalized content contains any `expect` phrase.
 * Phrases are verbatim corpus quotes, so recall failures mean ranking failures,
 * not grading failures — run `--verify` after re-ingesting to keep that true.
 *
 * Requires: Postgres up (`npm run docker:up`) and the project's embedding
 * provider reachable (Ollama for `nomic-embed-text`).
 */

import "dotenv/config";

import { readFileSync } from "node:fs";
import path from "node:path";

import { prisma } from "@/lib/prisma";
import { MAX_TOP_K, rerankProjectChunks, retrieveChunks, type RetrievalMode } from "@/lib/rag";

/** Ranks at which recall is reported. Bounded by {@link MAX_TOP_K}. */
const RECALL_KS = [1, 5, 10, MAX_TOP_K];

interface GoldenQuestion {
  id: string;
  question: string;
  expect: string[];
}

interface GoldenSet {
  projectName: string;
  questions: GoldenQuestion[];
}

/**
 * Collapses the differences between JSON-authored phrases and corpus text:
 * curly quotes straightened, case folded, whitespace runs (including the
 * mid-sentence line breaks PDF extraction leaves behind) collapsed to a space.
 */
function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

/** 1-based rank of the first hit among `contents`, or null when nothing matched. */
function firstHitRank(contents: string[], phrases: string[]): number | null {
  const needles = phrases.map(normalize);
  for (let index = 0; index < contents.length; index++) {
    const haystack = normalize(contents[index]);
    if (needles.some((needle) => haystack.includes(needle))) return index + 1;
  }
  return null;
}

function loadGoldenSet(): GoldenSet {
  const flagIndex = process.argv.indexOf("--golden");
  const goldenPath =
    flagIndex !== -1 && process.argv[flagIndex + 1]
      ? path.resolve(process.argv[flagIndex + 1])
      : path.resolve(__dirname, "rag-eval.golden.json");

  const golden = JSON.parse(readFileSync(goldenPath, "utf8")) as GoldenSet;
  if (!golden.projectName || !Array.isArray(golden.questions) || golden.questions.length === 0) {
    throw new Error(`Golden set at ${goldenPath} needs a projectName and a non-empty questions[]`);
  }
  return golden;
}

async function resolveProjectId(projectName: string): Promise<string> {
  const project = await prisma.project.findFirst({
    where: { name: projectName },
    select: { id: true, name: true },
  });
  if (!project) throw new Error(`No project named "${projectName}" — check the golden set.`);
  return project.id;
}

/**
 * Confirms every expect phrase appears in at least one stored chunk, scanning
 * the whole corpus with the same normalization the grader uses. A phrase with
 * zero matches can never be retrieved, which silently poisons every metric.
 */
async function verifyGoldenSet(golden: GoldenSet, projectId: string): Promise<void> {
  const chunks = await prisma.documentChunk.findMany({
    where: { projectId },
    select: { content: true },
  });
  const corpus = chunks.map((chunk) => normalize(chunk.content));

  let missing = 0;
  for (const question of golden.questions) {
    for (const phrase of question.expect) {
      const needle = normalize(phrase);
      const matches = corpus.filter((content) => content.includes(needle)).length;
      if (matches === 0) {
        missing++;
        console.log(`MISS  [${question.id}] "${phrase}"`);
      } else {
        console.log(`ok    [${question.id}] "${phrase}" — ${matches} chunk(s)`);
      }
    }
  }

  console.log(
    missing === 0
      ? `\nAll phrases present across ${corpus.length} chunks.`
      : `\n${missing} phrase(s) missing — fix the golden set before trusting eval numbers.`
  );
  process.exitCode = missing === 0 ? 0 : 1;
}

/** `rerank` = hybrid retrieval followed by the local-LLM rerank pass. */
type EvalMode = RetrievalMode | "rerank";

interface ModeResult {
  ranks: (number | null)[];
  totalMs: number;
}

async function runMode(golden: GoldenSet, projectId: string, mode: EvalMode): Promise<ModeResult> {
  const ranks: (number | null)[] = [];
  const started = Date.now();

  // Sequential on purpose: parallel embedding requests can swamp a local Ollama.
  for (const question of golden.questions) {
    const retrieved = await retrieveChunks({
      projectId,
      query: question.question,
      topK: MAX_TOP_K,
      mode: mode === "rerank" ? "hybrid" : mode,
    });
    const graded =
      mode === "rerank"
        ? await rerankProjectChunks({
            projectId,
            query: question.question,
            chunks: retrieved,
            topK: MAX_TOP_K,
          })
        : retrieved;
    ranks.push(firstHitRank(graded.map((chunk) => chunk.content), question.expect));
  }

  return { ranks, totalMs: Date.now() - started };
}

function recallAt(ranks: (number | null)[], k: number): number {
  return ranks.filter((rank) => rank !== null && rank <= k).length / ranks.length;
}

function meanReciprocalRank(ranks: (number | null)[]): number {
  const sum = ranks.reduce<number>((acc, rank) => acc + (rank === null ? 0 : 1 / rank), 0);
  return sum / ranks.length;
}

function formatPercent(value: number): string {
  return `${(value * 100).toFixed(0)}%`;
}

async function runEval(golden: GoldenSet, projectId: string): Promise<void> {
  const modes: EvalMode[] = ["vector", "hybrid", "rerank"];
  const results = new Map<EvalMode, ModeResult>();

  for (const mode of modes) {
    console.log(`Running ${golden.questions.length} questions in mode "${mode}"…`);
    results.set(mode, await runMode(golden, projectId, mode));
  }

  console.log("\nPer-question rank of first relevant chunk (lower is better, — = not in top " +
    `${MAX_TOP_K}):\n`);
  const idWidth = Math.max(...golden.questions.map((question) => question.id.length));
  console.log(`${"question".padEnd(idWidth)}  ${modes.map((mode) => mode.padEnd(6)).join("  ")}`);
  golden.questions.forEach((question, index) => {
    const cells = modes.map((mode) => String(results.get(mode)!.ranks[index] ?? "—").padEnd(6));
    console.log(`${question.id.padEnd(idWidth)}  ${cells.join("  ")}`);
  });

  console.log("\nSummary:\n");
  console.log(`metric      ${modes.map((mode) => mode.padEnd(8)).join("")}`);
  for (const k of RECALL_KS) {
    const row = modes.map((mode) => formatPercent(recallAt(results.get(mode)!.ranks, k)).padEnd(8));
    console.log(`recall@${String(k).padEnd(4)}${row.join("")}`);
  }
  const mrrRow = modes.map((mode) => meanReciprocalRank(results.get(mode)!.ranks).toFixed(3).padEnd(8));
  console.log(`MRR         ${mrrRow.join("")}`);
  const latencyRow = modes.map((mode) =>
    `${Math.round(results.get(mode)!.totalMs / golden.questions.length)}ms`.padEnd(8)
  );
  console.log(`avg latency ${latencyRow.join("")}`);
}

async function main(): Promise<void> {
  const golden = loadGoldenSet();
  const projectId = await resolveProjectId(golden.projectName);

  if (process.argv.includes("--verify")) {
    await verifyGoldenSet(golden, projectId);
  } else {
    await runEval(golden, projectId);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
