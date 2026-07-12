/**
 * Shared domain types for the RAG knowledge base.
 *
 * These mirror the API envelopes returned by `/api/rag/*` (see `app/api/rag/*`).
 * Dates arrive as ISO strings. Embedding vectors are never sent to the client.
 */

/** How a document's text reached the app. */
export type DocumentSourceType = "paste" | "upload";

/** A knowledge-base document as returned by `GET /api/rag/documents`. */
export interface DocumentDTO {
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
export interface DocumentDetailDTO {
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

/** Payload for renaming a document (`PATCH /api/rag/documents/:id`). */
export interface RenameDocumentInput {
  id: string;
  /** Owning project — used to invalidate that project's document list. */
  projectId: string;
  title: string;
}

/** Payload for semantic search (`POST /api/rag/retrieve`). */
export interface RetrieveChunksInput {
  projectId: string;
  query: string;
  topK?: number;
}

/** A provider that can serve a chat completion (mirrors `CHAT_PROVIDERS`). */
export type ChatProviderId = "google" | "openrouter" | "ollama";
