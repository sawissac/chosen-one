"use client";

/**
 * Right panel · "Prompts" section. Browses every prompt in the project; a row
 * opens the prompt in the center tab + editor. Supports add and delete (with
 * confirm). Currently open tabs are marked.
 */
import { Plus, Trash2 } from "lucide-react";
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { NEW_PROMPT_TEMPLATE, getRoleMeta } from "@/constants/prompt-editor";
import { usePromptEditor } from "@/hooks/usePromptEditor";
import { usePrompts } from "@/hooks/usePrompts";
import { gridPosition } from "@/lib/prompt-graph";
import { cn } from "@/lib/utils";
import type { PromptDTO } from "@/types/prompt-editor";

export function PromptTabsSection({ projectId }: { projectId: string | null }) {
  const { prompts, isLoading, createPrompt, deletePrompt, isCreating } =
    usePrompts(projectId);
  const { openTabs, activeTabId, openTab } = usePromptEditor();
  const [deleting, setDeleting] = useState<PromptDTO | null>(null);

  const add = async () => {
    if (!projectId) return;
    const pos = gridPosition(prompts.length);
    try {
      await createPrompt({
        title: "Untitled prompt",
        content: NEW_PROMPT_TEMPLATE,
        projectId,
        role: "system",
        posX: pos.x,
        posY: pos.y,
      });
    } catch {
      toast.error("Could not create prompt");
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await deletePrompt(deleting.id);
      setDeleting(null);
      toast.success("Prompt deleted");
    } catch {
      toast.error("Could not delete prompt");
    }
  };

  return (
    <div className="flex h-full flex-col">
      <SectionHeader title="Prompts" count={prompts.length}>
        <Button
          size="sm"
          variant="ghost"
          className="h-7 gap-1 px-2"
          onClick={add}
          disabled={!projectId || isCreating}
        >
          <Plus className="size-4" />
          Add
        </Button>
      </SectionHeader>

      <ScrollArea className="flex-1">
        <div className="flex flex-col gap-1 p-2">
          {isLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full rounded-md" />
            ))
          ) : prompts.length === 0 ? (
            <p className="px-2 py-8 text-center text-xs text-muted-foreground">
              No prompts in this project yet.
            </p>
          ) : (
            prompts.map((prompt) => {
              const roleMeta = getRoleMeta(prompt.role);
              const isOpen = openTabs.includes(prompt.id);
              const isActive = activeTabId === prompt.id;
              return (
                <div
                  key={prompt.id}
                  className={cn(
                    "group flex items-start gap-2 rounded-md border p-2 transition-colors duration-[--motion-duration-fast] ease-[--motion-ease-standard]",
                    isActive
                      ? "border-primary/50 bg-accent"
                      : "border-transparent hover:bg-accent/60",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => openTab(prompt.id)}
                    className="flex min-w-0 flex-1 flex-col gap-1 text-left active:scale-[0.99]"
                  >
                    <div className="flex items-center gap-1.5">
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-[10px] font-medium uppercase",
                          roleMeta.badgeClass,
                        )}
                      >
                        {roleMeta.label}
                      </Badge>
                      {isOpen ? (
                        <span className="size-1.5 rounded-full bg-primary/70" />
                      ) : null}
                    </div>
                    <span className="truncate text-sm font-medium">
                      {prompt.title}
                    </span>
                    <span className="line-clamp-1 text-xs text-muted-foreground">
                      {prompt.content.replace(/[#*`_>-]/g, "").trim() ||
                        "Empty prompt"}
                    </span>
                  </button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-7 shrink-0 text-muted-foreground opacity-0 transition-opacity hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100"
                    aria-label={`Delete ${prompt.title}`}
                    onClick={() => setDeleting(prompt)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              );
            })
          )}
        </div>
      </ScrollArea>

      <AlertDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{deleting?.title}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the prompt and its node. This cannot be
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
    </div>
  );
}

/** Shared header row for right-panel sections. */
export function SectionHeader({
  title,
  count,
  children,
}: {
  title: string;
  count?: number;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex h-10 shrink-0 items-center justify-between border-b px-3">
      <div className="flex items-center gap-1.5">
        <span className="text-sm font-semibold">{title}</span>
        {count !== undefined ? (
          <span className="text-xs text-muted-foreground">{count}</span>
        ) : null}
      </div>
      {children}
    </div>
  );
}
