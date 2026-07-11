/**
 * Shared domain types for the RAG knowledge base.
 *
 * These mirror the API envelopes returned by `/api/rag/*` (see `app/api/rag/*`).
 * Dates arrive as ISO strings. Embedding vectors are never sent to the client.
 */

/** How a document's text reached the app. */
export type DocumentSourceType = "paste" | "upload";

/**
 * Lifecycle of a document's generated summary. Summarization is scheduled to run
 * after ingestion has responded, so a freshly uploaded document reports `pending`
 * while already being searchable.
 */
export type SummaryStatus = "pending" | "running" | "ready" | "failed";

/** Summary state, present on every document envelope. */
export interface DocumentSummaryFields {
  /** Markdown outline covering the whole document. Null until `summaryStatus` is `ready`. */
  summary: string | null;
  summaryStatus: SummaryStatus;
  /** Why the last attempt failed. Null unless `summaryStatus` is `failed`. */
  summaryError: string | null;
  /** ISO timestamp of the last successful summary. Null until there is one. */
  summarizedAt: string | null;
}

/** A knowledge-base document as returned by `GET /api/rag/documents`. */
export interface DocumentDTO extends DocumentSummaryFields {
  id: string;
  title: string;
  sourceType: DocumentSourceType;
  projectId: string;
  createdAt: string;
  updatedAt: string;
  /** Number of embedded chunks this document was split into. */
  chunkCount: number;
}

/** One stored slice of a document. The embedding vector is intentionally omitted. */
export interface DocumentChunkDTO {
  id: string;
  chunkIndex: number;
  content: string;
}

/** A document with its chunks, as returned by `GET /api/rag/documents/:id`. */
export interface DocumentDetailDTO extends DocumentSummaryFields {
  id: string;
  title: string;
  sourceType: DocumentSourceType;
  projectId: string;
  createdAt: string;
  updatedAt: string;
  chunks: DocumentChunkDTO[];
}

/** A chunk returned by similarity search, with its source document and score. */
export interface RetrievedChunkDTO {
  id: string;
  content: string;
  chunkIndex: number;
  documentId: string;
  documentTitle: string;
  /** Cosine similarity in [-1, 1]; higher is more similar. */
  similarity: number;
}

/** Payload for ingesting a document (`POST /api/rag/documents`). */
export interface IngestDocumentInput {
  projectId: string;
  title: string;
  content: string;
  sourceType?: DocumentSourceType;
}

/** Payload for semantic search (`POST /api/rag/retrieve`). */
export interface RetrieveChunksInput {
  projectId: string;
  query: string;
  topK?: number;
}

/** A provider that can serve a chat completion (mirrors `CHAT_PROVIDERS`). */
export type ChatProviderId = "google" | "openrouter" | "ollama";

/** Payload for (re)generating a summary (`POST /api/rag/documents/:id/summarize`). */
export interface SummarizeDocumentInput {
  id: string;
  /** Used only to invalidate the cached list — the route derives it from the document. */
  projectId: string;
  /**
   * Claim the document whatever its status. Needed to re-summarize a `ready`
   * document or rescue one stranded in `running` after a server restart. A
   * `failed` retry does not need it.
   */
  force?: boolean;
  /**
   * Chat model to summarize with, overriding the project's saved one for this run
   * — e.g. a larger-context model that can actually fit the document. Both must be
   * sent together; omit both to use the project's chat model.
   */
  provider?: ChatProviderId;
  model?: string;
}

/**
 * Acknowledgement from the summarize endpoint. The work itself runs in the
 * background, so `summaryStatus` is always `running` here — the real outcome
 * arrives on a later read of the documents list.
 */
export interface SummarizeDocumentResult {
  id: string;
  summaryStatus: SummaryStatus;
}
