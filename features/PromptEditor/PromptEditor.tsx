"use client";

/**
 * Prompt Editor — orchestrator feature.
 *
 * Composes the three-panel workspace: the project list (left), the React Flow
 * canvas (center) and the inspector mini sidebar (right), inside a resizable
 * layout with a slim top bar. The selected project id flows down to the canvas
 * and inspector; each panel reads the rest of its state through the access
 * hooks in `hooks/`.
 */
import { Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { useProjects } from "@/hooks/useProjects";

import { FlowCanvas } from "./components/FlowCanvas";
import { InspectorPanel } from "./components/InspectorPanel";
import { ProjectPanel } from "./components/ProjectPanel";

export function PromptEditor() {
  const { selectedProject, selectedProjectId } = useProjects();

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <TopBar projectName={selectedProject?.name ?? null} />

      <ResizablePanelGroup orientation="horizontal" className="min-h-0 flex-1">
        <ResizablePanel defaultSize="18%" minSize="14%" maxSize="28%">
          <ProjectPanel />
        </ResizablePanel>

        <ResizableHandle withHandle />

        <ResizablePanel defaultSize="54%" minSize="30%">
          <FlowCanvas projectId={selectedProjectId} />
        </ResizablePanel>

        <ResizableHandle withHandle />

        <ResizablePanel defaultSize="28%" minSize="20%" maxSize="42%">
          <InspectorPanel projectId={selectedProjectId} />
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}

function TopBar({ projectName }: { projectName: string | null }) {
  return (
    <header className="flex h-12 shrink-0 items-center gap-3 border-b bg-card px-4">
      <div className="flex items-center gap-2">
        <div className="flex size-6 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <Sparkles className="size-3.5" />
        </div>
        <span className="text-sm font-semibold">Prompt Editor</span>
      </div>
      {projectName ? (
        <>
          <span className="text-muted-foreground">/</span>
          <Badge variant="secondary" className="font-medium">
            {projectName}
          </Badge>
        </>
      ) : null}
    </header>
  );
}
