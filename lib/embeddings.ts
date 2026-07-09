/**
 * Embedding provider resolution for the RAG knowledge base.
 *
 * Wraps the Vercel AI SDK's `embed` / `embedMany` so the rest of the app can ask
 * for vectors without knowing which provider is configured.
 *
 * Two providers are supported, both normalized to **768 dimensions** so a single
 * fixed-width `vector(768)` pgvector column serves either one:
 *
 * | Provider | Model                  | How we get 768 dims                    |
 * | -------- | ---------------------- | -------------------------------------- |
 * | ollama   | `nomic-embed-text`     | native                                 |
 * | google   | `gemini-embedding-001` | `outputDimensionality: 768` (natively 3072) |
 *
 * A project pins one provider (see `Project.embedProvider`). Vectors from two
 * different providers are NOT comparable — cosine similarity across distinct
 * embedding spaces is meaningless — so never mix them within a project.
 */

import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { embed, embedMany, type EmbeddingModel } from "ai";

import { EMBEDDING_PROVIDERS, type EmbeddingProvider } from "@/constants/ai-models";

export type { EmbeddingProvider };

/** `ai` declares this type but does not export it; derive it from `embed`'s parameters. */
type ProviderOptions = NonNullable<Parameters<typeof embed>[0]["providerOptions"]>;

/** Width of the `document_chunks.embedding` column. Changing this needs a migration. */
export const EMBEDDING_DIMENSIONS = 768;

/**
 * How many texts to send per embedding request, per provider.
 *
 * The AI SDK would otherwise batch up to the provider's `maxEmbeddingsPerCall`
 * (2048 for the OpenAI-compatible provider). Ollama cannot cope with that — its
 * tokenizer subprocess dies and the request fails with
 * `Post ".../tokenize": EOF`. Batches are sent sequentially, which also keeps a
 * local Ollama from being swamped.
 */
export const EMBEDDING_BATCH_SIZE: Record<EmbeddingProvider, number> = {
  ollama: 16,
  google: 100,
};

/** Splits `items` into consecutive groups of at most `size`. */
function batched<T>(items: T[], size: number): T[][] {
  const batches: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    batches.push(items.slice(index, index + size));
  }
  return batches;
}

/** Fallback when a project has no `ollamaUrl` configured. Mirrors app/api/chat/route.ts. */
export const DEFAULT_OLLAMA_BASE_URL = "http://localhost:11434/api";

/** The subset of `GlobalApiKeys` that embedding providers need. */
export interface EmbeddingKeys {
  google?: string | null;
  ollamaUrl?: string | null;
}

/**
 * Whether the text being embedded is a stored passage or a search query.
 *
 * Google's embedding models are asymmetric: telling them which side of the
 * retrieval pair a text belongs to measurably improves ranking quality.
 */
export type EmbeddingTask = "document" | "query";

/** Narrows an arbitrary value to a supported embedding provider. */
export function isEmbeddingProvider(value: unknown): value is EmbeddingProvider {
  return typeof value === "string" && (EMBEDDING_PROVIDERS as readonly string[]).includes(value);
}

/**
 * Strips a trailing `/api` or `/v1` surface suffix (and any trailing slashes)
 * to leave the bare Ollama host, so callers can re-attach whichever surface
 * they need. Users may configure the URL as any of the three forms.
 */
function ollamaHostRoot(baseURL: string): string {
  return baseURL.replace(/\/+$/, "").replace(/\/(api|v1)$/, "");
}

/**
 * Rewrites an Ollama base URL to its OpenAI-compatible `/v1` endpoint, which is
 * what `@ai-sdk/openai` talks to (chat completions, embeddings).
 *
 * @example normalizeOllamaBaseUrl("http://localhost:11434/api") // "http://localhost:11434/v1"
 * @example normalizeOllamaBaseUrl("http://localhost:11434")     // "http://localhost:11434/v1"
 */
export function normalizeOllamaBaseUrl(baseURL: string): string {
  return `${ollamaHostRoot(baseURL)}/v1`;
}

