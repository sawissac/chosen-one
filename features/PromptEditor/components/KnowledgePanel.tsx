"use client";

/**
 * KnowledgePanel — manages the project's RAG knowledge base.
 *
 * Lists the embedded documents, adds new ones, and deletes them. Also exposes a
 * "test retrieval" box that runs the same similarity search the chat performs,
 * so retrieval quality can be inspected without sending a chat turn.
 *
 * Each row surfaces its document's summary lifecycle. Summarization happens in a
 * background job after ingestion responds, so a document is searchable while its
 * summary is still queued — and can end up `failed` (a missing API key, a chat
 * model whose context is too small) long after the upload dialog has closed.
 * Nothing else in the app would ever tell the user, hence the badge, the reason,
 * and the retry button here.
 *
 * Chunks and their vectors cascade away with their parent document.
 */
import {
  AlertTriangle,
  BookText,
  Clock3,
  FileText,
  Loader2,
  Plus,
  RotateCw,
  Search,
  Settings2,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useDocuments } from "@/hooks/useDocuments";
import { useProjects } from "@/hooks/useProjects";
import { getApiErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";
import type {
  ChatProviderId,
  DocumentDTO,
  RetrievedChunkDTO,
  SummaryStatus,
} from "@/types/rag";

import { AddDocumentDialog } from "./AddDocumentDialog";
import { EmbeddingSettingsDialog } from "./EmbeddingSettingsDialog";
import { SectionHeader } from "./PromptTabsSection";

/**
 * Row actions are 28px on a mouse and 44px under a coarse pointer, where there is
 * no cursor to aim with (see prompts/interaction-animation-requirements.md §3).
 */
const ROW_ACTION_CLASS = "size-7 shrink-0 [@media(pointer:coarse)]:size-11";

/**
 * A `failed` document is claimable as-is; `ready` and `running` are not, so
 * re-summarizing one (or rescuing a job stranded by a server restart) has to say
 * so explicitly. See `summarizeDocument` in lib/rag-summary.ts.
 */
const needsForce = (status: SummaryStatus): boolean => status === "ready" || status === "running";

const isChatProviderId = (value: string | null | undefined): value is ChatProviderId =>
  value === "google" || value === "openrouter" || value === "ollama";

export function KnowledgePanel({ projectId }: { projectId: string | null }) {
  const { selectedProject } = useProjects();
  const {
    documents,
    chunkCount,
    isLoading,
    deleteDocument,
    summarizeDocument,
    retrieveChunks,
    isRetrieving,
  } = useDocuments(projectId);

  const [addOpen, setAddOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<RetrievedChunkDTO[] | null>(null);
  /**
   * The row awaiting its 202. Held locally because the summarize mutation's
   * `isLoading` is shared by every row — without this, one retry would spin all
   * of them. It clears once the refetched row reports `running` on its own.
   */
  const [summarizingId, setSummarizingId] = useState<string | null>(null);

  /**
   * The summary model the user pinned in knowledge settings. Summarization needs
   * both halves; until they are set the row's summarize action routes the user to
   * settings instead of firing a run that would just use an unintended model.
   */
  const summaryProvider = selectedProject?.summaryProvider;
  const summaryModel = selectedProject?.summaryModel;
  const hasSummaryModel = isChatProviderId(summaryProvider) && Boolean(summaryModel);

  const handleDelete = async (document: DocumentDTO) => {
    try {
      await deleteDocument(document.id);
      setResults(null);
      toast.success(`"${document.title}" deleted`);
    } catch (error) {
      toast.error(getApiErrorMessage(error) ?? "Failed to delete document");
    }
  };

  /**
   * Re-runs the background summary job for one document with the summary model
   * pinned in knowledge settings. If none is set, opens settings instead — the
   * user must choose a model before summarizing.
   */
  const handleSummarize = async (document: DocumentDTO) => {
    if (summarizingId) return;
    if (!isChatProviderId(summaryProvider) || !summaryModel) {
      toast.error("Select a summary model in settings first");
      setSettingsOpen(true);
      return;
    }
    setSummarizingId(document.id);
    try {
      await summarizeDocument(document.id, {
        force: needsForce(document.summaryStatus),
        provider: summaryProvider,
        model: summaryModel,
      });
      toast.success(`Summarizing "${document.title}"…`);
    } catch (error) {
      toast.error(getApiErrorMessage(error) ?? "Failed to start summarization");
    } finally {
      setSummarizingId(null);
    }
  };

  /** Runs the same similarity search the chat route performs. */
  const handleSearch = async () => {
    if (query.trim().length === 0 || isRetrieving) return;
    try {
      setResults(await retrieveChunks({ query: query.trim() }));
    } catch (error) {
      toast.error(getApiErrorMessage(error) ?? "Retrieval failed");
    }
  };

  return (
    <div className="flex h-full flex-col">
      {/* SectionHeader is `justify-between`, so group the actions to keep them
          together on the right instead of spreading them across the header. */}
      <SectionHeader title="Knowledge">
        <div className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size="sm"
                variant="ghost"
                className="h-7 gap-1 px-2 text-muted-foreground"
                onClick={() => setSettingsOpen(true)}
                disabled={!projectId}
                aria-label="Knowledge settings"
              >
                <Settings2 className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Knowledge settings</TooltipContent>
          </Tooltip>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 gap-1 px-2 text-muted-foreground"
            onClick={() => setAddOpen(true)}
            disabled={!projectId}
          >
            <Plus className="size-4" />
            Add
          </Button>
        </div>
      </SectionHeader>

      {/* Embedding provider summary */}
      <div className="flex items-center gap-1.5 border-b bg-muted/40 px-3 py-2">
        <span className="text-[11px] text-muted-foreground">Embeddings:</span>
        <span className="truncate text-[11px] font-medium">
          {selectedProject ? `${selectedProject.embedProvider} · ${selectedProject.embedModel}` : "—"}
        </span>
        <Badge variant="secondary" className="ml-auto shrink-0 text-[10px]">
          {chunkCount} {chunkCount === 1 ? "chunk" : "chunks"}
        </Badge>
      </div>

      {/* Test retrieval */}
      <div className="flex flex-col gap-2 border-b px-3 py-2">
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            handleSearch();
          }}
        >
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Test retrieval…"
            className="h-8 text-xs"
            disabled={!projectId || chunkCount === 0}
          />
          <Button
            type="submit"
            size="icon"
            variant="secondary"
            className="size-8 shrink-0"
            disabled={!query.trim() || isRetrieving || chunkCount === 0}
            aria-label="Search knowledge base"
          >
            {isRetrieving ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Search className="size-3.5" />
            )}
          </Button>
        </form>

        {results ? (
          <div className="flex flex-col gap-1.5 animate-in fade-in duration-[--motion-duration-fast]">
            {results.length === 0 ? (
              <p className="text-[11px] text-muted-foreground">No matches.</p>
            ) : (
              results.map((chunk) => (
                <div key={chunk.id} className="rounded-md border bg-card px-2 py-1.5">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-[10px] font-medium">{chunk.documentTitle}</span>
                    <span className="ml-auto shrink-0 font-mono text-[10px] text-muted-foreground">
                      {chunk.similarity.toFixed(3)}
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">
                    {chunk.content}
                  </p>
                </div>
              ))
            )}
          </div>
        ) : null}
      </div>

      {/* Document list */}
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-2 p-3">
          {isLoading ? (
            <>
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </>
          ) : documents.length === 0 ? (
            <EmptyState hasProject={Boolean(projectId)} />
          ) : (
            documents.map((document) => (
              <DocumentRow
                key={document.id}
                document={document}
                isSummarizing={summarizingId === document.id}
                summaryModelReady={hasSummaryModel}
                onDelete={() => handleDelete(document)}
                onSummarize={() => handleSummarize(document)}
              />
            ))
          )}
        </div>
      </ScrollArea>

      <AddDocumentDialog open={addOpen} onOpenChange={setAddOpen} projectId={projectId} />
      <EmbeddingSettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        projectId={projectId}
      />
    </div>
  );
}

