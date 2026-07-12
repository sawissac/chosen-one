"use client";

/**
 * KnowledgePanel — manages the project's RAG knowledge base.
 *
 * Lists the embedded documents, adds new ones, renames, and deletes them. Also exposes a
 * "test retrieval" box that runs the same similarity search the chat performs,
 * so retrieval quality can be inspected without sending a chat turn.
 *
 * Chunks and their vectors cascade away with their parent document.
 */
import {
  BookText,
  FileText,
  Loader2,
  Pencil,
  Plus,
  Search,
  Settings2,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import type { DocumentDTO, RetrievedChunkDTO } from "@/types/rag";

import { AddDocumentDialog } from "./AddDocumentDialog";
import { EmbeddingSettingsDialog } from "./EmbeddingSettingsDialog";
import { SectionHeader } from "./PromptTabsSection";

/**
 * Row actions are 28px on a mouse and 44px under a coarse pointer, where there is
 * no cursor to aim with (see prompts/interaction-animation-requirements.md §3).
 */
const ROW_ACTION_CLASS = "size-7 shrink-0 [@media(pointer:coarse)]:size-11";

export function KnowledgePanel({ projectId }: { projectId: string | null }) {
  const { selectedProject } = useProjects();
  const {
    documents,
    chunkCount,
    isLoading,
    renameDocument,
    deleteDocument,
    retrieveChunks,
    isRenaming,
    isRetrieving,
  } = useDocuments(projectId);

  const [addOpen, setAddOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [renaming, setRenaming] = useState<DocumentDTO | null>(null);
  const [renameTitle, setRenameTitle] = useState("");
  const [deleting, setDeleting] = useState<DocumentDTO | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<RetrievedChunkDTO[] | null>(null);

  /** Opens the rename dialog pre-filled with the document's current title. */
  const startRename = (document: DocumentDTO) => {
    setRenameTitle(document.title);
    setRenaming(document);
  };

  const handleRename = async () => {
    const title = renameTitle.trim();
    if (!renaming || title.length === 0 || isRenaming) return;
    try {
      await renameDocument(renaming.id, title);
      // Retrieval results carry the old documentTitle — drop them.
      setResults(null);
      toast.success(`Renamed to "${title}"`);
      setRenaming(null);
    } catch (error) {
      toast.error(getApiErrorMessage(error) ?? "Failed to rename document");
    }
  };

  /** Runs after the user confirms in the delete dialog. */
  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await deleteDocument(deleting.id);
      setResults(null);
      toast.success(`"${deleting.title}" deleted`);
      setDeleting(null);
    } catch (error) {
      toast.error(getApiErrorMessage(error) ?? "Failed to delete document");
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
                onRename={() => startRename(document)}
                onDelete={() => setDeleting(document)}
              />
            ))
          )}
        </div>
      </ScrollArea>

      {/* Confirm document delete */}
      <AlertDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{deleting?.title}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the document and its{" "}
              {deleting?.chunkCount ?? 0} embedded{" "}
              {deleting?.chunkCount === 1 ? "chunk" : "chunks"}. This cannot be
              undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Rename document */}
      <Dialog open={renaming !== null} onOpenChange={(open) => !open && setRenaming(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="size-4" />
              Rename document
            </DialogTitle>
            <DialogDescription>
              Only the title changes — chunks and embeddings stay as they are.
            </DialogDescription>
          </DialogHeader>
          <form
            className="flex flex-col gap-4 pt-2"
            onSubmit={(event) => {
              event.preventDefault();
              handleRename();
            }}
          >
            <Input
              autoFocus
              value={renameTitle}
              onChange={(event) => setRenameTitle(event.target.value)}
              placeholder="Document title"
              className="h-8 text-sm"
              aria-label="Document title"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setRenaming(null)}
                disabled={isRenaming}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={renameTitle.trim().length === 0 || isRenaming}
                className="gap-1.5"
              >
                {isRenaming ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    Renaming…
                  </>
                ) : (
                  "Rename"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <AddDocumentDialog open={addOpen} onOpenChange={setAddOpen} projectId={projectId} />
      <EmbeddingSettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        projectId={projectId}
      />
    </div>
  );
}

/** One document row: title, chunk count, source, and rename/delete actions. */
function DocumentRow({
  document,
  onRename,
  onDelete,
}: {
  document: DocumentDTO;
  onRename: () => void;
  onDelete: () => void;
}) {
  return (
    <div
      className={cn(
        "group flex items-center gap-2 rounded-lg border bg-card px-3 py-2.5",
        "animate-in fade-in duration-[--motion-duration-fast]",
      )}
    >
      <FileText className="size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{document.title}</p>
        <p className="truncate text-xs text-muted-foreground">
          {document.chunkCount} {document.chunkCount === 1 ? "chunk" : "chunks"} ·{" "}
          {document.sourceType}
        </p>
      </div>

      <Button
        size="icon"
        variant="ghost"
        className={cn(ROW_ACTION_CLASS, "text-muted-foreground")}
        onClick={onRename}
        aria-label={`Rename ${document.title}`}
      >
        <Pencil className="size-3.5" />
      </Button>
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
