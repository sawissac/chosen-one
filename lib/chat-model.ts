/**
 * Resolution of a project's *chat* model (as opposed to its embedding model,
 * which `lib/embeddings.ts` owns).
 *
 * Two callers need an instantiated chat model and must agree on how to build it:
 * `app/api/chat/route.ts`, which takes the provider and model from the request,
 * and `lib/rag-summary.ts`, which runs in the background with no request to read
 * and so falls back to the project's saved `selectedProvider` / `selectedModel`.
 *
 * Both funnel through {@link resolveChatModel}. The per-provider quirks below
 * (OpenRouter's Responses-API incompatibility, Ollama's `/v1` surface) are
 * therefore fixed once rather than in every call site.
 */

import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";

import { DEFAULT_OLLAMA_BASE_URL, normalizeOllamaBaseUrl } from "@/lib/embeddings";
import { HttpError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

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

/** A project's saved chat provider/model plus the credentials it needs. */
export interface ProjectChatConfig {
  provider: ChatProvider;
  modelId: string;
  keys: ChatKeys;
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

/**
 * Loads the chat provider/model a project last selected, resolving its API keys
 * through the same `ProjectApiKeys → GlobalApiKeys` chain the chat route uses.
 *
 * Used by background work, which has no request body to read the model from.
 *
 * Pass `override` to run against a caller-chosen provider/model instead of the
 * project's saved one, while still resolving the project's keys. The re-summarize
 * flow uses this so the user can pick a larger-context model for one run without
 * changing the project's chat model. An override also skips the "no model
 * selected" guard — the caller supplied the model.
 *
 * @throws HttpError 404 when the project does not exist; 400 when (without an
 *   override) it has never had a chat provider/model selected, or the saved
 *   provider is unrecognised.
 */
export async function resolveProjectChatConfig(
  projectId: string,
  override?: { provider: ChatProvider; modelId: string }
): Promise<ProjectChatConfig> {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      selectedProvider: true,
      selectedModel: true,
      apiKeys: { select: { globalApiKeys: true } },
    },
  });

  if (!project) throw new HttpError("Project not found", 404);

  const globalKeys = project.apiKeys?.globalApiKeys ?? null;
  const keys: ChatKeys = {
    google: globalKeys?.google,
    openRouter: globalKeys?.openRouter,
    ollamaUrl: globalKeys?.ollamaUrl,
  };

  if (override) {
    return { provider: override.provider, modelId: override.modelId, keys };
  }

  const { selectedProvider, selectedModel } = project;

  if (!selectedProvider || !selectedModel) {
    throw new HttpError(
      "This project has no chat model selected. Pick a provider and model in the chat panel first."
    );
  }
  if (!isChatProvider(selectedProvider)) {
    throw new HttpError(`Project has an unsupported chat provider: ${selectedProvider}`);
  }

  return { provider: selectedProvider, modelId: selectedModel, keys };
}