/**
 * One document, with its summary state and a delete action.
 *
 * A `failed` document keeps its chunks and stays searchable — only overview
 * questions ("what is this about?") degrade. The row says so rather than
 * implying the upload itself broke.
 */
function DocumentRow({
  document,
  isSummarizing,
  summaryModelReady,
  onDelete,
  onSummarize,
}: {
  document: DocumentDTO;
  /** The retry request for this row is still in flight. */
  isSummarizing: boolean;
  /** A summary model is pinned; if not, the action routes to settings first. */
  summaryModelReady: boolean;
  onDelete: () => void;
  onSummarize: () => void;
}) {
  const hasFailed = document.summaryStatus === "failed";
  const isRunning = isSummarizing || document.summaryStatus === "running";

  return (
    <div
      className={cn(
        "group flex flex-col gap-2 rounded-lg border bg-card px-3 py-2.5",
        "animate-in fade-in duration-[--motion-duration-fast]",
        hasFailed && "border-destructive/40 bg-destructive/5",
      )}
    >
      <div className="flex items-center gap-2">
        <FileText className="size-4 shrink-0 text-muted-foreground" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{document.title}</p>
          <div className="flex items-center gap-1.5">
            <p className="truncate text-xs text-muted-foreground">
              {document.chunkCount} {document.chunkCount === 1 ? "chunk" : "chunks"} ·{" "}
              {document.sourceType}
            </p>
            <SummaryStatusBadge status={document.summaryStatus} isRunning={isRunning} />
          </div>
        </div>

        {/* A ready summary can still be regenerated (e.g. after switching to a
            better chat model), but that is a rare action — reveal it on hover.
            Coarse pointers never hover, so it stays visible there. */}
        {!hasFailed ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size="icon"
                variant="ghost"
                className={cn(
                  ROW_ACTION_CLASS,
                  "text-muted-foreground opacity-0 transition-opacity duration-[--motion-duration-fast]",
                  "group-hover:opacity-100 focus-visible:opacity-100",
                  "[@media(pointer:coarse)]:opacity-100",
                )}
                onClick={onSummarize}
                disabled={isSummarizing}
                aria-label={`Regenerate summary for ${document.title}`}
              >
                <RotateCw className={cn("size-3.5", isSummarizing && "animate-spin")} />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              {!summaryModelReady
                ? "Choose a summary model in settings"
                : document.summaryStatus === "running"
                  ? "Restart summarization"
                  : "Regenerate summary"}
            </TooltipContent>
          </Tooltip>
        ) : null}

        <Button
          size="icon"
          variant="ghost"
          className={cn(ROW_ACTION_CLASS, "text-muted-foreground hover:text-destructive")}
          onClick={onDelete}
          aria-label={`Delete ${document.title}`}
        >
          <Trash2 className="size-3.5" />
        </Button>
      </div>

      {hasFailed ? (
        <SummaryFailure
          reason={document.summaryError}
          isRetrying={isSummarizing}
          onRetry={onSummarize}
        />
      ) : null}
    </div>
  );
}

