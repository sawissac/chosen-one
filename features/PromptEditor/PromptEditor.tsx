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
import {
  BadgeInfo,
  NotebookPen,
  UserCircle2,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import NiceAvatar, { genConfig } from "react-nice-avatar";
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  GroupImperativeHandle,
  LayoutChangedMeta,
  PanelImperativeHandle,
  PanelSize,
} from "react-resizable-panels";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { PANEL_IDS } from "@/constants/prompt-editor";
import { useProjects } from "@/hooks/useProjects";
import { useRestoreRightSection } from "@/hooks/usePromptEditor";
import {
  loadPanelLayout,
  savePanelLayout,
} from "@/lib/promptEditorPersistence";
import { useGetProfileQuery } from "@/stores/services/promptApi";

import { AboutDialog } from "./components/AboutDialog";
import { FlowCanvas } from "./components/FlowCanvas";
import { InspectorPanel } from "./components/InspectorPanel";
import { ProjectPanel } from "./components/ProjectPanel";
import { StatusIndicator } from "./components/StatusIndicator";

export function PromptEditor() {
  const { selectedProject, selectedProjectId } = useProjects();
  const { data: profile } = useGetProfileQuery();
  const panelRef = useRef<PanelImperativeHandle>(null);
  const groupRef = useRef<GroupImperativeHandle>(null);
  const hydratedRef = useRef(false);
  const [isCollapsed, setIsCollapsed] = useState(false);

  // Restore the persisted right-panel section (client-only, after mount).
  useRestoreRightSection();

  // Restore the persisted panel layout once on mount. Kept out of the initial
  // render so server and first client render stay identical (no hydration
  // mismatch); the saved widths are applied imperatively afterwards.
  useEffect(() => {
    const saved = loadPanelLayout();
    if (saved) groupRef.current?.setLayout(saved);
    hydratedRef.current = true;
  }, []);

  // Persist widths after any real layout change. Guarded by `hydratedRef` so
  // neither the initial mount nor the restore above clobbers the saved value.
  const handleLayoutChanged = useCallback(
    (_layout: unknown, _meta: LayoutChangedMeta) => {
      if (!hydratedRef.current) return;
      const current = groupRef.current?.getLayout();
      if (current) savePanelLayout(current);
    },
    [],
  );

  const handleToggleLeft = () => {
    const panel = panelRef.current;
    if (panel) {
      if (panel.isCollapsed()) {
        panel.resize("20%");
      } else {
        panel.collapse();
      }
    }
  };

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <TopBar
        projectName={selectedProject?.name ?? null}
        avatarSeed={profile?.avatarSeed ?? null}
        isLeftCollapsed={isCollapsed}
        onToggleLeft={handleToggleLeft}
      />

      <ResizablePanelGroup
        id="prompt-editor-panels"
        groupRef={groupRef}
        orientation="horizontal"
        className="min-h-0 flex-1"
        onLayoutChanged={handleLayoutChanged}
      >
        <ResizablePanel
          id={PANEL_IDS.left}
          panelRef={panelRef}
          defaultSize="20%"
          minSize="15%"
          maxSize="30%"
          collapsible={true}
          onResize={(size: PanelSize) => {
            setIsCollapsed(size.asPercentage === 0);
          }}
        >
          <ProjectPanel />
        </ResizablePanel>

        <ResizableHandle withHandle />

        <ResizablePanel id={PANEL_IDS.center} defaultSize="52%" minSize="30%">
          <FlowCanvas projectId={selectedProjectId} />
        </ResizablePanel>

        <ResizableHandle withHandle />

        <ResizablePanel
          id={PANEL_IDS.right}
          defaultSize="28%"
          minSize="20%"
          maxSize="60%"
        >
          <InspectorPanel projectId={selectedProjectId} />
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}

/**
 * Slim top bar: sidebar toggle, app identity, active project badge, live
 * service status dots (Postgres + Ollama), the About dialog trigger
 * (features + keyboard shortcuts) and the user avatar.
 */
function TopBar({
  projectName,
  avatarSeed,
  isLeftCollapsed,
  onToggleLeft,
}: {
  projectName: string | null;
  avatarSeed: string | null;
  isLeftCollapsed: boolean;
  onToggleLeft: () => void;
}) {
  const [aboutOpen, setAboutOpen] = useState(false);

  return (
    <header className="flex h-12 shrink-0 items-center gap-3 border-b bg-card px-3">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          className="size-8 text-muted-foreground hover:text-foreground"
          onClick={onToggleLeft}
          aria-label={isLeftCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {isLeftCollapsed ? (
            <PanelLeftOpen className="size-4" />
          ) : (
            <PanelLeftClose className="size-4" />
          )}
        </Button>
        <div className="flex size-6 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <NotebookPen className="size-3.5" />
        </div>
        <span className="text-sm font-semibold tracking-tight">
          Notebook Studio
        </span>
      </div>
      {projectName ? (
        <>
          <span className="text-muted-foreground">/</span>
          <Badge variant="secondary" className="font-medium">
            {projectName}
          </Badge>
        </>
      ) : null}

      {/* Service status + About + user avatar — right-aligned */}
      <div className="ml-auto flex items-center gap-2">
        <StatusIndicator />
        <Button
          variant="ghost"
          size="icon"
          className="size-8 text-muted-foreground hover:text-foreground"
          onClick={() => setAboutOpen(true)}
          aria-label="About Notebook Studio — features and keyboard shortcuts"
        >
          <BadgeInfo className="size-4" />
        </Button>
        <AboutDialog open={aboutOpen} onOpenChange={setAboutOpen} />
        {avatarSeed ? (
          <NiceAvatar
            style={{ width: 30, height: 30 }}
            className="rounded-full ring-2 ring-border"
            {...genConfig(avatarSeed)}
          />
        ) : (
          <UserCircle2 className="size-7 text-muted-foreground" />
        )}
      </div>
    </header>
  );
}
