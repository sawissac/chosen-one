/**
 * Internal Next.js API route paths. Never hardcode these strings in
 * components or hooks — import from here so the surface stays in one place.
 */
export const API = {
  projects: "/api/projects",
  project: (id: string) => `/api/projects/${id}`,
  prompts: "/api/prompts",
  promptsByProject: (projectId: string) =>
    `/api/prompts?projectId=${encodeURIComponent(projectId)}`,
  prompt: (id: string) => `/api/prompts/${id}`,

  connections: "/api/connections",
  connectionsByProject: (projectId: string) =>
    `/api/connections?projectId=${encodeURIComponent(projectId)}`,
  connection: (id: string) => `/api/connections/${id}`,

  globalKeys: "/api/keys/global",
  globalKey: (id: string) => `/api/keys/global/${id}`,
  projectKeys: (projectId: string) => `/api/projects/${projectId}/keys`,

  profile: "/api/profile",

  /** Live service health (Postgres + Ollama). */
  health: "/api/health",

  /** RAG knowledge base. */
  documents: "/api/rag/documents",
  documentsByProject: (projectId: string) =>
    `/api/rag/documents?projectId=${encodeURIComponent(projectId)}`,
  document: (id: string) => `/api/rag/documents/${id}`,
  ragRetrieve: "/api/rag/retrieve",
} as const;

