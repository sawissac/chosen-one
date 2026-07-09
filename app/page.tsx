import { PromptEditor } from "@/features/PromptEditor";

/**
 * Home route `/` — thin shell mounting the Prompt Editor feature. All markup,
 * state and data-fetching live inside the feature (per the project's page-shell
 * rule).
 */
export default function Home() {
  return <PromptEditor />;
}
