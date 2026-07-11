"use client";

/**
 * Access hook for a project's RAG knowledge base.
 *
 * Wraps the RTK Query document endpoints so components never touch RTK Query
 * (or the store) directly. Pass `null` as `projectId` to skip fetching.
 *
 * Ingestion is slow: it chunks the text, calls the project's embedding provider,
 * and writes vectors to pgvector. Surface `isIngesting` in the UI.
 *
 * Summarization is slower still and runs *after* ingestion has responded, in a
 * background job with no push channel. This hook therefore polls the list while
 * any document is `pending` or `running`, and exposes `summarizeDocument` so a
 * `failed` document can be retried by the user.
 */
import { skipToken } from "@reduxjs/toolkit/query/react";

import { IN_FLIGHT_SUMMARY_STATUSES, SUMMARY_POLL_INTERVAL_MS } from "@/constants/rag";
import {
  promptApi,
  useDeleteDocumentMutation,
  useGetDocumentsQuery,
  useIngestDocumentMutation,
  useRetrieveChunksMutation,
  useSummarizeDocumentMutation,
} from "@/stores/services/promptApi";
import type {
  ChatProviderId,
  DocumentDTO,
  IngestDocumentInput,
  RetrieveChunksInput,
  SummaryStatus,
} from "@/types/rag";

/** Stable empty reference so an unloaded query doesn't retrigger effects. */
const EMPTY_DOCUMENTS: DocumentDTO[] = [];

/** True while a background summary job for this document is still expected to land. */
const isSummaryInFlight = (status: SummaryStatus): boolean =>
  (IN_FLIGHT_SUMMARY_STATUSES as readonly SummaryStatus[]).includes(status);

export function useDocuments(projectId: string | null) {
  const queryArg = projectId ?? skipToken;

  // The polling interval depends on the data the query itself returns, which the
  // query hook cannot see until after it is called. `useQueryState` reads the
  // same cache entry without subscribing or fetching, so the interval is derived
  // in the same render — no effect, no cascading setState.
  const { data: cachedDocuments } = promptApi.endpoints.getDocuments.useQueryState(queryArg);
  const hasSummaryInFlight = (cachedDocuments ?? EMPTY_DOCUMENTS).some((document) =>
    isSummaryInFlight(document.summaryStatus)
  );

  const {
    data: documents = EMPTY_DOCUMENTS,
    isLoading,
    isFetching,
  } = useGetDocumentsQuery(queryArg, {
    // 0 disables polling entirely, so an idle knowledge panel makes no requests.
    pollingInterval: hasSummaryInFlight ? SUMMARY_POLL_INTERVAL_MS : 0,
    skipPollingIfUnfocused: true,
  });

  const [ingestMutation, ingestState] = useIngestDocumentMutation();
  const [deleteMutation, deleteState] = useDeleteDocumentMutation();
  const [summarizeMutation, summarizeState] = useSummarizeDocumentMutation();
  const [retrieveMutation, retrieveState] = useRetrieveChunksMutation();

  /** Total embedded chunks across the project — 0 means retrieval is a no-op. */
  const chunkCount = documents.reduce((total, document) => total + document.chunkCount, 0);

  const failedSummaryCount = documents.filter(
    (document) => document.summaryStatus === "failed"
  ).length;

  return {
    documents,
    chunkCount,
    /** True once anything is embedded; the project's embedding provider is then locked. */
    hasKnowledgeBase: chunkCount > 0,
    /** A summary job is queued or running somewhere in this project. */
    hasSummaryInFlight,
    /** Documents whose summary attempt failed and can be retried. */
    failedSummaryCount,
    isLoading,
    isFetching,

    /** Chunk, embed, and store a document. Rejects if no project is selected. */
    ingestDocument: (input: Omit<IngestDocumentInput, "projectId">) => {
      if (!projectId) return Promise.reject(new Error("No project selected"));
      return ingestMutation({ ...input, projectId }).unwrap();
    },
    /** Delete a document; its chunks cascade away. */
    deleteDocument: (id: string) => {
      if (!projectId) return Promise.reject(new Error("No project selected"));
      return deleteMutation({ id, projectId }).unwrap();
    },
    /**
     * (Re)generate a document's summary.
     *
     * Resolves as soon as the job is accepted, not when the summary exists — the
     * outcome shows up on the polled list. Pass `force` to re-summarize a `ready`
     * document or to restart one stranded in `running`; a `failed` retry does not
     * need it. Pass `provider` + `model` to summarize with a specific chat model
     * instead of the project's saved one.
     */
    summarizeDocument: (
      id: string,
      options: { force?: boolean; provider?: ChatProviderId; model?: string } = {}
    ) => {
      if (!projectId) return Promise.reject(new Error("No project selected"));
      return summarizeMutation({
        id,
        projectId,
        force: options.force,
        provider: options.provider,
        model: options.model,
      }).unwrap();
    },
    /** Run a one-off semantic search (used to preview retrieval quality). */
    retrieveChunks: (input: Omit<RetrieveChunksInput, "projectId">) => {
      if (!projectId) return Promise.reject(new Error("No project selected"));
      return retrieveMutation({ ...input, projectId }).unwrap();
    },

    isIngesting: ingestState.isLoading,
    isDeleting: deleteState.isLoading,
    /** A summarize request is in flight — not the summary job itself. */
    isRequestingSummary: summarizeState.isLoading,
    isRetrieving: retrieveState.isLoading,
  };
}
