"use client";

/**
 * Center panel: the React Flow canvas.
 *
 * Nodes are derived from the project's prompts and positioned by their
 * persisted `posX`/`posY`; dragging a node saves its new position. Wiring one
 * node's output handle to another's input persists a connection (and reveals
 * the right-panel Combined viewer). Deleting an edge removes the connection.
 *
 * Render order is staged per the spec: prompt nodes render first (from the
 * prompts query); connections render afterwards, once nodes exist and the
 * (separate) connections query resolves.
 */
import "@xyflow/react/dist/style.css";

import {
  Background,
  BackgroundVariant,
  type Connection,
  Controls,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
} from "@xyflow/react";
import { FileText, Plus } from "lucide-react";
import { useCallback, useEffect, useMemo } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { NEW_PROMPT_TEMPLATE } from "@/constants/prompt-editor";
import { useConnections } from "@/hooks/useConnections";
import { usePromptEditor } from "@/hooks/usePromptEditor";
import { usePrompts } from "@/hooks/usePrompts";
import { useTheme } from "@/hooks/useTheme";
import { gridPosition } from "@/lib/prompt-graph";
import type { PromptNodeData } from "@/types/prompt-editor";

import { PromptNode } from "./PromptNode";

const nodeTypes = { prompt: PromptNode };

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function FlowCanvas({ projectId }: { projectId: string | null }) {
  return (
    <ReactFlowProvider>
      <FlowCanvasInner projectId={projectId} />
    </ReactFlowProvider>
  );
}

function FlowCanvasInner({ projectId }: { projectId: string | null }) {
  const { prompts, createPrompt, updatePosition, deletePrompt, isCreating } =
    usePrompts(projectId);
  const { edges, connect, disconnect } = useConnections(projectId);
  const editor = usePromptEditor();
  const { isDark } = useTheme();
  const rf = useReactFlow();

  const [rfNodes, setRfNodes, onNodesChange] =
    useNodesState<Node<PromptNodeData>>([]);
  const [rfEdges, setRfEdges, onEdgesChange] = useEdgesState<Edge>([]);

  // Nodes that participate in a connection (for a subtle accent border).
  const edgeMembers = useMemo(() => {
    const s = new Set<string>();
    edges.forEach((e) => {
      s.add(e.source);
      s.add(e.target);
    });
    return s;
  }, [edges]);

  // 1) Render prompt nodes from their persisted positions.
  useEffect(() => {
    setRfNodes(
      prompts.map((p, i) => ({
        id: p.id,
        type: "prompt",
        position:
          p.posX || p.posY ? { x: p.posX, y: p.posY } : gridPosition(i),
        data: {
          promptId: p.id,
          title: p.title,
          content: p.content,
          role: p.role,
          combined: edgeMembers.has(p.id),
        },
        selected: p.id === editor.activeTabId,
      })),
    );
  }, [prompts, editor.activeTabId, edgeMembers, setRfNodes]);

  // 2) Render connections afterwards — only once nodes exist.
  useEffect(() => {
    if (prompts.length === 0) {
      setRfEdges([]);
      return;
    }
    setRfEdges(
      edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        animated: true,
      })),
    );
  }, [edges, prompts.length, setRfEdges]);

  // Pan/zoom to the prompt whose tab just became active.
  useEffect(() => {
    const id = editor.activeTabId;
    if (!id || !rf.getNode(id)) return;
    rf.fitView({
      nodes: [{ id }],
      duration: prefersReducedMotion() ? 0 : 300,
      maxZoom: 1.1,
      padding: 0.4,
    });
  }, [editor.activeTabId, rf]);

  const onConnect = useCallback(
    (c: Connection) => {
      if (c.source && c.target) connect(c.source, c.target);
    },
    [connect],
  );

  // Apply canvas node changes locally, then persist deletions (Backspace/Delete
  // on a selected node) to the db. Without this the node only vanished from the
  // canvas and reappeared on reload.
  const onNodesChangeHandler = useCallback(
    (changes: NodeChange<Node<PromptNodeData>>[]) => {
      onNodesChange(changes);
      changes.forEach((ch) => {
        if (ch.type === "remove") {
          deletePrompt(ch.id).catch(() => toast.error("Could not delete prompt"));
        }
      });
    },
    [onNodesChange, deletePrompt],
  );

  const onEdgesChangeHandler = useCallback(
    (changes: EdgeChange[]) => {
      onEdgesChange(changes);
      changes.forEach((ch) => {
        if (ch.type === "remove") disconnect(ch.id);
      });
    },
    [onEdgesChange, disconnect],
  );

  const handleAddPrompt = async () => {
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

  return (
    <div className="relative h-full">
      {!projectId ? (
        <CanvasEmpty
          title="No project selected"
          message="Choose a project on the left, or create one to start."
        />
      ) : (
        <>
          <ReactFlow
            nodes={rfNodes}
            edges={rfEdges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChangeHandler}
            onEdgesChange={onEdgesChangeHandler}
            onConnect={onConnect}
            onNodeClick={(_, node) => editor.openTab(node.id)}
            onNodeDragStop={(_, node) =>
              updatePosition(node.id, node.position.x, node.position.y)
            }
            onPaneClick={() => editor.setActive(null)}
            colorMode={isDark ? "dark" : "light"}
            fitView
            minZoom={0.2}
            proOptions={{ hideAttribution: true }}
          >
            <Background variant={BackgroundVariant.Dots} gap={22} size={1} />
            <Controls showInteractive={false} position="bottom-left" />
          </ReactFlow>

          <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-end p-3">
            <Button
              size="sm"
              className="pointer-events-auto gap-1.5 shadow-md active:scale-[0.98]"
              onClick={handleAddPrompt}
              disabled={isCreating}
            >
              <Plus className="size-4" />
              Add prompt
            </Button>
          </div>

          {prompts.length === 0 ? (
            <CanvasEmpty
              title="No prompts yet"
              message="Add your first prompt to place a node on the canvas."
              action={
                <Button
                  onClick={handleAddPrompt}
                  disabled={isCreating}
                  className="gap-1.5"
                >
                  <Plus className="size-4" />
                  Add prompt
                </Button>
              }
            />
          ) : null}
        </>
      )}
    </div>
  );
}

function CanvasEmpty({
  title,
  message,
  action,
}: {
  title: string;
  message: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
      <div className="pointer-events-auto flex max-w-xs flex-col items-center gap-3 text-center">
        <div className="flex size-12 items-center justify-center rounded-full bg-muted">
          <FileText className="size-5 text-muted-foreground" />
        </div>
        <div>
          <p className="text-sm font-medium">{title}</p>
          <p className="text-xs text-muted-foreground">{message}</p>
        </div>
        {action}
      </div>
    </div>
  );
}
