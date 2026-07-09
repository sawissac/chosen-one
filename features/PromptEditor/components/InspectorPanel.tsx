"use client";

/**
 * Right panel: a mini sidebar. A slim icon rail on the right edge switches
 * between the sections (Prompts / Editor / Combined / Knowledge / Chat) and
 * hosts the theme toggle. All sections stay mounted (hidden when inactive) so
 * unsaved editor drafts and chat state survive switching.
 */
import {
  BookText,
  GitMerge,
  ListTree,
  MessagesSquare,
  Settings,
  SquarePen,
} from "lucide-react";
import { useState } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ThemeToggle } from "@/components/customs/ThemeToggle";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { RIGHT_SECTIONS } from "@/constants/prompt-editor";
import { usePromptEditor } from "@/hooks/usePromptEditor";
import { cn } from "@/lib/utils";
import type { RightSection } from "@/types/prompt-editor";

import { ChatSection } from "./ChatSection";
import { CombinedSection } from "./CombinedSection";
import { KnowledgePanel } from "./KnowledgePanel";
import { PromptEditorSection } from "./PromptEditorSection";
import { PromptTabsSection } from "./PromptTabsSection";
import { ApiKeysDialog } from "./ApiKeysDialog";
import { AvatarPickerDialog } from "./AvatarPickerDialog";
import { EmbeddingSettingsDialog } from "./EmbeddingSettingsDialog";

const SECTION_ICONS: Record<
  RightSection,
  React.ComponentType<{ className?: string }>
> = {
  tabs: ListTree,
  editor: SquarePen,
  combined: GitMerge,
  knowledge: BookText,
  chat: MessagesSquare,
};

export function InspectorPanel({ projectId }: { projectId: string | null }) {
  const { rightSection, setSection } = usePromptEditor();
  const [keysOpen, setKeysOpen] = useState(false);
  const [keysScope, setKeysScope] = useState<"global" | "project">("global");
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [embeddingOpen, setEmbeddingOpen] = useState(false);

  const openKeys = (scope: "global" | "project") => {
    setKeysScope(scope);
    setKeysOpen(true);
  };

  return (
    <div className="flex h-full bg-card">
      <div className="relative min-w-0 flex-1">
        <Pane active={rightSection === "tabs"}>
          <PromptTabsSection projectId={projectId} />
        </Pane>
        <Pane active={rightSection === "editor"}>
          <PromptEditorSection projectId={projectId} />
        </Pane>
        <Pane active={rightSection === "combined"}>
          <CombinedSection projectId={projectId} />
        </Pane>
        <Pane active={rightSection === "knowledge"}>
          <KnowledgePanel projectId={projectId} />
        </Pane>
        <Pane active={rightSection === "chat"}>
          <ChatSection projectId={projectId} />
        </Pane>
      </div>

      <nav
        aria-label="Inspector sections"
        className="flex w-12 shrink-0 flex-col items-center gap-1 border-l bg-sidebar py-2"
      >
        {RIGHT_SECTIONS.map((section) => {
          const Icon = SECTION_ICONS[section.value];
          const active = rightSection === section.value;
          return (
            <Tooltip key={section.value}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => setSection(section.value)}
                  aria-label={section.label}
                  aria-pressed={active}
                  className={cn(
                    "relative flex size-9 items-center justify-center rounded-md transition-colors duration-[--motion-duration-fast] ease-[--motion-ease-standard] active:scale-[0.96]",
                    active
                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                      : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                  )}
                >
                  <Icon className="size-4.5" />
                  {active ? (
                    <span className="absolute -right-2 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-primary" />
                  ) : null}
                </button>
              </TooltipTrigger>
              <TooltipContent side="left">{section.hint}</TooltipContent>
            </Tooltip>
          );
        })}

        <div className="mt-auto flex flex-col items-center gap-1">
          <Separator className="my-1 w-6" />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="Settings"
                className="relative flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
              >
                <Settings className="size-4.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="left" align="end" className="w-48">
              <DropdownMenuItem onClick={() => openKeys("global")}>
                Global API Keys
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!projectId}
                onClick={() => openKeys("project")}
              >
                Project API Keys
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!projectId}
                onClick={() => setEmbeddingOpen(true)}
              >
                Embedding Settings
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setAvatarOpen(true)}>
                Avatar
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <ThemeToggle />
        </div>
      </nav>

      <ApiKeysDialog
        open={keysOpen}
        onOpenChange={setKeysOpen}
        scope={keysScope}
        projectId={projectId ?? undefined}
      />
      <AvatarPickerDialog open={avatarOpen} onOpenChange={setAvatarOpen} />
      <EmbeddingSettingsDialog
        open={embeddingOpen}
        onOpenChange={setEmbeddingOpen}
        projectId={projectId}
      />
    </div>
  );
}

/** Absolutely-positioned section container; hidden (but mounted) when inactive. */
function Pane({
  active,
  children,
}: {
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "absolute inset-0",
        active
          ? "animate-in fade-in duration-[--motion-duration-base]"
          : "hidden",
      )}
    >
      {children}
    </div>
  );
}
