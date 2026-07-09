import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { generateText } from "ai";

import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

/**
 * POST /api/chat
 * Generates a chat response using the configured AI provider and returns the
 * full result as a JSON object — no streaming.
 *
 * The API key is resolved by following the chain:
 *   ProjectApiKeys → GlobalApiKeys (the selected key set for this project).
 * Falls back to null if nothing is configured.
 *
 * Body: { messages, projectId, provider, model, context? }
 *   - provider: "google" | "openrouter" | "ollama"
 *   - context:  optional system-message text (the combined prompt graph output)
 *
 * Response: { text: string }
 */
export async function POST(req: Request) {
  try {
    const { messages, projectId, provider, model, context } = await req.json();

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
      resolvedModel = openRouter(model);
    } else if (provider === "ollama") {
      const baseURL = resolvedKeys?.ollamaUrl ?? "http://localhost:11434/api";
      // Normalize base URL to use Ollama's OpenAI compatible /v1 endpoint
      const normalizedBaseURL = baseURL.endsWith("/api")
        ? baseURL.replace(/\/api$/, "/v1")
        : baseURL.endsWith("/api/")
        ? baseURL.replace(/\/api\/$/, "/v1")
        : baseURL;
      const ollama = createOpenAI({
        apiKey: "ollama",
        baseURL: normalizedBaseURL,
      });
      resolvedModel = ollama(model);
    } else {
      return NextResponse.json({ error: "Unsupported provider" }, { status: 400 });
    }

    // Filter out any accidental system-role entries from the client — some
    // providers (e.g. Google Gemini) reject system messages inside `messages`.
    // The combined-prompt context is passed via the dedicated `system` param.
    const chatMessages = messages.filter(
      (m: { role: string }) => m.role === "user" || m.role === "assistant"
    );

    const result = await generateText({
      model: resolvedModel as any,
      system: context || undefined,
      messages: chatMessages,
    });

    return NextResponse.json({ text: result.text });
  } catch (error: any) {
    console.error("Chat API error:", error);
    return NextResponse.json(
      { error: error.message || "An error occurred" },
      { status: 500 }
    );
  }
}
