"use client";

/**
 * ApiKeysDialog — manages AI provider API keys at two scopes:
 *
 * **Global scope**: Lists all named key sets. Users can create, edit, and
 * delete entries. Each entry holds optional Google, OpenRouter, and Ollama URL
 * values and is identified by a human-readable name.
 *
 * **Project scope**: Shows a dropdown letting the user pick which global key
 * set this project should use (or "None" to clear the selection).
 */
import { useState, useEffect } from "react";
import { Pencil, Plus, Trash2, Check, X, KeyRound, ChevronDown } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  useGetGlobalApiKeysQuery,
  useCreateGlobalApiKeysMutation,
  useUpdateGlobalApiKeysMutation,
  useDeleteGlobalApiKeysMutation,
  useGetProjectApiKeysQuery,
  useUpdateProjectApiKeysMutation,
} from "@/stores/services/promptApi";
import type { GlobalApiKeysDTO, CreateGlobalApiKeysInput } from "@/types/prompt-editor";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/*  Props                                                                       */
/* -------------------------------------------------------------------------- */

interface ApiKeysDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  scope: "global" | "project";
  projectId?: string;
}

/* -------------------------------------------------------------------------- */
/*  Root dialog                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * Root dialog wrapper. Renders either the global-key manager or the
 * project-key selector depending on `scope`.
 */
export function ApiKeysDialog({
  open,
  onOpenChange,
  scope,
  projectId,
}: ApiKeysDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="size-4" />
            {scope === "global" ? "Global API Keys" : "Project API Keys"}
          </DialogTitle>
          <DialogDescription>
            {scope === "global"
              ? "Create and manage reusable API key sets. Projects can reference any of these."
              : "Choose which global key set this project should use for AI chat."}
          </DialogDescription>
        </DialogHeader>

        {open && scope === "global" && <GlobalKeysPanel />}
        {open && scope === "project" && projectId && (
          <ProjectKeysPanel projectId={projectId} onClose={() => onOpenChange(false)} />
        )}
      </DialogContent>
    </Dialog>
  );
}

/* -------------------------------------------------------------------------- */
/*  Global Keys Panel                                                           */
/* -------------------------------------------------------------------------- */

/**
 * Lists all global key sets. Supports inline editing and deletion.
 * A "New key set" button appends an inline creation form.
 */
