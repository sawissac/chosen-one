"use client";

/**
 * Access hook for a project's RAG knowledge base.
 *
 * Wraps the RTK Query document endpoints so components never touch RTK Query
 * (or the store) directly. Pass `null` as `projectId` to skip fetching.
 *
 * Ingestion is slow: it chunks the text, calls the project's embedding provider,
 * and writes vectors to pgvector. Surface `isIngesting` in the UI.
 */
import { skipToken } from "@reduxjs/toolkit/query/react";

import {
  useDeleteDocumentMutation,
  useGetDocumentsQuery,
  useIngestDocumentMutation,
  useRenameDocumentMutation,
  useRetrieveChunksMutation,
} from "@/stores/services/promptApi";
import type { DocumentDTO, IngestDocumentInput, RetrieveChunksInput } from "@/types/rag";

/** Stable empty reference so an unloaded query doesn't retrigger effects. */
const EMPTY_DOCUMENTS: DocumentDTO[] = [];

export function useDocuments(projectId: string | null) {
  const {
    data: documents = EMPTY_DOCUMENTS,
    isLoading,
    isFetching,
  } = useGetDocumentsQuery(projectId ?? skipToken);

  const [ingestMutation, ingestState] = useIngestDocumentMutation();
  const [renameMutation, renameState] = useRenameDocumentMutation();
  const [deleteMutation, deleteState] = useDeleteDocumentMutation();
  const [retrieveMutation, retrieveState] = useRetrieveChunksMutation();

  /** Total embedded chunks across the project — 0 means retrieval is a no-op. */
  const chunkCount = documents.reduce((total, document) => total + document.chunkCount, 0);

  return {
    documents,
    chunkCount,
    /** True once anything is embedded; the project's embedding provider is then locked. */
    hasKnowledgeBase: chunkCount > 0,
    isLoading,
    isFetching,

    /** Chunk, embed, and store a document. Rejects if no project is selected. */
    ingestDocument: (input: Omit<IngestDocumentInput, "projectId">) => {
      if (!projectId) return Promise.reject(new Error("No project selected"));
      return ingestMutation({ ...input, projectId }).unwrap();
    },
    /** Rename a document; its chunks and embeddings are untouched. */
    renameDocument: (id: string, title: string) => {
      if (!projectId) return Promise.reject(new Error("No project selected"));
      return renameMutation({ id, projectId, title }).unwrap();
    },
    /** Delete a document; its chunks cascade away. */
    deleteDocument: (id: string) => {
      if (!projectId) return Promise.reject(new Error("No project selected"));
      return deleteMutation({ id, projectId }).unwrap();
    },
    /** Run a one-off semantic search (used to preview retrieval quality). */
    retrieveChunks: (input: Omit<RetrieveChunksInput, "projectId">) => {
      if (!projectId) return Promise.reject(new Error("No project selected"));
      return retrieveMutation({ ...input, projectId }).unwrap();
    },

    isIngesting: ingestState.isLoading,
    isRenaming: renameState.isLoading,
    isDeleting: deleteState.isLoading,
    isRetrieving: retrieveState.isLoading,
  };
}
