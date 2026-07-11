/**
 * RTK Query service for projects, prompts, and profile.
 *
 * Wraps the internal `/api/*` routes, unwrapping the `{ data }` envelope from
 * `app/api/api.ts` via `transformResponse`. Tag-based invalidation keeps the
 * project list and per-project prompt lists fresh after mutations, so no
 * manual cache juggling is needed. Generated hooks are consumed by the domain
 * access hooks in `hooks/`.
 */
import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

import { API } from "@/constants/api";
import type {
  ConnectionDTO,
  CreateConnectionInput,
  CreateGlobalApiKeysInput,
  CreateProjectInput,
  CreatePromptInput,
  GlobalApiKeysDTO,
  ProfileDTO,
  ProjectApiKeysDTO,
  ProjectDTO,
  PromptDTO,
  UpdateGlobalApiKeysInput,
  UpdateProfileInput,
  UpdateProjectApiKeysInput,
  UpdateProjectInput,
  UpdatePromptInput,
} from "@/types/prompt-editor";
import type {
  DocumentDTO,
  DocumentDetailDTO,
  IngestDocumentInput,
  RetrieveChunksInput,
  RetrievedChunkDTO,
  SummarizeDocumentInput,
  SummarizeDocumentResult,
} from "@/types/rag";

/** Server envelope shape: handlers respond with `{ data }`. */
interface Envelope<T> {
  data: T;
}

const unwrap = <T>(response: Envelope<T>): T => response.data;

