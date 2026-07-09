"use client";

/**
 * Right panel · "Editor" section. Edits the active prompt's title, role and
 * markdown content (via MDXEditor). Saves through the prompt mutation, enabled
 * only when the draft differs from the saved prompt. Remounts per prompt (key)
 * so drafts never leak between prompts.
 */
import { Save } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { MarkdownEditor } from "@/components/customs/MarkdownEditor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PROMPT_ROLES } from "@/constants/prompt-editor";
import { usePromptEditor } from "@/hooks/usePromptEditor";
import { usePrompts } from "@/hooks/usePrompts";
import { useTheme } from "@/hooks/useTheme";
import { cn } from "@/lib/utils";
import type { PromptDTO, PromptRole } from "@/types/prompt-editor";

import { SectionHeader } from "./PromptTabsSection";

export function PromptEditorSection({ projectId }: { projectId: string | null }) {
  const { prompts, updatePrompt, isSaving } = usePrompts(projectId);
  const { activeTabId } = usePromptEditor();
  const { isDark } = useTheme();

  const activePrompt = activeTabId
    ? (prompts.find((p) => p.id === activeTabId) ?? null)
    : null;

  const handleSave = async (values: {
    title: string;
    content: string;
    role: PromptRole;
  }) => {
    if (!activePrompt) return;
    try {
      await updatePrompt({ id: activePrompt.id, ...values });
      toast.success("Prompt saved");
    } catch {
      toast.error("Could not save prompt");
    }
  };

  return (
    <div className="flex h-full flex-col">
      <SectionHeader title="Editor" />
      {activePrompt ? (
        <PromptEditorForm
          key={activePrompt.id}
          prompt={activePrompt}
          isDark={isDark}
          saving={isSaving}
          onSave={handleSave}
        />
      ) : (
        <div className="flex flex-1 items-center justify-center p-6 text-center">
          <p className="max-w-[220px] text-xs text-muted-foreground">
            Select a prompt node or a prompt in the list to edit it here.
          </p>
        </div>
      )}
    </div>
  );
}

function PromptEditorForm({
  prompt,
  isDark,
  saving,
  onSave,
}: {
  prompt: PromptDTO;
  isDark: boolean;
  saving: boolean;
  onSave: (values: {
    title: string;
    content: string;
    role: PromptRole;
  }) => void;
}) {
  const [title, setTitle] = useState(prompt.title);
  const [role, setRole] = useState<PromptRole>(prompt.role);
  const [content, setContent] = useState(prompt.content);

  const dirty =
    title !== prompt.title ||
    role !== prompt.role ||
    content !== prompt.content;
  const canSave = dirty && title.trim().length > 0 && !saving;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-col gap-3 border-b p-3">
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Prompt title"
          className="font-medium"
          aria-label="Prompt title"
        />
        <div className="flex items-center gap-1" role="group" aria-label="Role">
          {PROMPT_ROLES.map((r) => (
            <button
              key={r.value}
              type="button"
              onClick={() => setRole(r.value)}
              className={cn(
                "flex-1 rounded-md border px-2 py-1 text-xs font-medium transition-colors duration-[--motion-duration-fast] active:scale-[0.98]",
                role === r.value
                  ? cn("border-transparent", r.badgeClass)
                  : "border-border text-muted-foreground hover:bg-accent",
              )}
              aria-pressed={role === r.value}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden">
        <MarkdownEditor
          markdown={prompt.content}
          onChange={setContent}
          isDark={isDark}
        />
      </div>

      <div className="flex items-center justify-between gap-2 border-t p-3">
        <span className="text-xs text-muted-foreground">
          {dirty ? "Unsaved changes" : "All changes saved"}
        </span>
        <Button
          size="sm"
          className="gap-1.5"
          disabled={!canSave}
          onClick={() => onSave({ title: title.trim(), content, role })}
        >
          <Save className="size-4" />
          {saving ? "Saving…" : "Save"}
        </Button>
      </div>
    </div>
  );
}
