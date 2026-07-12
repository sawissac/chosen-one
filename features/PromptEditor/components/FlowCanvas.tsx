"use client";

/**
 * Center panel: the React Flow canvas.
 *
 * Nodes are derived from the project's prompts and positioned by their
 * persisted `posX`/`posY`; dragging a node saves its new position. Wiring one
 * node's output handle to another's input persists a connection (and reveals
 * the right-panel Combined viewer). Deleting an edge removes the connection.
 *
 * Multi-select: the toolbar's Select tool makes plain drag draw a selection
 * box (pan moves to middle/right button + scroll); with the Move tool, drag
 * pans and shift-drag box-selects. Partial overlap selects; ⌘/Ctrl-click
 * toggles nodes in and out. Dragging a selection moves the whole group (all
 * positions persist); Backspace deletes it behind one confirm. With 2+ nodes
 * selected the toolbar grows align actions (row / column). New nodes spawn at
 * the viewport center, cascading if the spot is taken.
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
  SelectionMode,
  useEdgesState,
  useNodesState,
  useReactFlow,
} from "@xyflow/react";
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  BoxSelect,
  FileText,
  Hand,
  Plus,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { NEW_PROMPT_TEMPLATE, NODE_MAX_WIDTH } from "@/constants/prompt-editor";
import { useConnections } from "@/hooks/useConnections";
import { usePromptEditor } from "@/hooks/usePromptEditor";
import { usePrompts } from "@/hooks/usePrompts";
import { useTheme } from "@/hooks/useTheme";
import { gridPosition } from "@/lib/prompt-graph";
import { cn } from "@/lib/utils";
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

/** Canvas pointer tool: drag pans (move) or drag draws a selection box (select). */
type CanvasTool = "move" | "select";

/** Space between nodes when the align actions lay them out as a row/column. */
const ALIGN_GAP = 100;