export const promptApi = createApi({
  reducerPath: "promptApi",
  baseQuery: fetchBaseQuery({ baseUrl: "" }),
  tagTypes: [
    "Project",
    "Prompt",
    "Connection",
    "GlobalApiKeys",
    "ProjectApiKeys",
    "Profile",
    "Document",
  ],
  endpoints: (build) => ({
    /* Projects --------------------------------------------------------- */
    getProjects: build.query<ProjectDTO[], void>({
      query: () => API.projects,
      transformResponse: unwrap<ProjectDTO[]>,
      providesTags: (result) =>
        result
          ? [
              ...result.map((p) => ({ type: "Project" as const, id: p.id })),
              { type: "Project" as const, id: "LIST" },
            ]
          : [{ type: "Project" as const, id: "LIST" }],
    }),
    createProject: build.mutation<ProjectDTO, CreateProjectInput>({
      query: (body) => ({ url: API.projects, method: "POST", body }),
      transformResponse: unwrap<ProjectDTO>,
      invalidatesTags: [{ type: "Project", id: "LIST" }],
    }),
    updateProject: build.mutation<ProjectDTO, UpdateProjectInput>({
      query: ({ id, ...patch }) => ({
        url: API.project(id),
        method: "PATCH",
        body: patch,
      }),
      transformResponse: unwrap<ProjectDTO>,
      invalidatesTags: (_r, _e, { id }) => [{ type: "Project", id }],
    }),
    deleteProject: build.mutation<{ id: string }, string>({
      query: (id) => ({ url: API.project(id), method: "DELETE" }),
      transformResponse: unwrap<{ id: string }>,
      invalidatesTags: [{ type: "Project", id: "LIST" }],
    }),

    /* Prompts ---------------------------------------------------------- */
    getPrompts: build.query<PromptDTO[], string>({
      query: (projectId) => API.promptsByProject(projectId),
      transformResponse: unwrap<PromptDTO[]>,
      providesTags: (result, _e, projectId) =>
        result
          ? [
              ...result.map((p) => ({ type: "Prompt" as const, id: p.id })),
              { type: "Prompt" as const, id: `LIST-${projectId}` },
            ]
          : [{ type: "Prompt" as const, id: `LIST-${projectId}` }],
    }),
    createPrompt: build.mutation<PromptDTO, CreatePromptInput>({
      query: (body) => ({ url: API.prompts, method: "POST", body }),
      transformResponse: unwrap<PromptDTO>,
      invalidatesTags: (_r, _e, { projectId }) => [
        { type: "Prompt", id: `LIST-${projectId}` },
      ],
    }),
    updatePrompt: build.mutation<PromptDTO, UpdatePromptInput>({
      query: ({ id, ...patch }) => ({
        url: API.prompt(id),
        method: "PATCH",
        body: patch,
      }),
      transformResponse: unwrap<PromptDTO>,
      // Update returns the prompt (with its projectId) — refresh that list.
      invalidatesTags: (result) =>
        result
          ? [
              { type: "Prompt", id: result.id },
              { type: "Prompt", id: `LIST-${result.projectId}` },
            ]
          : [],
    }),
    deletePrompt: build.mutation<{ id: string }, { id: string; projectId: string }>({
      query: ({ id }) => ({ url: API.prompt(id), method: "DELETE" }),
      transformResponse: unwrap<{ id: string }>,
      // Deleting a prompt cascades to its connections in the DB.
      invalidatesTags: (_r, _e, { projectId }) => [
        { type: "Prompt", id: `LIST-${projectId}` },
        { type: "Connection", id: `LIST-${projectId}` },
      ],
    }),

    /* Connections ------------------------------------------------------ */
    getConnections: build.query<ConnectionDTO[], string>({
      query: (projectId) => API.connectionsByProject(projectId),
      transformResponse: unwrap<ConnectionDTO[]>,
      providesTags: (result, _e, projectId) =>
        result
          ? [
              ...result.map((c) => ({ type: "Connection" as const, id: c.id })),
              { type: "Connection" as const, id: `LIST-${projectId}` },
            ]
          : [{ type: "Connection" as const, id: `LIST-${projectId}` }],
    }),
    createConnection: build.mutation<ConnectionDTO, CreateConnectionInput>({
      query: (body) => ({ url: API.connections, method: "POST", body }),
      transformResponse: unwrap<ConnectionDTO>,
      invalidatesTags: (_r, _e, { projectId }) => [
        { type: "Connection", id: `LIST-${projectId}` },
      ],
    }),
    deleteConnection: build.mutation<
      { id: string },
      { id: string; projectId: string }
    >({
      query: ({ id }) => ({ url: API.connection(id), method: "DELETE" }),
      transformResponse: unwrap<{ id: string }>,
      invalidatesTags: (_r, _e, { projectId }) => [
        { type: "Connection", id: `LIST-${projectId}` },
      ],
    }),

    /* API Keys --------------------------------------------------------- */
    /** Fetch all named global key sets. */
    getGlobalApiKeys: build.query<GlobalApiKeysDTO[], void>({
      query: () => API.globalKeys,
      transformResponse: unwrap<GlobalApiKeysDTO[]>,
      providesTags: (result) =>
        result
          ? [
              ...result.map((k) => ({ type: "GlobalApiKeys" as const, id: k.id })),
              { type: "GlobalApiKeys" as const, id: "LIST" },
            ]
          : [{ type: "GlobalApiKeys" as const, id: "LIST" }],
    }),
    /** Create a new named global key set. */
    createGlobalApiKeys: build.mutation<GlobalApiKeysDTO, CreateGlobalApiKeysInput>({
      query: (body) => ({ url: API.globalKeys, method: "POST", body }),
      transformResponse: unwrap<GlobalApiKeysDTO>,
      invalidatesTags: [{ type: "GlobalApiKeys", id: "LIST" }],
    }),
    /** Update an existing global key set. */
    updateGlobalApiKeys: build.mutation<GlobalApiKeysDTO, UpdateGlobalApiKeysInput>({
      query: ({ id, ...body }) => ({ url: API.globalKey(id), method: "PATCH", body }),
      transformResponse: unwrap<GlobalApiKeysDTO>,
      invalidatesTags: (_r, _e, { id }) => [
        { type: "GlobalApiKeys", id },
        { type: "GlobalApiKeys", id: "LIST" },
      ],
    }),
    /** Delete a global key set (projects referencing it will have FK cleared). */
    deleteGlobalApiKeys: build.mutation<{ id: string }, string>({
      query: (id) => ({ url: API.globalKey(id), method: "DELETE" }),
      transformResponse: unwrap<{ id: string }>,
      invalidatesTags: (_r, _e, id) => [
        { type: "GlobalApiKeys", id },
        { type: "GlobalApiKeys", id: "LIST" },
        // Also re-fetch all project keys since their resolved key may have changed.
        "ProjectApiKeys",
      ],
    }),
    /** Fetch the key selection for a project (includes the resolved GlobalApiKeys). */
    getProjectApiKeys: build.query<ProjectApiKeysDTO | null, string>({
      query: (projectId) => API.projectKeys(projectId),
      transformResponse: unwrap<ProjectApiKeysDTO | null>,
      providesTags: (_r, _e, projectId) => [{ type: "ProjectApiKeys", id: projectId }],
    }),
    /** Update the project's selected global key set. */
    updateProjectApiKeys: build.mutation<ProjectApiKeysDTO, UpdateProjectApiKeysInput>({
      query: ({ projectId, ...body }) => ({ url: API.projectKeys(projectId), method: "PATCH", body }),
      transformResponse: unwrap<ProjectApiKeysDTO>,
      invalidatesTags: (_r, _e, { projectId }) => [{ type: "ProjectApiKeys", id: projectId }],
    }),
    /** Fetch the list of available models, grouped by provider. */
    getAvailableModels: build.query<
      Record<"google" | "openrouter" | "ollama", { label: string; value: string }[]>,
      string | null
    >({
      query: (projectId) => (projectId ? `/api/models?projectId=${projectId}` : "/api/models"),
      transformResponse: unwrap<
        Record<"google" | "openrouter" | "ollama", { label: string; value: string }[]>
      >,
    }),

    /* Knowledge base (RAG) --------------------------------------------- */
    /** List a project's knowledge-base documents, each with its chunk count. */
    getDocuments: build.query<DocumentDTO[], string>({
      query: (projectId) => API.documentsByProject(projectId),
      transformResponse: unwrap<DocumentDTO[]>,
      providesTags: (result, _e, projectId) =>
        result
          ? [
              ...result.map((d) => ({ type: "Document" as const, id: d.id })),
              { type: "Document" as const, id: `LIST-${projectId}` },
            ]
          : [{ type: "Document" as const, id: `LIST-${projectId}` }],
    }),
    /** Fetch one document with its chunk text (no embeddings). */
    getDocument: build.query<DocumentDetailDTO, string>({
      query: (id) => API.document(id),
      transformResponse: unwrap<DocumentDetailDTO>,
      providesTags: (_r, _e, id) => [{ type: "Document", id }],
    }),
    /**
     * Ingest a document: chunk, embed, and store. Slow — it calls the embedding
     * provider before writing. Also invalidates the project, whose embedding
     * provider becomes locked once chunks exist.
     */
    ingestDocument: build.mutation<DocumentDTO, IngestDocumentInput>({
      query: (body) => ({ url: API.documents, method: "POST", body }),
      transformResponse: unwrap<DocumentDTO>,
      invalidatesTags: (_r, _e, { projectId }) => [
        { type: "Document", id: `LIST-${projectId}` },
        { type: "Project", id: projectId },
      ],
    }),
    /** Delete a document; its chunks and embeddings cascade away. */
    deleteDocument: build.mutation<{ id: string }, { id: string; projectId: string }>({
      query: ({ id }) => ({ url: API.document(id), method: "DELETE" }),
      transformResponse: unwrap<{ id: string }>,
      invalidatesTags: (_r, _e, { id, projectId }) => [
        { type: "Document", id },
        { type: "Document", id: `LIST-${projectId}` },
        { type: "Project", id: projectId },
      ],
    }),
    /**
     * (Re)generate a document's summary after a failed attempt — or force one for a
     * `ready` document, or a job stranded in `running`.
     *
     * Answers 202 immediately; the summary is written by a background job. The
     * invalidated list therefore re-fetches a `running` row, and `useDocuments`
     * polls it until the row settles on `ready` or `failed`.
     */
    summarizeDocument: build.mutation<SummarizeDocumentResult, SummarizeDocumentInput>({
      query: ({ id, force, provider, model }) => ({
        url: API.documentSummarize(id),
        method: "POST",
        // Only send the override when both halves are present — the route rejects
        // a half-specified pair.
        body: {
          force: force === true,
          ...(provider && model ? { provider, model } : {}),
        },
      }),
      transformResponse: unwrap<SummarizeDocumentResult>,
      invalidatesTags: (_r, _e, { id, projectId }) => [
        { type: "Document", id },
        { type: "Document", id: `LIST-${projectId}` },
      ],
    }),
    /** Semantic search over a project's knowledge base. Not cached — a query is a one-shot. */
    retrieveChunks: build.mutation<RetrievedChunkDTO[], RetrieveChunksInput>({
      query: (body) => ({ url: API.ragRetrieve, method: "POST", body }),
      transformResponse: unwrap<RetrievedChunkDTO[]>,
    }),

    /* Profile ---------------------------------------------------------- */
    /** Fetch the singleton Profile (creates it if absent). */
    getProfile: build.query<ProfileDTO, void>({
      query: () => API.profile,
      transformResponse: unwrap<ProfileDTO>,
      providesTags: [{ type: "Profile", id: "singleton" }],
    }),
    /** Update the profile (e.g. save a new avatarSeed). */
    updateProfile: build.mutation<ProfileDTO, UpdateProfileInput>({
      query: (body) => ({ url: API.profile, method: "PATCH", body }),
      transformResponse: unwrap<ProfileDTO>,
      invalidatesTags: [{ type: "Profile", id: "singleton" }],
    }),
  }),
});

export const {
  useGetProjectsQuery,
  useCreateProjectMutation,
  useUpdateProjectMutation,
  useDeleteProjectMutation,
  useGetPromptsQuery,
  useCreatePromptMutation,
  useUpdatePromptMutation,
  useDeletePromptMutation,
  useGetConnectionsQuery,
  useCreateConnectionMutation,
  useDeleteConnectionMutation,
  useGetGlobalApiKeysQuery,
  useCreateGlobalApiKeysMutation,
  useUpdateGlobalApiKeysMutation,
  useDeleteGlobalApiKeysMutation,
  useGetProjectApiKeysQuery,
  useUpdateProjectApiKeysMutation,
  useGetAvailableModelsQuery,
  useGetDocumentsQuery,
  useGetDocumentQuery,
  useIngestDocumentMutation,
  useDeleteDocumentMutation,
  useSummarizeDocumentMutation,
  useRetrieveChunksMutation,
  useGetProfileQuery,
  useUpdateProfileMutation,
} = promptApi;
