import { generateText } from "ai";

import { apiErrorFromException } from "@/app/api/api";
import { isChatProvider, resolveChatModel } from "@/lib/chat-model";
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
    const { messages, projectId, provider, model, context, useRag, ragTopK, ragRerank } =
      await req.json();

    if (!projectId || !provider || !model) {
      return NextResponse.json(
        { error: "Missing required fields (projectId, provider, model)" },
        { status: 400 }
      );
    }

    if (!isChatProvider(provider)) {
      return NextResponse.json({ error: "Unsupported provider" }, { status: 400 });
    }

    // Resolve keys: follow ProjectApiKeys → GlobalApiKeys FK.
    const projectKeyRecord = await prisma.projectApiKeys.findUnique({
      where: { projectId },
      include: { globalApiKeys: true },
    });
    const resolvedKeys = projectKeyRecord?.globalApiKeys ?? null;

    const resolvedModel = resolveChatModel({
      provider,
      modelId: model,
      keys: {
        google: resolvedKeys?.google,
        openRouter: resolvedKeys?.openRouter,
        ollamaUrl: resolvedKeys?.ollamaUrl,
      },
    });

    // Filter out any accidental system-role entries from the client — some
    // providers (e.g. Google Gemini) reject system messages inside `messages`.
    // The combined-prompt context is passed via the dedicated `system` param.
    const chatMessages = (messages as ChatMessage[]).filter(
      (m): m is ModelChatMessage => m.role === "user" || m.role === "assistant"
    );

    // Retrieval-augmented generation: fold knowledge-base chunks into the system prompt.
    // History lets retrieval condense follow-ups ("what about unit 2?") into
    // self-contained queries before embedding them.
    const { system, sources } =
      useRag === false
        ? { system: context || undefined, sources: [] }
        : await augmentSystemPrompt({
            projectId,
            query: lastUserMessage(chatMessages),
            baseSystem: context,
            history: chatMessages,
            ...(typeof ragTopK === "number" ? { topK: ragTopK } : {}),
            // Opt-in: local rerank costs tens of seconds on this hardware.
            ...(ragRerank === true ? { rerank: true } : {}),
          });

    const result = await generateText({
      model: resolvedModel,
      system,
      messages: chatMessages,
    });

    return NextResponse.json({ text: result.text, sources });
  } catch (error) {
    // `resolveChatModel` throws HttpError for a missing API key — a 400, not a 500.
    return apiErrorFromException(error);
  }
}
