/**
 * Available AI models grouped by provider.
 * Used to populate the model selector in the chat panel.
 */
export const AI_MODELS: Record<
  "google" | "openrouter" | "ollama",
  { label: string; value: string }[]
> = {
  google: [
    { label: "Gemini 2.5 Flash", value: "gemini-2.5-flash" },
    { label: "Gemini 2.5 Pro", value: "gemini-2.5-pro" },
    { label: "Gemini 2.0 Flash", value: "gemini-2.0-flash" },
    { label: "Gemini 1.5 Flash", value: "gemini-1.5-flash" },
    { label: "Gemini 1.5 Pro", value: "gemini-1.5-pro" },
  ],
  // OpenRouter spells Anthropic version numbers with dots (`claude-sonnet-4.5`),
  // not dashes. Validate new entries against https://openrouter.ai/api/v1/models.
  openrouter: [
    { label: "Claude Sonnet 4.5", value: "anthropic/claude-sonnet-4.5" },
    { label: "Claude Opus 4", value: "anthropic/claude-opus-4" },
    { label: "Claude Haiku 4.5", value: "anthropic/claude-haiku-4.5" },
    { label: "GPT-4o", value: "openai/gpt-4o" },
    { label: "GPT-4o Mini", value: "openai/gpt-4o-mini" },
    { label: "Llama 3.3 70B", value: "meta-llama/llama-3.3-70b-instruct" },
    { label: "DeepSeek R1", value: "deepseek/deepseek-r1" },
    { label: "Gemini 2.5 Flash", value: "google/gemini-2.5-flash" },
  ],
  // No static entries: `/api/models` replaces this with whatever `ollama list`
  // actually serves, so the real choice always comes from the running daemon.
  // Note that stock Ollama pins `num_ctx` to 4096 regardless of the model, which
  // silently truncates long summary prompts — see the context budget in
  // lib/rag-summary.ts before pointing summarization at a local model.
  ollama: [],
} as const;

/**
 * Default model to use when switching provider.
 *
 * Ollama has no static default — its models are discovered at runtime — so the
 * empty string signals "fall back to the first model the daemon reports".
 */
export const DEFAULT_MODEL: Record<"google" | "openrouter" | "ollama", string> = {
  google: "gemini-2.5-flash",
  openrouter: "anthropic/claude-sonnet-4.5",
  ollama: "",
} as const;

/**
 * Providers that can produce embeddings for the RAG knowledge base.
 * OpenRouter is absent on purpose: the app reaches it through an OpenAI
 * `baseURL` override, and OpenRouter does not serve an embeddings endpoint.
 */
export const EMBEDDING_PROVIDERS = ["ollama", "google"] as const;

export type EmbeddingProvider = (typeof EMBEDDING_PROVIDERS)[number];

/**
 * Embedding models selectable per project.
 *
 * Every entry MUST yield 768-dimension vectors — that is the fixed width of the
 * `document_chunks.embedding` pgvector column. Adding a model of another width
 * requires a migration. (`gemini-embedding-001` natively returns 3072 dims; we
 * request 768 via the `outputDimensionality` provider option in lib/embeddings.ts.)
 */
export const EMBEDDING_MODELS: Record<EmbeddingProvider, { label: string; value: string }[]> = {
  ollama: [{ label: "Nomic Embed Text (768d)", value: "nomic-embed-text" }],
  google: [{ label: "Gemini Embedding 001 (768d)", value: "gemini-embedding-001" }],
} as const;

/** Default embedding model to use when switching embedding provider. */
export const DEFAULT_EMBEDDING_MODEL: Record<EmbeddingProvider, string> = {
  ollama: "nomic-embed-text",
  google: "gemini-embedding-001",
} as const;
