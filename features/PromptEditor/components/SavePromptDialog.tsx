"use client";

/**
 * SavePromptDialog — turns an assistant chat reply into a prompt node.
 *
 * The reply text seeds an editable title/role/content form; submitting creates
 * a prompt in the active project, drops its node on the next free grid slot,
 * and opens it in the center tab so the user lands on what they just saved.
 *
 * The form body is a child of `DialogContent`, which Radix unmounts on close —
 * so its state re-seeds from `initialContent` on every open, with no
 * prop→state effect.
 */
import { BookmarkPlus, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
import { Textarea } from "@/components/ui/textarea";
import {
  PROMPT_ROLES,
  SAVED_REPLY_DEFAULT_ROLE,
} from "@/constants/prompt-editor";
import { usePromptEditor } from "@/hooks/usePromptEditor";
import { usePrompts } from "@/hooks/usePrompts";
import { getApiErrorMessage } from "@/lib/errors";
import { gridPosition } from "@/lib/prompt-graph";
import { derivePromptTitle } from "@/lib/prompt-title";
import type { PromptRole } from "@/types/prompt-editor";

interface SavePromptDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Project the new prompt belongs to. Null disables saving. */
  projectId: string | null;
  /** Markdown of the assistant reply being saved. */
  initialContent: string;
}

export function SavePromptDialog({
  open,
  onOpenChange,
  projectId,
  initialContent,
}: SavePromptDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookmarkPlus className="size-4" />
            Save to prompt
          </DialogTitle>
          <DialogDescription>
            Stores this reply as a prompt node in the current project. Edit it
            before saving if you want a tighter version.
          </DialogDescription>
        </DialogHeader>

        <SavePromptForm
          projectId={projectId}
          initialContent={initialContent}
          onDone={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function SavePromptForm({
  projectId,
  initialContent,
  onDone,
}: {
  projectId: string | null;
  initialContent: string;
  onDone: () => void;
}) {
  const { prompts, createPrompt, isCreating } = usePrompts(projectId);
  const { openTab } = usePromptEditor();

  const [title, setTitle] = useState(() => derivePromptTitle(initialContent));
  const [role, setRole] = useState<PromptRole>(SAVED_REPLY_DEFAULT_ROLE);
  const [content, setContent] = useState(initialContent);

  const trimmedTitle = title.trim();
  const canSubmit =
    projectId !== null &&
    trimmedTitle.length > 0 &&
    content.trim().length > 0 &&
    !isCreating;

  const handleSubmit = async () => {
    if (!canSubmit || !projectId) return;

    // Place the node on the next free grid slot, same as a manually added one.
    const position = gridPosition(prompts.length);

    try {
      const created = await createPrompt({
        title: trimmedTitle,
        content,
        projectId,
        role,
        posX: position.x,
        posY: position.y,
      });
      openTab(created.id);
      toast.success(`Saved “${created.title}” as a prompt`);
      onDone();
    } catch (error) {
      toast.error(getApiErrorMessage(error) ?? "Could not save the prompt");
    }
  };

  return (
    <form
      className="flex flex-col gap-4 pt-2"
      onSubmit={(event) => {
        event.preventDefault();
        handleSubmit();
      }}
    >
      <div className="flex gap-2">
        <div className="grid flex-1 gap-1.5">
          <Label htmlFor="save-prompt-title" className="text-xs">
            Title <span className="text-destructive">*</span>
          </Label>
          <Input
            id="save-prompt-title"
            autoFocus
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. Refund policy answer"
            className="h-8 text-sm"
          />
        </div>

        <div className="grid w-32 gap-1.5">
          <Label htmlFor="save-prompt-role" className="text-xs">
            Role
          </Label>
          <Select
            value={role}
            onValueChange={(next) => setRole(next as PromptRole)}
          >
            <SelectTrigger id="save-prompt-role" className="h-8 text-sm">
              <SelectValue placeholder="Role" />
            </SelectTrigger>
            <SelectContent>
              {PROMPT_ROLES.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="save-prompt-content" className="text-xs">
          Content <span className="text-destructive">*</span>
        </Label>
        <Textarea
          id="save-prompt-content"
          value={content}
          onChange={(event) => setContent(event.target.value)}
          className="max-h-72 min-h-40 resize-none text-sm"
        />
        <p className="text-[11px] text-muted-foreground">
          {content.length.toLocaleString()} characters
        </p>
      </div>

      <DialogFooter>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onDone}
          disabled={isCreating}
        >
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={!canSubmit} className="gap-1.5">
          {isCreating ? (
            <>
              <Loader2 className="size-3.5 animate-spin" />
              Saving…
            </>
          ) : (
            "Save prompt"
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}
