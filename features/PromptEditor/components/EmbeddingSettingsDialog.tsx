"use client";

/**
 * EmbeddingSettingsDialog — pins the embedding provider/model for a project.
 *
 * Every chunk in a project must live in the same embedding space; cosine
 * similarity between vectors from two different models is meaningless. So once
 * the project has embedded any document, this choice is locked — the server
 * rejects a change with 409 — and the user must clear the knowledge base first.
 *
 * Only 768-dimension models are offered, matching the fixed width of the
 * `document_chunks.embedding` pgvector column.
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
  EMBEDDING_MODELS,
  EMBEDDING_PROVIDERS,
  type EmbeddingProvider,
} from "@/constants/ai-models";
import { useDocuments } from "@/hooks/useDocuments";
import { useProjects } from "@/hooks/useProjects";
import { getApiErrorMessage } from "@/lib/errors";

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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="size-4" />
            Embedding settings
          </DialogTitle>
          <DialogDescription>
            Which model turns knowledge-base text into vectors for this project. Only
            768-dimension models are available.
          </DialogDescription>
        </DialogHeader>

        {/* Mounted only while open, and keyed on the persisted values, so the form
            state initializes from the project without a synchronizing effect. */}
        {open ? (
          <EmbeddingSettingsForm
            key={`${projectId}-${savedProvider}-${savedModel}`}
            projectId={projectId}
            initialProvider={savedProvider}
            initialModel={savedModel}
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
  onClose,
}: {
  projectId: string | null;
  initialProvider: EmbeddingProvider;
  initialModel: string;
  onClose: () => void;
}) {
  const { updateProject } = useProjects();
  const { hasKnowledgeBase, chunkCount } = useDocuments(projectId);

  const [provider, setProvider] = useState<EmbeddingProvider>(initialProvider);
  const [model, setModel] = useState<string>(initialModel);
  const [pending, setPending] = useState(false);

  /** Switching provider resets the model — models are provider-specific. */
  const handleProviderChange = (next: string) => {
    if (!isEmbeddingProvider(next)) return;
    setProvider(next);
    setModel(DEFAULT_EMBEDDING_MODEL[next]);
  };

  const handleSave = async () => {
    if (!projectId) return;
    setPending(true);
    try {
      await updateProject({ id: projectId, embedProvider: provider, embedModel: model });
      toast.success("Embedding settings saved");
      onClose();
    } catch (error) {
      // The server refuses a change while embedded chunks exist (409).
      toast.error(getApiErrorMessage(error) ?? "Failed to save embedding settings");
    } finally {
      setPending(false);
    }
  };

  return (
    <>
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

        <div className="flex flex-col gap-4 pt-1">
          <div className="grid gap-1.5">
            <Label htmlFor="embed-provider" className="text-xs">
              Provider
            </Label>
            <Select
              value={provider}
              onValueChange={handleProviderChange}
              disabled={hasKnowledgeBase}
            >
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

          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSave}
              disabled={pending || hasKnowledgeBase || !projectId}
            >
              Save
            </Button>
          </div>
        </div>
    </>
  );
}
