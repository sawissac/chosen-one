"use client";

/**
 * AddDocumentDialog — adds a document to the project's RAG knowledge base.
 *
 * Two ways in: paste text directly, or upload a plain-text/markdown file (read
 * client-side into the same textarea, so both paths submit identical payloads).
 *
 * Submitting is slow: the server chunks the text, calls the project's embedding
 * provider once per batch, and writes vectors to pgvector. The submit button
 * reflects that with a pending state rather than closing optimistically.
 */
import { FileUp, Loader2 } from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DOCUMENT_UPLOAD_ACCEPT } from "@/constants/prompt-editor";
import { useDocuments } from "@/hooks/useDocuments";
import { getApiErrorMessage } from "@/lib/errors";
import type { DocumentSourceType } from "@/types/rag";

interface AddDocumentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string | null;
}

/** Strips a trailing extension so an uploaded file suggests a clean title. */
function titleFromFilename(filename: string): string {
  return filename.replace(/\.[^./\\]+$/, "");
}

export function AddDocumentDialog({ open, onOpenChange, projectId }: AddDocumentDialogProps) {
  const { ingestDocument, isIngesting } = useDocuments(projectId);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [sourceType, setSourceType] = useState<DocumentSourceType>("paste");

  const reset = () => {
    setTitle("");
    setContent("");
    setSourceType("paste");
  };

  const close = () => {
    reset();
    onOpenChange(false);
  };

  /** Reads a chosen text file into the content field. */
  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Allow re-picking the same file later.
    event.target.value = "";
    if (!file) return;

    try {
      const text = await file.text();
      if (text.trim().length === 0) {
        toast.error("That file is empty");
        return;
      }
      setContent(text);
      setSourceType("upload");
      if (title.trim().length === 0) setTitle(titleFromFilename(file.name));
    } catch {
      toast.error("Could not read that file");
    }
  };

  const canSubmit = title.trim().length > 0 && content.trim().length > 0 && !isIngesting;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    try {
      const document = await ingestDocument({ title: title.trim(), content, sourceType });
      toast.success(`"${document.title}" embedded into ${document.chunkCount} chunks`);
      close();
    } catch (error) {
      // Surface the server's reason (missing key, model not pulled, provider down).
      toast.error(getApiErrorMessage(error) ?? "Failed to embed document");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileUp className="size-4" />
            Add document
          </DialogTitle>
          <DialogDescription>
            The text is split into overlapping chunks, embedded, and stored. Chat can then
            retrieve the most relevant chunks as context.
          </DialogDescription>
        </DialogHeader>

        <form
          className="flex flex-col gap-4 pt-2"
          onSubmit={(event) => {
            event.preventDefault();
            handleSubmit();
          }}
        >
          <div className="grid gap-1.5">
            <Label htmlFor="doc-title" className="text-xs">
              Title <span className="text-destructive">*</span>
            </Label>
            <Input
              id="doc-title"
              autoFocus
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Product spec v2"
              className="h-8 text-sm"
            />
          </div>

          <div className="grid gap-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="doc-content" className="text-xs">
                Content <span className="text-destructive">*</span>
              </Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 gap-1.5 px-2 text-xs text-muted-foreground"
                onClick={() => fileInputRef.current?.click()}
              >
                <FileUp className="size-3.5" />
                Upload .txt / .md
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept={DOCUMENT_UPLOAD_ACCEPT}
                onChange={handleFile}
                className="hidden"
                aria-hidden="true"
                tabIndex={-1}
              />
            </div>
            <Textarea
              id="doc-content"
              value={content}
              onChange={(event) => {
                setContent(event.target.value);
                setSourceType("paste");
              }}
              placeholder="Paste reference text here…"
              className="max-h-72 min-h-40 resize-none text-sm"
            />
            <p className="text-[11px] text-muted-foreground">
              {content.length.toLocaleString()} characters
            </p>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={close} disabled={isIngesting}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={!canSubmit} className="gap-1.5">
              {isIngesting ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  Embedding…
                </>
              ) : (
                "Add & embed"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
