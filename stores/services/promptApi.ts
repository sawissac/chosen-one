/**
 * RTK Query service for projects and prompts.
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
  CreateProjectInput,
  CreatePromptInput,
  ProjectDTO,
  PromptDTO,
  UpdateProjectInput,
  UpdatePromptInput,
} from "@/types/prompt-editor";

/** Server envelope shape: handlers respond with `{ data }`. */
interface Envelope<T> {
  data: T;
}

const unwrap = <T>(response: Envelope<T>): T => response.data;

export const promptApi = createApi({
  reducerPath: "promptApi",
  baseQuery: fetchBaseQuery({ baseUrl: "" }),
  tagTypes: ["Project", "Prompt", "Connection"],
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
} = promptApi;
