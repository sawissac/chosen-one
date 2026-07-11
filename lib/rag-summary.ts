/**
 * Whole-document summarization for the knowledge base.
 *
 * Similarity search answers "what does this say about X" by returning the `topK`
 * nearest chunks. It cannot answer "what is this document about", because the
 * answer is a property of all 1,500 chunks and the retriever only ever sees five
 * of them. A summary is the precomputed answer to that class of question: paid
 * for once at ingest, injected whole whenever an overview question arrives.
 *
 * Summarization runs in the background (see `app/api/rag/documents/route.ts`),
 * so a document is searchable immediately and becomes summarizable a little
 * later. {@link summarizeDocument} owns the `Document.summaryStatus` lifecycle:
 *
 *     pending ──claim──> running ──┬──> ready
 *                                  └──> failed ──retry──> running
 *
 * Source text is reconstructed from `document_chunks`, not from the original
 * upload: `Document` has no `content` column, so the chunks *are* the document.
 */

import { generateText } from "ai";

import { resolveChatModel, resolveProjectChatConfig, type ChatProvider } from "@/lib/chat-model";
import { chunkText, reassembleChunks } from "@/lib/chunking";
import { RagError } from "@/lib/errors";
import type { SummaryStatus } from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

/**
 * Characters of source text handed to the model in one call, per provider.
 *
 * Deliberately conservative — a chat model's advertised context also has to hold
 * the system prompt and the completion, and overflowing it usually degrades
 * quality long before it errors.
 *
 * `ollama` is the outlier. Ollama defaults `num_ctx` to 4096 tokens regardless of
 * what the underlying model supports, and it *silently truncates the prompt from
 * the front* rather than failing — an over-long window yields a summary of only
 * its tail, with no error anywhere. A model rebuilt with `PARAMETER num_ctx`
 * raises that ceiling and serves the wider window over the same OpenAI-compatible
 * `/v1` surface (see lib/embeddings.ts), which per-request options cannot.
 *
 * The budget below assumes `phi4-16k` — `phi4:14b` at `num_ctx 16384`, the default
 * Ollama model (see constants/ai-models.ts). A 40k-char window measured 9,928
 * prompt tokens on it, comfortably inside 16384 once the system prompt and
 * completion are allowed for. Point the project at a stock 4096-token model and
 * this budget over-feeds it: every window is silently truncated to its tail, so
 * the model and this constant must change in lockstep.
 */
const CONTEXT_CHAR_BUDGET: Record<ChatProvider, number> = {
  google: 600_000,
  openrouter: 200_000,
  ollama: 40_000,
};

/**
 * Ceiling on model calls for one document.
 *
 * Map-reduce over a 2.5M-character document at Ollama's 40k budget would be ~64
 * sequential calls — hours of local inference for a summary nobody is waiting on.
 * Failing fast with an actionable message beats a job that appears to hang.
 */
export const SUMMARY_MAX_CALLS = 64;

/** Asks for a compact outline; the whole thing is injected on every overview query. */
const OUTLINE_SYSTEM = `You summarize a document for a retrieval system.

Reply with GitHub-flavored markdown containing exactly these three sections, in order:

## Abstract
Two to four sentences describing what the document is and what it covers.

## Topics
Between three and twenty bullets. One line each. Together they must span the whole
document, not just its opening. Name concrete subjects, not meta-description.

## Key entities
A single comma-separated line of proper nouns, identifiers, or domain terms a reader
might search for. Write "None" if the document has none.

Stay under 400 words total. Describe only what the text actually contains — never
infer, extrapolate, or add outside knowledge. No preamble, no closing remarks.`;

/** Map step: compress one window into dense notes that survive the reduce step. */
const SECTION_SYSTEM = `You are compressing one section of a longer document so it can be
summarized alongside the other sections.

Reply with dense bullet points capturing this section's subjects, claims, and named
entities. Preserve specifics: names, numbers, terminology. Omit filler. No preamble,
no headings, no closing remarks. Describe only what the text contains.`;

/** Mutable call counter threaded through the recursion. */
interface CallBudget {
  used: number;
}

/** Runs one model call, charging it against `budget`. */
async function callModel(args: {
  model: ReturnType<typeof resolveChatModel>;
  system: string;
  prompt: string;
  budget: CallBudget;
}): Promise<string> {
  const { model, system, prompt, budget } = args;

  if (budget.used >= SUMMARY_MAX_CALLS) {
    throw new RagError(
      `Summarization exceeded ${SUMMARY_MAX_CALLS} model calls. The document is too large for ` +
        `this project's chat model context. Select a larger-context model (for example a Google ` +
        `Gemini model) in the chat panel and retry.`,
      502
    );
  }
  budget.used++;

  const { text } = await generateText({ model, system, prompt });
  return text.trim();
}

/**
 * Summarizes `text` into a structured outline, recursing when it does not fit.
 *
 * When the text fits `charBudget` it is summarized in a single "stuff" call.
 * Otherwise it is split on natural boundaries, each window is compressed to
 * notes (the map step), and the concatenated notes are fed back through this
 * function (the reduce step) — which may itself need another round for a very
 * large document.
 *
 * Windows are summarized sequentially. A local Ollama serves one request at a
 * time anyway, and fanning out to a hosted provider would risk a rate limit for
 * work no user is blocked on.
 *
 * @throws RagError When a reduce round fails to shrink the text, which would
 *   otherwise recurse forever.
 */