function GlobalKeysPanel() {
  const { data: keys = [], isLoading } = useGetGlobalApiKeysQuery();
  const [createKeys] = useCreateGlobalApiKeysMutation();
  const [deleteKeys] = useDeleteGlobalApiKeysMutation();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [deleting, setDeleting] = useState<GlobalApiKeysDTO | null>(null);

  if (isLoading) {
    return (
      <div className="py-10 text-center text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }

  /** Runs after the user confirms in the delete dialog. */
  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await deleteKeys(deleting.id).unwrap();
      toast.success(`"${deleting.name}" deleted`);
      setDeleting(null);
    } catch {
      toast.error("Failed to delete key set");
    }
  };

  return (
    <div className="flex flex-col gap-3 pt-2">
      {keys.length === 0 && !showCreateForm ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          No key sets yet. Create one below.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {keys.map((k) =>
            editingId === k.id ? (
              <EditKeyForm
                key={k.id}
                entry={k}
                onDone={() => setEditingId(null)}
              />
            ) : (
              <KeySetRow
                key={k.id}
                entry={k}
                onEdit={() => setEditingId(k.id)}
                onDelete={() => setDeleting(k)}
              />
            ),
          )}
        </div>
      )}

      {showCreateForm ? (
        <CreateKeyForm
          onDone={() => setShowCreateForm(false)}
          onCreate={async (data) => {
            try {
              await createKeys(data).unwrap();
              toast.success("Key set created");
              setShowCreateForm(false);
            } catch {
              toast.error("Failed to create key set");
            }
          }}
        />
      ) : (
        <Button
          variant="outline"
          size="sm"
          className="gap-2"
          onClick={() => setShowCreateForm(true)}
        >
          <Plus className="size-4" />
          New key set
        </Button>
      )}

      <AlertDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{deleting?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the key set. Projects using it lose
              their provider keys. This cannot be undone.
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
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  KeySetRow                                                                   */
/* -------------------------------------------------------------------------- */

/** Read-only row displaying a single global key set with edit / delete actions. */
function KeySetRow({
  entry,
  onEdit,
  onDelete,
}: {
  entry: GlobalApiKeysDTO;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const providers = [
    entry.google && "Google",
    entry.openRouter && "OpenRouter",
    entry.ollamaUrl && "Ollama",
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{entry.name}</p>
        <p className="truncate text-xs text-muted-foreground">
          {providers || "No keys set"}
        </p>
      </div>
      <Button
        size="icon"
        variant="ghost"
        className="size-7 shrink-0 text-muted-foreground hover:text-foreground"
        onClick={onEdit}
        aria-label={`Edit ${entry.name}`}
      >
        <Pencil className="size-3.5" />
      </Button>
      <Button
        size="icon"
        variant="ghost"
        className="size-7 shrink-0 text-muted-foreground hover:text-destructive"
        onClick={onDelete}
        aria-label={`Delete ${entry.name}`}
      >
        <Trash2 className="size-3.5" />
      </Button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  KeyForm (shared between create and edit)                                    */
/* -------------------------------------------------------------------------- */

interface KeyFormFields {
  name: string;
  google: string;
  openRouter: string;
  ollamaUrl: string;
}

function KeyForm({
  initial,
  onSubmit,
  onCancel,
  pending,
  submitLabel,
}: {
  initial?: Partial<KeyFormFields>;
  onSubmit: (v: KeyFormFields) => void;
  onCancel: () => void;
  pending: boolean;
  submitLabel: string;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [google, setGoogle] = useState(initial?.google ?? "");
  const [openRouter, setOpenRouter] = useState(initial?.openRouter ?? "");
  const [ollamaUrl, setOllamaUrl] = useState(initial?.ollamaUrl ?? "");

  const canSubmit = name.trim().length > 0 && !pending;

  return (
    <form
      className="flex flex-col gap-3 rounded-lg border bg-muted/40 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit) onSubmit({ name, google, openRouter, ollamaUrl });
      }}
    >
      <div className="grid gap-1.5">
        <Label htmlFor="ks-name" className="text-xs">
          Label <span className="text-destructive">*</span>
        </Label>
        <Input
          id="ks-name"
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Personal Google"
          className="h-8 text-sm"
        />
      </div>

      <Separator />

      <div className="grid gap-1.5">
        <Label htmlFor="ks-google" className="text-xs">
          Google AI API Key
        </Label>
        <Input
          id="ks-google"
          type="password"
          value={google}
          onChange={(e) => setGoogle(e.target.value)}
          placeholder="AIza…"
          className="h-8 text-sm"
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="ks-openrouter" className="text-xs">
          OpenRouter API Key
        </Label>
        <Input
          id="ks-openrouter"
          type="password"
          value={openRouter}
          onChange={(e) => setOpenRouter(e.target.value)}
          placeholder="sk-or-v1-…"
          className="h-8 text-sm"
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="ks-ollama" className="text-xs">
          Ollama Base URL
        </Label>
        <Input
          id="ks-ollama"
          value={ollamaUrl}
          onChange={(e) => setOllamaUrl(e.target.value)}
          placeholder="http://localhost:11434/api"
          className="h-8 text-sm"
        />
      </div>

      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          <X className="size-3.5" />
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={!canSubmit}>
          <Check className="size-3.5" />
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

/** Inline create form — appears below the list when "New key set" is clicked. */
function CreateKeyForm({
  onDone,
  onCreate,
}: {
  onDone: () => void;
  onCreate: (v: CreateGlobalApiKeysInput) => Promise<void>;
}) {
  const [pending, setPending] = useState(false);

  return (
    <KeyForm
      submitLabel="Create"
      pending={pending}
      onCancel={onDone}
      onSubmit={async (v) => {
        setPending(true);
        await onCreate({
          name: v.name,
          google: v.google.trim() || null,
          openRouter: v.openRouter.trim() || null,
          ollamaUrl: v.ollamaUrl.trim() || null,
        });
        setPending(false);
      }}
    />
  );
}

/** Inline edit form — replaces the read-only row when the pencil is clicked. */
function EditKeyForm({
  entry,
  onDone,
}: {
  entry: GlobalApiKeysDTO;
  onDone: () => void;
}) {
  const [updateKeys] = useUpdateGlobalApiKeysMutation();
  const [pending, setPending] = useState(false);

  const handleSubmit = async (v: KeyFormFields) => {
    setPending(true);
    try {
      await updateKeys({
        id: entry.id,
        name: v.name.trim(),
        google: v.google.trim() || null,
        openRouter: v.openRouter.trim() || null,
        ollamaUrl: v.ollamaUrl.trim() || null,
      }).unwrap();
      toast.success("Key set updated");
      onDone();
    } catch {
      toast.error("Failed to update key set");
    } finally {
      setPending(false);
    }
  };

  return (
    <KeyForm
      initial={{
        name: entry.name,
        google: entry.google ?? "",
        openRouter: entry.openRouter ?? "",
        ollamaUrl: entry.ollamaUrl ?? "",
      }}
      submitLabel="Save"
      pending={pending}
      onCancel={onDone}
      onSubmit={handleSubmit}
    />
  );
}

/* -------------------------------------------------------------------------- */
/*  Project Keys Panel                                                          */
/* -------------------------------------------------------------------------- */

/**
 * Lets the user pick which global key set a project should use.
 * Shows all global keys in a dropdown; selecting "None" clears the FK.
 */
function ProjectKeysPanel({
  projectId,
  onClose,
}: {
  projectId: string;
  onClose: () => void;
}) {
  const { data: globalKeys = [], isLoading: loadingGlobal } =
    useGetGlobalApiKeysQuery();
  const { data: projectKeys, isLoading: loadingProject } =
    useGetProjectApiKeysQuery(projectId);
  const [updateProjectKeys] = useUpdateProjectApiKeysMutation();

  const [selected, setSelected] = useState<string>("none");
  const [pending, setPending] = useState(false);

  // Sync the dropdown with the persisted value.
  useEffect(() => {
    if (projectKeys !== undefined) {
      setSelected(projectKeys?.globalApiKeysId ?? "none");
    }
  }, [projectKeys]);

  const isLoading = loadingGlobal || loadingProject;

  const handleSave = async () => {
    setPending(true);
    try {
      await updateProjectKeys({
        projectId,
        globalApiKeysId: selected === "none" ? null : selected,
      }).unwrap();
      toast.success("Project key selection saved");
      onClose();
    } catch {
      toast.error("Failed to save key selection");
    } finally {
      setPending(false);
    }
  };

  if (isLoading) {
    return (
      <div className="py-10 text-center text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 pt-2">
      {globalKeys.length === 0 ? (
        <p className="rounded-lg border bg-muted/40 p-4 text-sm text-muted-foreground">
          No global key sets exist yet. Create some in{" "}
          <span className="font-medium">Global API Keys</span> first.
        </p>
      ) : (
        <div className="grid gap-2">
          <Label htmlFor="project-key-select" className="text-sm">
            Active key set for this project
          </Label>
          <Select value={selected} onValueChange={setSelected}>
            <SelectTrigger id="project-key-select">
              <SelectValue placeholder="Select a key set…" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">
                <span className="text-muted-foreground">None (no keys selected)</span>
              </SelectItem>
              {globalKeys.map((k) => {
                const providers = [
                  k.google && "Google",
                  k.openRouter && "OpenRouter",
                  k.ollamaUrl && "Ollama",
                ]
                  .filter(Boolean)
                  .join(", ");
                return (
                  <SelectItem key={k.id} value={k.id}>
                    <span className="font-medium">{k.name}</span>
                    {providers && (
                      <span className="ml-2 text-xs text-muted-foreground">
                        ({providers})
                      </span>
                    )}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button
          size="sm"
          disabled={pending || globalKeys.length === 0}
          onClick={handleSave}
        >
          Save
        </Button>
      </div>
    </div>
  );
}