/** Copy for each summary state. `ready` is the silent, expected case. */
const SUMMARY_BADGE: Record<Exclude<SummaryStatus, "ready">, string> = {
  pending: "Summary queued",
  running: "Summarizing…",
  failed: "Summary failed",
};

/**
 * State pill for a document's summary. Renders nothing once the summary is
 * `ready` — a badge on every settled row would be noise.
 *
 * @param isRunning Treat the row as running even if the server has not caught up
 *   yet, so a just-clicked retry gives feedback before the next poll lands.
 */
function SummaryStatusBadge({
  status,
  isRunning,
}: {
  status: SummaryStatus;
  isRunning: boolean;
}) {
  const effective: SummaryStatus = isRunning ? "running" : status;
  if (effective === "ready") return null;

  return (
    <Badge
      variant={effective === "failed" ? "destructive" : "secondary"}
      className="shrink-0 gap-1 px-1.5 py-0 text-[10px] font-normal"
    >
      {effective === "running" ? (
        <Loader2 className="size-2.5 animate-spin" />
      ) : effective === "failed" ? (
        <AlertTriangle className="size-2.5" />
      ) : (
        <Clock3 className="size-2.5" />
      )}
      {SUMMARY_BADGE[effective]}
    </Badge>
  );
}

/**
 * The failure reason plus its remedy, shown inline under a failed row.
 *
 * The reason is the provider's own message (truncated to 500 chars server-side),
 * which usually names the fix — "select a larger-context model", "missing API
 * key". It is worth showing verbatim, so the full text is in the tooltip.
 */
function SummaryFailure({
  reason,
  isRetrying,
  onRetry,
}: {
  reason: string | null;
  isRetrying: boolean;
  onRetry: () => void;
}) {
  const message = reason ?? "The summary job failed without a reason.";

  return (
    <div
      className={cn(
        "flex items-start gap-2 rounded-md bg-destructive/10 px-2 py-1.5",
        "animate-in fade-in duration-[--motion-duration-base]",
      )}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <p className="min-w-0 flex-1 line-clamp-2 text-left text-[11px] text-destructive">
            {message}
          </p>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="max-w-xs">
          {message}
        </TooltipContent>
      </Tooltip>

      <Button
        size="sm"
        variant="outline"
        className="h-6 shrink-0 gap-1 px-2 text-[11px] [@media(pointer:coarse)]:h-11"
        onClick={onRetry}
        disabled={isRetrying}
      >
        {isRetrying ? (
          <Loader2 className="size-3 animate-spin" />
        ) : (
          <RotateCw className="size-3" />
        )}
        Retry
      </Button>
    </div>
  );
}

/** Shown when the project has no documents (or no project is selected). */
function EmptyState({ hasProject }: { hasProject: boolean }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
      <BookText className="size-8 text-muted-foreground/50" />
      <p className="text-xs text-muted-foreground">
        {hasProject
          ? "No documents yet. Add one to ground chat replies in your own reference material."
          : "Select a project to manage its knowledge base."}
      </p>
    </div>
  );
}
