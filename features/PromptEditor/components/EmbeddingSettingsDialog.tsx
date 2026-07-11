"use client";

/**
 * EmbeddingSettingsDialog — per-project knowledge-base settings: the embedding
 * model, and the chat model used to summarize documents.
 *
 * Embeddings: every chunk in a project must live in the same embedding space;
 * cosine similarity between vectors from two different models is meaningless. So
 * once the project has embedded any document, that choice is locked — the server
 * rejects a change with 409 — and the user must clear the knowledge base first.
 * Only 768-dimension models are offered.
 *
 * Summary model: chosen separately from the chat model so a large-context model
 * can be pinned for summaries (the whole document is fed through in windows). It
 * is never locked — the point of changing it is to re-summarize with a bigger
 * model — and it is what the Knowledge panel's summarize action runs against.
 */
import { Lock, Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DEFAULT_EMBEDDING_MODEL,
  DEFAULT_MODEL,
  EMBEDDING_MODELS,
  EMBEDDING_PROVIDERS,
  type EmbeddingProvider,
} from "@/constants/ai-models";
import { useDocuments } from "@/hooks/useDocuments";
import { useProjects } from "@/hooks/useProjects";
import { getApiErrorMessage } from "@/lib/errors";
import type { ChatProviderId } from "@/types/rag";

import { ChatModelPicker } from "./ChatModelPicker";

interface EmbeddingSettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string | null;
}

const PROVIDER_LABELS: Record<EmbeddingProvider, string> = {
  ollama: "Ollama (local)",
  google: "Google",
};

const PROVIDER_HINTS: Record<EmbeddingProvider, string> = {
  ollama: "Runs locally and free. Requires `ollama pull nomic-embed-text`.",
  google: "Uses this project's Google API key. Counts against your quota.",
};

const isEmbeddingProvider = (value: string): value is EmbeddingProvider =>
  (EMBEDDING_PROVIDERS as readonly string[]).includes(value);

const isChatProviderId = (value: string | null | undefined): value is ChatProviderId =>
  value === "google" || value === "openrouter" || value === "ollama";

