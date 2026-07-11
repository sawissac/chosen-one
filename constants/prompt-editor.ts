/**
 * Static catalogs and tunables for the Prompt Editor feature.
 *
 * No React/icon references live here (that would require a `.tsx`); icons are
 * resolved in the components. Class strings map roles to the shadcn token
 * palette so badges stay theme-correct in light and dark mode.
 */

import type { PromptRole, RightSection } from "@/types/prompt-editor";

/** Maximum rendered width of a prompt node on the canvas (build spec). */
export const NODE_MAX_WIDTH = 400;

/** Minimum width so short prompts still read as a card, not a chip. */
export const NODE_MIN_WIDTH = 220;

/** Horizontal step used when auto-placing a newly created node. */
export const NODE_SPAWN_STEP = 48;

/** Ordered role catalog used by selects, badges and node headers. */
export const PROMPT_ROLES: ReadonlyArray<{
  value: PromptRole;
  label: string;
  /** Tailwind classes for the role badge (token-based, theme-safe). */
  badgeClass: string;
}> = [
  {
    value: "system",
    label: "System",
    badgeClass:
      "bg-primary/10 text-primary border-primary/20 dark:bg-primary/15",
  },
  {
    value: "user",
    label: "User",
    badgeClass:
      "bg-chart-2/10 text-chart-2 border-chart-2/25 dark:bg-chart-2/15",
  },
  {
    value: "assistant",
    label: "Assistant",
    badgeClass:
      "bg-chart-4/10 text-chart-4 border-chart-4/25 dark:bg-chart-4/15",
  },
];

/** Lookup a role's display metadata; falls back to the first entry. */
export function getRoleMeta(role: PromptRole) {
  return PROMPT_ROLES.find((r) => r.value === role) ?? PROMPT_ROLES[0];
}

/** The sections of the right-hand mini sidebar, in rail order. */
export const RIGHT_SECTIONS: ReadonlyArray<{
  value: RightSection;
  label: string;
  hint: string;
}> = [
  { value: "tabs", label: "Prompts", hint: "Open prompt tabs" },
  { value: "editor", label: "Editor", hint: "Edit prompt content" },
  { value: "combined", label: "Combined", hint: "Merged prompt of linked nodes" },
  { value: "knowledge", label: "Knowledge", hint: "Knowledge base for retrieval" },
  { value: "chat", label: "Chat", hint: "Assistant conversation" },
];

/** Default number of knowledge-base chunks retrieved per chat turn. */
export const DEFAULT_RAG_TOP_K = 5;

/** Accepted file extensions when uploading a knowledge-base document. */
export const DOCUMENT_UPLOAD_ACCEPT = ".txt,.md,.markdown,text/plain,text/markdown";

/** Content template used when creating a brand-new prompt. */
export const NEW_PROMPT_TEMPLATE = "# New prompt\n\nDescribe the prompt here.";

/** Longest auto-derived prompt title (`derivePromptTitle`) before truncation. */
export const PROMPT_TITLE_MAX_LENGTH = 60;

/** Role pre-selected when saving an assistant chat reply as a prompt. */
export const SAVED_REPLY_DEFAULT_ROLE: PromptRole = "assistant";

/** localStorage key for the persisted light/dark preference. */
export const THEME_STORAGE_KEY = "chosen-theme";

/** localStorage key for the persisted resizable-panel layout (left/center/right widths). */
export const PANEL_LAYOUT_STORAGE_KEY = "chosen-panel-layout";

/** localStorage key for the persisted active right-panel section. */
export const RIGHT_SECTION_STORAGE_KEY = "chosen-right-section";

/** localStorage key for the persisted selected project (left panel). */
export const SELECTED_PROJECT_STORAGE_KEY = "chosen-selected-project";

/** Stable panel ids — used both for layout persistence and imperative resize. */
export const PANEL_IDS = {
  left: "pe-left",
  center: "pe-center",
  right: "pe-right",
} as const;