function FlowCanvasInner({ projectId }: { projectId: string | null }) {
  const { prompts, createPrompt, updatePosition, deletePrompt, isCreating } =
    usePrompts(projectId);
  const [tool, setTool] = useState<CanvasTool>("move");
  const containerRef = useRef<HTMLDivElement>(null);

  // Holding Shift switches to the select tool so the toolbar mirrors React
  // Flow's shift-box behavior; releasing restores move. Only reverts what the
  // key itself activated — a manually chosen select tool stays put.
  const shiftOverride = useRef(false);
  useEffect(() => {
    const isTyping = (target: EventTarget | null) =>
      target instanceof HTMLElement &&
      Boolean(target.closest("input, textarea, [contenteditable=true]"));

    const restore = () => {
      if (!shiftOverride.current) return;
      shiftOverride.current = false;
      setTool("move");
    };
    const down = (event: KeyboardEvent) => {
      if (event.key !== "Shift" || event.repeat || isTyping(event.target)) return;
      setTool((prev) => {
        if (prev !== "move") return prev;
        shiftOverride.current = true;
        return "select";
      });
    };
    const up = (event: KeyboardEvent) => {
      if (event.key === "Shift") restore();
    };

    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    // Keyup never arrives if focus leaves the window mid-hold.
    window.addEventListener("blur", restore);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", restore);
    };
  }, []);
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

  // 1) Render prompt nodes from their persisted positions. A live
  // multi-selection (2+ nodes via shift-box or ⌘/Ctrl-click) survives list
  // refreshes; otherwise the selection ring follows the active tab.
  useEffect(() => {
    setRfNodes((prev) => {
      const selectedIds = new Set(
        prev.filter((n) => n.selected).map((n) => n.id),
      );
      const keepSelection = selectedIds.size > 1;
      return prompts.map((p, i) => ({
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
        selected: keepSelection
          ? selectedIds.has(p.id)
          : p.id === editor.activeTabId,
      }));
    });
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

  /** Selected node count drives the toolbar's align buttons. */
  const selectedCount = rfNodes.filter((n) => n.selected).length;

  /**
   * Lay the selected nodes out as a row or a column: packed node after node
   * with a fixed gap (no overlaps, whatever their sizes), centers aligned on
   * the cross axis. Order follows current positions along the axis, and the
   * layout starts where the first node already is, so the group stays put.
   * Uses measured node sizes; new positions persist like a drag would.
   */
  const alignSelection = useCallback(
    (axis: "row" | "column") => {
      const selected = rfNodes.filter((n) => n.selected);
      if (selected.length < 2) return;

      const width = (n: Node<PromptNodeData>) =>
        n.measured?.width ?? NODE_MAX_WIDTH;
      const height = (n: Node<PromptNodeData>) => n.measured?.height ?? 160;

      // Keep reading order: sort by current position along the layout axis.
      const ordered = [...selected].sort((a, b) =>
        axis === "row" ? a.position.x - b.position.x : a.position.y - b.position.y,
      );

      // Cross axis: align every node's center on the mean of the centers.
      const crossCenter =
        ordered.reduce(
          (sum, n) =>
            sum +
            (axis === "row"
              ? n.position.y + height(n) / 2
              : n.position.x + width(n) / 2),
          0,
        ) / ordered.length;

      const moved = new Map<string, { x: number; y: number }>();
      let cursor =
        axis === "row" ? ordered[0].position.x : ordered[0].position.y;
      for (const n of ordered) {
        moved.set(
          n.id,
          axis === "row"
            ? { x: cursor, y: crossCenter - height(n) / 2 }
            : { x: crossCenter - width(n) / 2, y: cursor },
        );
        cursor += (axis === "row" ? width(n) : height(n)) + ALIGN_GAP;
      }

      setRfNodes((prev) =>
        prev.map((n) =>
          moved.has(n.id) ? { ...n, position: moved.get(n.id)! } : n,
        ),
      );
      moved.forEach((pos, id) => updatePosition(id, pos.x, pos.y));
    },
    [rfNodes, setRfNodes, updatePosition],
  );

  /**
   * Pending node deletion awaiting the user's answer in the confirm dialog.
   * `resolve` settles the promise `onBeforeDelete` handed to React Flow.
   */
  const [pendingDelete, setPendingDelete] = useState<{
    titles: string[];
    resolve: (confirmed: boolean) => void;
  } | null>(null);

  /** Settles the confirm dialog: React Flow proceeds (true) or aborts (false). */
  const answerDelete = useCallback(
    (confirmed: boolean) => {
      pendingDelete?.resolve(confirmed);
      setPendingDelete(null);
    },
    [pendingDelete],
  );

  // Gate Backspace/Delete: node deletions wait for the confirm dialog (which
  // also holds back the connected edges React Flow would remove alongside).
  // Edge-only deletions pass through — re-linking is one drag, no confirm.
  const onBeforeDelete = useCallback(
    async ({ nodes }: { nodes: Node<PromptNodeData>[]; edges: Edge[] }) => {
      if (nodes.length === 0) return true;
      return new Promise<boolean>((resolve) => {
        setPendingDelete({ titles: nodes.map((n) => n.data.title), resolve });
      });
    },
    [],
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

  /**
   * Spawn position for a new node: the center of the current viewport, so the
   * node always appears in view instead of at an unrelated grid slot. Nudged
   * diagonally while another node already sits on the spot, so repeated adds
   * cascade visibly instead of stacking. Grid fallback covers the unmounted case.
   */
  const spawnPosition = () => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return gridPosition(prompts.length);
    const center = rf.screenToFlowPosition({
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    });
    let pos = { x: center.x - NODE_MAX_WIDTH / 2, y: center.y - 60 };
    while (
      prompts.some(
        (p) => Math.abs(p.posX - pos.x) < 24 && Math.abs(p.posY - pos.y) < 24,
      )
    ) {
      pos = { x: pos.x + 32, y: pos.y + 32 };
    }
    return pos;
  };

  const handleAddPrompt = async () => {
    if (!projectId) return;
    const pos = spawnPosition();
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
    <div ref={containerRef} className="relative h-full">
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
            onBeforeDelete={onBeforeDelete}
            onNodeClick={(event, node) => {
              // Modified clicks build a multi-selection — don't steal them
              // by switching tabs.
              if (event.ctrlKey || event.metaKey || event.shiftKey) return;
              editor.openTab(node.id);
            }}
            onNodeDragStop={(_, __, nodes) =>
              // Dragging a selection moves every selected node — persist all.
              nodes.forEach((n) =>
                updatePosition(n.id, n.position.x, n.position.y),
              )
            }
            onSelectionDragStop={(_, nodes) =>
              nodes.forEach((n) =>
                updatePosition(n.id, n.position.x, n.position.y),
              )
            }
            onPaneClick={() => editor.setActive(null)}
            colorMode={isDark ? "dark" : "light"}
            selectionMode={SelectionMode.Partial}
            // Select tool: drag draws the selection box, pan moves to
            // middle/right button + scroll. Move tool: drag pans (default);
            // shift-drag still box-selects.
            selectionOnDrag={tool === "select"}
            panOnDrag={tool === "move" ? true : [1, 2]}
            panOnScroll={tool === "select"}
            fitView
            minZoom={0.2}
            proOptions={{ hideAttribution: true }}
          >
            <Background variant={BackgroundVariant.Dots} gap={22} size={1} />
            <Controls showInteractive={false} position="bottom-left" />
          </ReactFlow>

          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-end p-3">
            {/* Canvas toolbar: move/select tool switcher + add prompt. */}
            <div className="pointer-events-auto flex items-center gap-0.5 rounded-full border bg-card p-1 shadow-md">
              <ToolButton
                active={tool === "move"}
                onClick={() => setTool("move")}
                label="Move — drag pans the canvas"
              >
                <Hand className="size-3.5" />
              </ToolButton>
              <ToolButton
                active={tool === "select"}
                onClick={() => setTool("select")}
                label="Select — drag draws a selection box"
              >
                <BoxSelect className="size-3.5" />
              </ToolButton>
              {selectedCount >= 2 ? (
                <div className="flex items-center gap-0.5 animate-in fade-in duration-[--motion-duration-fast]">
                  <div className="mx-0.5 h-4 w-px bg-border" />
                  <ToolButton
                    onClick={() => alignSelection("row")}
                    label={`Align ${selectedCount} nodes in a row`}
                  >
                    <AlignCenterHorizontal className="size-3.5" />
                  </ToolButton>
                  <ToolButton
                    onClick={() => alignSelection("column")}
                    label={`Align ${selectedCount} nodes in a column`}
                  >
                    <AlignCenterVertical className="size-3.5" />
                  </ToolButton>
                </div>
              ) : null}
              <div className="mx-0.5 h-4 w-px bg-border" />
              <ToolButton
                onClick={handleAddPrompt}
                label="Add prompt"
                disabled={isCreating}
              >
                <Plus className="size-3.5" />
              </ToolButton>
            </div>
          </div>

          {prompts.length === 0 ? (
            <CanvasEmpty
              title="No prompts yet"
              message="Add your first prompt to place a node on the canvas."
              action={
                <Button
                  onClick={handleAddPrompt}
                  disabled={isCreating}
                  className="group gap-2 rounded-full pl-2 pr-4 shadow-sm active:scale-[0.98]"
                >
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-foreground/15 transition-colors duration-[--motion-duration-fast] ease-[--motion-ease-standard] group-hover:bg-primary-foreground/30">
                    <Plus className="size-4" />
                  </span>
                  Add prompt
                </Button>
              }
            />
          ) : null}

          {/* Confirm node deletion (Backspace/Delete on the canvas) */}
          <AlertDialog
            open={pendingDelete !== null}
            onOpenChange={(open) => !open && answerDelete(false)}
          >
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {pendingDelete && pendingDelete.titles.length > 1
                    ? `Delete ${pendingDelete.titles.length} prompts?`
                    : `Delete “${pendingDelete?.titles[0] ?? ""}”?`}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  This permanently removes the{" "}
                  {pendingDelete && pendingDelete.titles.length > 1
                    ? "prompts and their nodes"
                    : "prompt and its node"}{" "}
                  along with any connections. This cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => answerDelete(true)}
                  className="bg-destructive text-white hover:bg-destructive/90"
                >
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      )}
    </div>
  );
}

/**
 * One button of the canvas toolbar, with a tooltip. Pass `active` for toggle
 * segments (pressed state); omit it for plain actions like "add prompt".
 */
function ToolButton({
  active,
  onClick,
  label,
  disabled,
  children,
}: {
  active?: boolean;
  onClick: () => void;
  label: string;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          size="icon"
          variant="ghost"
          className={cn(
            "size-7 rounded-full transition-colors duration-[--motion-duration-fast] ease-[--motion-ease-standard] active:scale-[0.96]",
            active
              ? "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
              : "text-muted-foreground",
          )}
          onClick={onClick}
          disabled={disabled}
          aria-pressed={active}
          aria-label={label}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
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
