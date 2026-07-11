/**
 * LLM-assisted retrieval steps: query condensation and candidate reranking.
 *
 * Both run on a local model, and both are *optional* quality passes layered on
 * top of hybrid search — each degrades to a no-op on any failure (model not
 * pulled, Ollama down, unparseable output), because a worse-ranked answer beats
 * a broken chat.
 *
 * - {@link condenseQuery} rewrites an anaphoric follow-up ("what about unit 2?")
 *   into a self-contained query before it is embedded. Embeddings cannot resolve
 *   pronouns; the conversation can.
 * - {@link rerankChunks} re-orders a wide candidate pool by actually *reading*
 *   the passages. Cosine similarity and term frequency both blur near-duplicates
 *   from the same section; a model that reads the text can tell which passage
 *   answers the question and which merely shares its vocabulary.
 */

import { generateText } from "ai";

import { resolveChatModel } from "@/lib/chat-model";
import type { RetrievedChunk } from "@/lib/rag";

/**
 * Local model used for retrieval-side LLM steps. Independent of the project's
 * *chat* model: these are fixed, latency-sensitive utility calls, not the
 * user-facing conversation.
 */
export const RAG_LLM_MODEL = "gemma4:12b-mlx";

/** Everything the local model needs; only the Ollama URL is relevant. */
export interface RagLlmKeys {
  ollamaUrl?: string | null;
}

/** A prior conversation turn, as the chat route already shapes them. */
export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

/** Ceiling on a condensed query — longer output means the model rambled. */
const CONDENSED_QUERY_MAX_CHARS = 300;
const CONDENSE_TIMEOUT_MS = 10_000;

/** Turns of history shown to the condenser. Older turns rarely bind pronouns. */
const CONDENSE_HISTORY_TURNS = 6;

/**
 * Whether `query` likely leans on the conversation for its meaning.
 *
 * Deliberately cheap and slightly over-eager: a false positive costs one small
 * local-model call that returns an equivalent query; a false negative embeds
 * "what about the second one?" verbatim and retrieves noise.
 */
export function needsCondensing(query: string, history: readonly ChatTurn[]): boolean {
  if (history.length < 2) return false;

  const trimmed = query.trim();
  if (trimmed.length < 40) return true;
  if (/^(what about|how about|and |but |also |same |why|what else)/i.test(trimmed)) return true;

  return (
    trimmed.length < 100 &&
    /\b(it|its|that|those|these|this|they|them|their|he|she|his|her|one|ones|again|too)\b/i.test(
      trimmed
    )
  );
}

/**
 * Rewrites `query` as a self-contained question using the conversation, for
 * retrieval only — the user's actual message is what the chat model answers.
 *
 * Returns `query` unchanged when condensation is not needed, produces something
 * degenerate, or fails.
 */
export async function condenseQuery(args: {
  query: string;
  history: readonly ChatTurn[];
  keys: RagLlmKeys;
}): Promise<string> {
  const { query, history, keys } = args;
  if (!needsCondensing(query, history)) return query;

  // The final user turn *is* the query; showing it twice only confuses the model.
  const priorTurns = history.filter(
    (turn, index) => !(index === history.length - 1 && turn.content === query)
  );
  const transcript = priorTurns
    .slice(-CONDENSE_HISTORY_TURNS)
    .map((turn) => `${turn.role}: ${turn.content.slice(0, 500)}`)
    .join("\n");

  try {
    const { text } = await generateText({
      model: resolveChatModel({ provider: "ollama", modelId: RAG_LLM_MODEL, keys }),
      temperature: 0,
      abortSignal: AbortSignal.timeout(CONDENSE_TIMEOUT_MS),
      prompt: [
        "Conversation:",
        transcript,
        "",
        `Final user message: ${query}`,
        "",
        "Rewrite the final user message as one self-contained question that keeps its",
        "meaning but needs no conversation to understand — resolve pronouns and",
        'references like "it", "that one", or "the second unit" using the conversation.',
        "Reply with the rewritten question only.",
      ].join("\n"),
    });

    const condensed = text.trim().replace(/^["']|["']$/g, "").replace(/\s+/g, " ");
    if (condensed.length === 0 || condensed.length > CONDENSED_QUERY_MAX_CHARS) return query;
    return condensed;
  } catch (error) {
    console.error("Query condensation failed, using the raw query:", error);
    return query;
  }
}

/**
 * Characters of each passage shown to the reranker. The bound is a latency
 * knob more than a quality one: prompt prefill dominates a local rerank call
 * (measured ~60–120 tokens/s on the 12–14B models here), so passage budget is
 * effectively the rerank's speed dial.
 */
const RERANK_PASSAGE_CHARS = 400;

/** Generous because rerank is an offline/opt-in pass, not a chat-path one. */
const RERANK_TIMEOUT_MS = 90_000;

/**
 * Re-orders `chunks` by relevance to `query`, returning the best `topK`.
 *
 * The model sees numbered passages and replies with numbers only — local models
 * are unreliable with structured JSON at temperature 0, but a comma-separated
 * list survives lenient parsing (any integers, in order, deduplicated).
 * Candidates the model does not mention keep their original relative order and
 * fill the tail, so a partial answer still uses the full ranking signal.
 *
 * On any failure the original order is returned, truncated to `topK`.
 */
export async function rerankChunks(args: {
  query: string;
  chunks: RetrievedChunk[];
  topK: number;
  keys: RagLlmKeys;
}): Promise<RetrievedChunk[]> {
  const { query, chunks, topK, keys } = args;
  // Reordering one candidate is meaningless, but a pool equal to topK still
  // benefits: rank *within* the injected set decides what the model reads first.
  if (chunks.length <= 1) return chunks.slice(0, topK);

  const passages = chunks
    .map((chunk, index) => {
      const heading = chunk.sectionPath ? ` (${chunk.sectionPath})` : "";
      return `[${index + 1}]${heading} ${chunk.content.slice(0, RERANK_PASSAGE_CHARS)}`;
    })
    .join("\n\n");

  try {
    const { text } = await generateText({
      model: resolveChatModel({ provider: "ollama", modelId: RAG_LLM_MODEL, keys }),
      temperature: 0,
      abortSignal: AbortSignal.timeout(RERANK_TIMEOUT_MS),
      prompt: [
        `Question: ${query}`,
        "",
        "Passages:",
        passages,
        "",
        `Which passages best answer the question? Reply with the ${topK} best passage`,
        "numbers only, comma-separated, most relevant first.",
      ].join("\n"),
    });

    const seen = new Set<number>();
    const ranked: RetrievedChunk[] = [];
    for (const match of text.matchAll(/\d+/g)) {
      const index = Number.parseInt(match[0], 10) - 1;
      if (index >= 0 && index < chunks.length && !seen.has(index)) {
        seen.add(index);
        ranked.push(chunks[index]);
      }
    }
    if (ranked.length === 0) return chunks.slice(0, topK);

    for (let index = 0; index < chunks.length && ranked.length < topK; index++) {
      if (!seen.has(index)) ranked.push(chunks[index]);
    }
    return ranked.slice(0, topK);
  } catch (error) {
    console.error("Rerank failed, keeping retrieval order:", error);
    return chunks.slice(0, topK);
  }
}