async function summarizeText(args: {
  model: ReturnType<typeof resolveChatModel>;
  text: string;
  charBudget: number;
  budget: CallBudget;
}): Promise<string> {
  const { model, text, charBudget, budget } = args;

  if (text.length <= charBudget) {
    return callModel({ model, system: OUTLINE_SYSTEM, prompt: text, budget });
  }

  const windows = chunkText(text, { size: charBudget, overlap: 0 });

  const notes: string[] = [];
  for (const [index, window] of windows.entries()) {
    const heading = `Section ${index + 1} of ${windows.length}:\n\n`;
    notes.push(await callModel({ model, system: SECTION_SYSTEM, prompt: heading + window, budget }));
  }

  const condensed = notes.join("\n\n");

  if (condensed.length >= text.length) {
    throw new RagError(
      "Summarization made no progress: the section notes were no shorter than the source text.",
      502
    );
  }

  return summarizeText({ model, text: condensed, charBudget, budget });
}

/**
 * Generates the summary for one document without touching its status columns.
 *
 * Exported for direct testing; production callers want {@link summarizeDocument},
 * which also manages the lifecycle.
 *
 * Pass `modelOverride` to summarize with a caller-chosen model instead of the
 * project's saved chat model; the project's keys are still used.
 *
 * @throws RagError When the document has no chunks (it was never ingested, or
 *   ingestion failed part-way).
 */
export async function buildDocumentSummary(
  documentId: string,
  modelOverride?: { provider: ChatProvider; model: string }
): Promise<string> {
  const document = await prisma.document.findUnique({
    where: { id: documentId },
    select: {
      projectId: true,
      title: true,
      chunks: { orderBy: { chunkIndex: "asc" }, select: { content: true } },
    },
  });

  if (!document) throw new RagError("Document not found", 404);
  if (document.chunks.length === 0) throw new RagError("Document has no chunks to summarize");

  const config = await resolveProjectChatConfig(
    document.projectId,
    modelOverride ? { provider: modelOverride.provider, modelId: modelOverride.model } : undefined
  );
  const model = resolveChatModel(config);

  const body = reassembleChunks(document.chunks.map((chunk) => chunk.content));
  const text = `Title: ${document.title}\n\n${body}`;

  return summarizeText({
    model,
    text,
    charBudget: CONTEXT_CHAR_BUDGET[config.provider],
    budget: { used: 0 },
  });
}

/** Statuses a normal (non-forced) run is allowed to claim. */
const CLAIMABLE_STATUSES: SummaryStatus[] = ["pending", "failed"];

/**
 * Summarizes a document and records the outcome on the row.
 *
 * The `pending → running` transition is a conditional `updateMany`, which
 * Postgres executes atomically: two concurrent callers race for the same row and
 * exactly one sees `count === 1`. The loser exits without doing work, so a
 * double-fired `after()` callback cannot start two concurrent jobs for one
 * document. That is also why `running` is not in {@link CLAIMABLE_STATUSES}.
 *
 * The cost of that guard is a job stranded in `running` when the process dies
 * mid-summary: nothing will ever move it, because nothing can claim it. `force`
 * is the escape hatch, and the retry endpoint exposes it.
 *
 * Never throws. It runs detached from any request, where a rejection would
 * surface only as an unhandled promise rejection — the failure is recorded in
 * `summaryError` instead, and reaches the user through the documents API.
 *
 * @param force Claim the row whatever its status. Re-summarizes a `ready`
 *   document and rescues one stranded in `running`.
 * @param provider/model Override the chat model for this run (see
 *   {@link buildDocumentSummary}); both are required together or neither is used.
 */
export async function summarizeDocument(
  documentId: string,
  options: { force?: boolean; provider?: ChatProvider; model?: string } = {}
): Promise<void> {
  const claimed = await prisma.document.updateMany({
    where: {
      id: documentId,
      ...(options.force ? {} : { summaryStatus: { in: CLAIMABLE_STATUSES } }),
    },
    data: { summaryStatus: "running", summaryError: null },
  });

  // Lost the race, already `ready`, or the document is gone — nothing to do.
  if (claimed.count === 0) return;

  try {
    const summary = await buildDocumentSummary(
      documentId,
      options.provider && options.model
        ? { provider: options.provider, model: options.model }
        : undefined
    );

    await prisma.document.update({
      where: { id: documentId },
      data: {
        summary,
        summaryStatus: "ready",
        summaryError: null,
        summarizedAt: new Date(),
      },
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Unknown error";
    console.error(`Summarization failed for document ${documentId}:`, error);

    // `updateMany` so a document deleted mid-run does not throw P2025 here.
    await prisma.document.updateMany({
      where: { id: documentId },
      data: { summaryStatus: "failed", summaryError: reason.slice(0, 500) },
    });
  }
}
