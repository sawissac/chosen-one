/**
 * Resolution of a project's *chat* model (as opposed to its embedding model,
 * which `lib/embeddings.ts` owns).
 *
 * Everything funnels through {@link resolveChatModel}. The per-provider quirks
 * below (OpenRouter's Responses-API incompatibility, Ollama's `/v1` surface) are
 * therefore fixed once rather than in every call site.
 */

import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";

import { DEFAULT_OLLAMA_BASE_URL, normalizeOllamaBaseUrl } from "@/lib/embeddings";
import { HttpError } from "@/lib/errors";

/** Providers that can serve a chat completion. */
export const CHAT_PROVIDERS = ["google", "openrouter", "ollama"] as const;

export type ChatProvider = (typeof CHAT_PROVIDERS)[number];

/** Narrows an arbitrary value to a supported chat provider. */
export function isChatProvider(value: unknown): value is ChatProvider {
  return typeof value === "string" && (CHAT_PROVIDERS as readonly string[]).includes(value);
}

/** The subset of `GlobalApiKeys` that chat providers need. */
export interface ChatKeys {
  google?: string | null;
  openRouter?: string | null;
  ollamaUrl?: string | null;
}

/**
 * Instantiates a language model for `provider`.
 *
 * @throws HttpError 400 when the provider's API key is not configured.
 */
export function resolveChatModel(args: {
  provider: ChatProvider;
  modelId: string;
  keys: ChatKeys;
}): LanguageModel {
  const { provider, modelId, keys } = args;

  if (provider === "google") {
    if (!keys.google) throw new HttpError("Google API key is not configured for this project.");
    return createGoogleGenerativeAI({ apiKey: keys.google })(modelId);
  }

  if (provider === "openrouter") {
    if (!keys.openRouter) {
      throw new HttpError("OpenRouter API key is not configured for this project.");
    }
    const openRouter = createOpenAI({
      apiKey: keys.openRouter,
      baseURL: "https://openrouter.ai/api/v1",
    });
    // `.chat()` (not the provider shorthand) — the shorthand targets OpenAI's
    // Responses API, which OpenRouter only partially implements: it rejects
    // assistant turns, so every message after the first would 400.
    return openRouter.chat(modelId);
  }

  const ollama = createOpenAI({
    apiKey: "ollama",
    baseURL: normalizeOllamaBaseUrl(keys.ollamaUrl ?? DEFAULT_OLLAMA_BASE_URL),
  });
  // Ollama's OpenAI-compat layer serves /chat/completions only, never /responses.
  return ollama.chat(modelId);
}