/**
 * Rewrites an Ollama base URL to its *native* `/api` endpoint. Only the native
 * surface serves model discovery (`/api/tags`) — the `/v1` compat surface does
 * not, so building that path from a stored `/v1` URL 404s.
 *
 * @example ollamaNativeApiUrl("http://localhost:11434/v1") // "http://localhost:11434/api"
 */
export function ollamaNativeApiUrl(baseURL: string): string {
  return `${ollamaHostRoot(baseURL)}/api`;
}

/**
 * Builds the AI SDK embedding model for a provider.
 *
 * @throws Error When the provider is unsupported or its credential is missing.
 */
export function resolveEmbeddingModel(
  provider: EmbeddingProvider,
  modelId: string,
  keys: EmbeddingKeys
): EmbeddingModel {
  if (provider === "google") {
    const apiKey = keys.google;
    if (!apiKey) throw new Error("Google API key is not configured for this project.");
    return createGoogleGenerativeAI({ apiKey }).textEmbedding(modelId);
  }

  if (provider === "ollama") {
    const baseURL = normalizeOllamaBaseUrl(keys.ollamaUrl ?? DEFAULT_OLLAMA_BASE_URL);
    // Ollama serves an OpenAI-compatible /v1/embeddings endpoint; the api key is ignored.
    return createOpenAI({ apiKey: "ollama", baseURL }).textEmbedding(modelId);
  }

  throw new Error(`Unsupported embedding provider: ${provider}`);
}

/**
 * Provider-specific request options.
 *
 * Google needs both the dimension override (its default is 3072) and the task
 * type. Ollama's `nomic-embed-text` is natively 768 and takes no options.
 */
function buildProviderOptions(
  provider: EmbeddingProvider,
  task: EmbeddingTask
): ProviderOptions | undefined {
  if (provider !== "google") return undefined;

  return {
    google: {
      outputDimensionality: EMBEDDING_DIMENSIONS,
      taskType: task === "query" ? "RETRIEVAL_QUERY" : "RETRIEVAL_DOCUMENT",
    },
  };
}

/**
 * Fails loudly when a provider returns a vector of unexpected width — Postgres
 * would reject the insert anyway, but with a far less actionable message.
 */
function assertDimensions(vector: number[], modelId: string): number[] {
  if (vector.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(
      `Embedding model "${modelId}" returned ${vector.length} dimensions, expected ${EMBEDDING_DIMENSIONS}.`
    );
  }
  return vector;
}

/** Common arguments for the embed helpers below. */
export interface EmbedArgs {
  provider: EmbeddingProvider;
  modelId: string;
  keys: EmbeddingKeys;
}

/**
 * Embeds many passages for storage. Order of the returned vectors matches `values`.
 *
 * Requests are split into {@link EMBEDDING_BATCH_SIZE} batches and issued
 * sequentially — a single oversized request kills a local Ollama.
 *
 * @param onProgress Optional callback invoked after each batch, for logging.
 * @throws Error When credentials are missing or a vector has the wrong width.
 */
export async function embedDocuments(
  args: EmbedArgs & { values: string[]; onProgress?: (done: number, total: number) => void }
): Promise<number[][]> {
  const { provider, modelId, keys, values, onProgress } = args;
  if (values.length === 0) return [];

  const model = resolveEmbeddingModel(provider, modelId, keys);
  const providerOptions = buildProviderOptions(provider, "document");
  const results: number[][] = [];

  for (const batch of batched(values, EMBEDDING_BATCH_SIZE[provider])) {
    const { embeddings } = await embedMany({ model, values: batch, providerOptions });
    for (const embedding of embeddings) results.push(assertDimensions(embedding, modelId));
    onProgress?.(results.length, values.length);
  }

  return results;
}

/**
 * Embeds a single search query.
 *
 * @throws Error When credentials are missing or the vector has the wrong width.
 */
export async function embedQuery(args: EmbedArgs & { value: string }): Promise<number[]> {
  const { provider, modelId, keys, value } = args;

  const { embedding } = await embed({
    model: resolveEmbeddingModel(provider, modelId, keys),
    value,
    providerOptions: buildProviderOptions(provider, "query"),
  });

  return assertDimensions(embedding, modelId);
}
