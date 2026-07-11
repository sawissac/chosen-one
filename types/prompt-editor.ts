/**
 * Shared domain types for the Prompt Editor feature.
 *
 * These mirror the API envelopes returned by `/api/projects` and `/api/prompts`
 * (see `app/api/*`) plus the client-only graph/editor state that is not (yet)
 * persisted by Prisma (node positions, edges, open tabs, chat transcript).
 */

/** Prompt classification — mirrors the Prisma `PromptRole` enum. */
export type PromptRole = "assistant" | "system" | "user";

/** A project as returned by `GET /api/projects`. Dates arrive as ISO strings. */
export interface ProjectDTO {
  id: string;
  name: string;
  description: string | null;
  selectedProvider: string | null;
  selectedModel: string | null;
  /** Chat provider/model pinned for document summarization. Null until chosen. */
  summaryProvider: string | null;
  summaryModel: string | null;
  /** Embedding provider for this project's knowledge base ("ollama" | "google"). */
  embedProvider: string;
  /** Embedding model id. Must produce 768-dimension vectors. */
  embedModel: string;
  createdAt: string;
  updatedAt: string;
}

/** A prompt as returned by `GET /api/prompts`. Dates arrive as ISO strings. */
export interface PromptDTO {
  id: string;
  title: string;
  content: string;
  role: PromptRole;
  /** Persisted canvas node position. */
  posX: number;
  posY: number;
  projectId: string;
  createdAt: string;
  updatedAt: string;
}

/** A persisted connection (edge) as returned by `GET /api/connections`. */
export interface ConnectionDTO {
  id: string;
  projectId: string;
  sourceId: string;
  targetId: string;
  createdAt: string;
}

/** Payload for creating a connection (`POST /api/connections`). */
export interface CreateConnectionInput {
  projectId: string;
  sourceId: string;
  targetId: string;
}

/** Payload for creating a project (`POST /api/projects`). */
export interface CreateProjectInput {
  name: string;
  description?: string | null;
}

/** Payload for updating a project (`PATCH /api/projects/:id`). */
export interface UpdateProjectInput {
  id: string;
  name?: string;
  description?: string | null;
  selectedProvider?: string | null;
  selectedModel?: string | null;
  summaryProvider?: string | null;
  summaryModel?: string | null;
  embedProvider?: string;
  embedModel?: string;
}

/** A named, reusable set of API keys as returned by `GET /api/keys/global`. */
export interface GlobalApiKeysDTO {
  id: string;
  /** Human-readable label set by the user, e.g. "Personal Google". */
  name: string;
  google: string | null;
  openRouter: string | null;
  ollamaUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Payload for creating a global key set (`POST /api/keys/global`). */
export interface CreateGlobalApiKeysInput {
  name: string;
  google?: string | null;
  openRouter?: string | null;
  ollamaUrl?: string | null;
}

/** Payload for updating a global key set (`PATCH /api/keys/global/:id`). */
export interface UpdateGlobalApiKeysInput {
  id: string;
  name?: string;
  google?: string | null;
  openRouter?: string | null;
  ollamaUrl?: string | null;
}

/** Per-project key pointer as returned by `GET /api/projects/:id/keys`. */
export interface ProjectApiKeysDTO {
  id: string;
  projectId: string;
  /** The selected global key set (null = none selected). */
  globalApiKeysId: string | null;
  globalApiKeys: GlobalApiKeysDTO | null;
  createdAt: string;
  updatedAt: string;
}

/** Payload for updating a project's key selection (`PATCH /api/projects/:id/keys`). */
export interface UpdateProjectApiKeysInput {
  projectId: string;
  /** Pass null to clear the selection. */
  globalApiKeysId: string | null;
}

/** Payload for creating a prompt (`POST /api/prompts`). */
export interface CreatePromptInput {
  title: string;
  content: string;
  projectId: string;
  role?: PromptRole;
  posX?: number;
  posY?: number;
}

/** Payload for updating a prompt (`PATCH /api/prompts/:id`). */
export interface UpdatePromptInput {
  id: string;
  title?: string;
  content?: string;
  role?: PromptRole;
  posX?: number;
  posY?: number;
}

/** Data carried by a React Flow prompt node (kept in sync with the prompt cache). */
export interface PromptNodeData extends Record<string, unknown> {
  promptId: string;
  title: string;
  content: string;
  role: PromptRole;
  /** Whether this node is part of a combined (connected) chain. */
  combined: boolean;
}

/** Persisted-ish graph geometry for a prompt node (client state for now). */
export interface FlowNodeState {
  id: string;
  promptId: string;
  position: { x: number; y: number };
}

/** A directed connection between two prompt nodes on the canvas. */
export interface FlowEdgeState {
  id: string;
  source: string;
  target: string;
}

/** Which panel of the right-hand mini sidebar is active. */
export type RightSection = "tabs" | "editor" | "combined" | "chat" | "knowledge";

/** Role of a chat message in the right-panel assistant conversation. */
export type ChatAuthor = "user" | "assistant";

/** A single message in the right-panel chat transcript (client-only demo state). */
export interface ChatMessage {
  id: string;
  author: ChatAuthor;
  content: string;
  createdAt: string;
}

/** Async lifecycle status for a slice of remote data. */
export type RequestStatus = "idle" | "loading" | "succeeded" | "failed";

/** The singleton profile row as returned by `GET /api/profile`. */
export interface ProfileDTO {
  id: string;
  /** react-nice-avatar seed string — pass to genConfig(seed) to recreate the user avatar. */
  avatarSeed: string | null;
  /** react-nice-avatar seed string for the AI/bot avatar shown in chat bubbles. */
  aiAvatarSeed: string | null;
}

/** Payload for updating the profile (`PATCH /api/profile`). */
export interface UpdateProfileInput {
  avatarSeed?: string | null;
  aiAvatarSeed?: string | null;
}
