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
  openrouter: [
    { label: "Claude Sonnet 4.5", value: "anthropic/claude-sonnet-4-5" },
    { label: "Claude Opus 4", value: "anthropic/claude-opus-4" },
    { label: "Claude Haiku 3.5", value: "anthropic/claude-3-5-haiku" },
    { label: "GPT-4o", value: "openai/gpt-4o" },
    { label: "GPT-4o Mini", value: "openai/gpt-4o-mini" },
    { label: "Llama 3.3 70B", value: "meta-llama/llama-3.3-70b-instruct" },
    { label: "DeepSeek R1", value: "deepseek/deepseek-r1" },
    { label: "Gemini 2.5 Flash", value: "google/gemini-2.5-flash" },
  ],
  ollama: [
    { label: "Llama 3.2 (3B)", value: "llama3.2" },
    { label: "Llama 3.1 (8B)", value: "llama3.1" },
    { label: "Mistral (7B)", value: "mistral" },
    { label: "Gemma 2 (9B)", value: "gemma2" },
    { label: "Qwen 2.5 (7B)", value: "qwen2.5" },
    { label: "DeepSeek R1 (8B)", value: "deepseek-r1" },
    { label: "Phi-4 (14B)", value: "phi4" },
  ],
} as const;

/** Default model to use when switching provider. */
export const DEFAULT_MODEL: Record<"google" | "openrouter" | "ollama", string> = {
  google: "gemini-2.5-flash",
  openrouter: "anthropic/claude-sonnet-4-5",
  ollama: "llama3.2",
} as const;
