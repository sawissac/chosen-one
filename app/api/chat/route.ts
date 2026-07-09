import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { generateText } from "ai";

import { DEFAULT_OLLAMA_BASE_URL, normalizeOllamaBaseUrl } from "@/lib/embeddings";
import { prisma } from "@/lib/prisma";
import { augmentSystemPrompt } from "@/lib/rag";
import { NextResponse } from "next/server";

/** A chat turn as sent by the client. `role` is unvalidated until filtered below. */
type ChatMessage = { role: string; content: string };

/** A chat turn safe to forward to the model. */
type ModelChatMessage = { role: "user" | "assistant"; content: string };

/**
 * Extracts the text used as the retrieval query: the most recent user turn.
 * Returns an empty string when there is none.
 */
function lastUserMessage(messages: ChatMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i]?.role === "user") return messages[i].content ?? "";
  }
  return "";
}

/**
 * POST /api/chat
 * Generates a chat response using the configured AI provider and returns the
 * full result as a JSON object — no streaming.
 *
 * The API key is resolved by following the chain:
 *   ProjectApiKeys → GlobalApiKeys (the selected key set for this project).
 * Falls back to null if nothing is configured.
 *
 * When `useRag` is enabled (the default) and the project's knowledge base holds
 * embedded chunks, the latest user message is embedded and the most similar
 * chunks are prepended to the system prompt. Retrieval degrades silently: if it
 * finds nothing — or fails outright — the chat proceeds exactly as it would have
 * without a knowledge base.
 *
 * Body: { messages, projectId, provider, model, context?, useRag?, ragTopK? }
 *   - provider: "google" | "openrouter" | "ollama"
 *   - context:  optional system-message text (the combined prompt graph output)
 *   - useRag:   defaults to true
 *   - ragTopK:  how many chunks to retrieve (defaults to lib/rag DEFAULT_TOP_K)
 *
 * Response: { text: string, sources: RetrievedChunk[] }
 */
export async function POST(req: Request) {
  try {
    const { messages, projectId, provider, model, context, useRag, ragTopK } = await req.json();

    if (!projectId || !provider || !model) {
      return NextResponse.json(
        { error: "Missing required fields (projectId, provider, model)" },
        { status: 400 }
      );
    }

    // Resolve keys: follow ProjectApiKeys → GlobalApiKeys FK.
    const projectKeyRecord = await prisma.projectApiKeys.findUnique({
      where: { projectId },
      include: { globalApiKeys: true },
    });
    const resolvedKeys = projectKeyRecord?.globalApiKeys ?? null;

    let resolvedModel;

    if (provider === "google") {
      const apiKey = resolvedKeys?.google;
      if (!apiKey) throw new Error("Google API key is not configured for this project.");
      const google = createGoogleGenerativeAI({ apiKey });
      resolvedModel = google(model);
    } else if (provider === "openrouter") {
      const apiKey = resolvedKeys?.openRouter;
      if (!apiKey) throw new Error("OpenRouter API key is not configured for this project.");
      const openRouter = createOpenAI({
        apiKey,
        baseURL: "https://openrouter.ai/api/v1",
      });
      // `.chat()` (not the provider shorthand) — the shorthand targets OpenAI's
      // Responses API, which OpenRouter only partially implements: it rejects
      // assistant turns, so every message after the first would 400.
      resolvedModel = openRouter.chat(model);
    } else if (provider === "ollama") {
      // Normalize base URL to use Ollama's OpenAI compatible /v1 endpoint
      const normalizedBaseURL = normalizeOllamaBaseUrl(
        resolvedKeys?.ollamaUrl ?? DEFAULT_OLLAMA_BASE_URL
      );
      const ollama = createOpenAI({
        apiKey: "ollama",
        baseURL: normalizedBaseURL,
      });
      // Ollama's OpenAI-compat layer serves /chat/completions only, never /responses.
      resolvedModel = ollama.chat(model);
    } else {
      return NextResponse.json({ error: "Unsupported provider" }, { status: 400 });
    }

    // Filter out any accidental system-role entries from the client — some
    // providers (e.g. Google Gemini) reject system messages inside `messages`.
    // The combined-prompt context is passed via the dedicated `system` param.
    const chatMessages = (messages as ChatMessage[]).filter(
      (m): m is ModelChatMessage => m.role === "user" || m.role === "assistant"
    );

    // Retrieval-augmented generation: fold knowledge-base chunks into the system prompt.
    const { system, sources } =
      useRag === false
        ? { system: context || undefined, sources: [] }
        : await augmentSystemPrompt({
            projectId,
            query: lastUserMessage(chatMessages),
            baseSystem: context,
            ...(typeof ragTopK === "number" ? { topK: ragTopK } : {}),
          });

    const result = await generateText({
      model: resolvedModel as any,
      system,
      messages: chatMessages,
    });

    return NextResponse.json({ text: result.text, sources });
  } catch (error: any) {
    console.error("Chat API error:", error);
    return NextResponse.json({ error: error.message || "An error occurred" }, { status: 500 });
  }
}