export function EmbeddingSettingsDialog({
  open,
  onOpenChange,
  projectId,
}: EmbeddingSettingsDialogProps) {
  const { selectedProject } = useProjects();

  const savedProvider: EmbeddingProvider = isEmbeddingProvider(selectedProject?.embedProvider ?? "")
    ? (selectedProject!.embedProvider as EmbeddingProvider)
    : "ollama";
  const savedModel = selectedProject?.embedModel || DEFAULT_EMBEDDING_MODEL[savedProvider];

  // Summary model defaults to the project's chat model until one is explicitly set.
  const savedSummaryProvider: ChatProviderId = isChatProviderId(selectedProject?.summaryProvider)
    ? selectedProject!.summaryProvider
    : isChatProviderId(selectedProject?.selectedProvider)
      ? selectedProject!.selectedProvider
      : "google";
  const savedSummaryModel =
    selectedProject?.summaryModel ||
    selectedProject?.selectedModel ||
    DEFAULT_MODEL[savedSummaryProvider];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="size-4" />
            Knowledge settings
          </DialogTitle>
          <DialogDescription>
            The embedding model that vectorizes this project&apos;s documents, and the chat model
            used to summarize them.
          </DialogDescription>
        </DialogHeader>

        {/* Mounted only while open, and keyed on the persisted values, so the form
            state initializes from the project without a synchronizing effect. */}
        {open ? (
          <EmbeddingSettingsForm
            key={`${projectId}-${savedProvider}-${savedModel}-${savedSummaryProvider}-${savedSummaryModel}`}
            projectId={projectId}
            initialProvider={savedProvider}
            initialModel={savedModel}
            initialSummaryProvider={savedSummaryProvider}
            initialSummaryModel={savedSummaryModel}
            onClose={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

/** The form body. Remounted (via `key`) whenever the persisted values change. */
function EmbeddingSettingsForm({
  projectId,
  initialProvider,
  initialModel,
  initialSummaryProvider,
  initialSummaryModel,
  onClose,
}: {
  projectId: string | null;
  initialProvider: EmbeddingProvider;
  initialModel: string;
  initialSummaryProvider: ChatProviderId;
  initialSummaryModel: string;
  onClose: () => void;
}) {
  const { updateProject } = useProjects();
  const { hasKnowledgeBase, chunkCount } = useDocuments(projectId);

  const [provider, setProvider] = useState<EmbeddingProvider>(initialProvider);
  const [model, setModel] = useState<string>(initialModel);
  const [summary, setSummary] = useState<{ provider: ChatProviderId; model: string }>({
    provider: initialSummaryProvider,
    model: initialSummaryModel,
  });
  const [pending, setPending] = useState(false);

  /** Switching provider resets the model — models are provider-specific. */
  const handleProviderChange = (next: string) => {
    if (!isEmbeddingProvider(next)) return;
    setProvider(next);
    setModel(DEFAULT_EMBEDDING_MODEL[next]);
  };

  const handleSave = async () => {
    if (!projectId || !summary.model) return;
    setPending(true);
    try {
      await updateProject({
        id: projectId,
        // Embedding is locked once chunks exist; only send it when still editable.
        ...(hasKnowledgeBase ? {} : { embedProvider: provider, embedModel: model }),
        summaryProvider: summary.provider,
        summaryModel: summary.model,
      });
      toast.success("Knowledge settings saved");
      onClose();
    } catch (error) {
      // The server refuses an embedding change while embedded chunks exist (409).
      toast.error(getApiErrorMessage(error) ?? "Failed to save knowledge settings");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="flex flex-col gap-5 pt-1">
      {/* Embedding model ----------------------------------------------------- */}
      <section className="flex flex-col gap-3">
        <p className="text-xs font-semibold text-muted-foreground">Embedding model</p>

        {hasKnowledgeBase ? (
          <div className="flex items-start gap-2.5 rounded-lg border bg-muted/40 p-3">
            <Lock className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <p className="text-xs text-muted-foreground">
              Locked: this project already has{" "}
              <span className="font-medium text-foreground">{chunkCount}</span> embedded{" "}
              {chunkCount === 1 ? "chunk" : "chunks"}. Vectors from different models are not
              comparable, so delete every document before switching.
            </p>
          </div>
        ) : null}

        <div className="grid gap-1.5">
          <Label htmlFor="embed-provider" className="text-xs">
            Provider
          </Label>
          <Select value={provider} onValueChange={handleProviderChange} disabled={hasKnowledgeBase}>
            <SelectTrigger id="embed-provider" className="h-9 text-sm">
              <SelectValue placeholder="Provider" />
            </SelectTrigger>
            <SelectContent>
              {EMBEDDING_PROVIDERS.map((value) => (
                <SelectItem key={value} value={value}>
                  {PROVIDER_LABELS[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-[11px] text-muted-foreground">{PROVIDER_HINTS[provider]}</p>
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="embed-model" className="text-xs">
            Model
          </Label>
          <Select value={model} onValueChange={setModel} disabled={hasKnowledgeBase}>
            <SelectTrigger id="embed-model" className="h-9 text-sm">
              <SelectValue placeholder="Model" />
            </SelectTrigger>
            <SelectContent>
              {EMBEDDING_MODELS[provider].map((entry) => (
                <SelectItem key={entry.value} value={entry.value}>
                  {entry.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </section>

      {/* Summary model ------------------------------------------------------- */}
      <section className="flex flex-col gap-3 border-t pt-4">
        <div className="flex flex-col gap-0.5">
          <p className="text-xs font-semibold text-muted-foreground">Summary model</p>
          <p className="text-[11px] text-muted-foreground">
            Runs when you (re)generate a document summary. Pick a large-context model for long
            documents — small ones silently truncate.
          </p>
        </div>
        <ChatModelPicker
          projectId={projectId}
          provider={summary.provider}
          model={summary.model}
          onChange={setSummary}
          idPrefix="summary-model"
        />
      </section>

      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button size="sm" onClick={handleSave} disabled={pending || !projectId || !summary.model}>
          Save
        </Button>
      </div>
    </div>
  );
}
