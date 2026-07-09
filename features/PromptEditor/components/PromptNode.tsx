"use client";

/**
 * Custom React Flow node representing a single prompt.
 *
 * Auto-sizes to its content up to {@link NODE_MAX_WIDTH} (build spec), shows a
 * role badge + title header and a markdown preview of the content (clamped with
 * a fade so tall prompts stay compact — full text is edited in the right
 * panel). Left/right handles let nodes be wired into a combined chain.
 */
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { memo } from "react";

import { Markdown } from "@/components/customs/Markdown";
import { Badge } from "@/components/ui/badge";
import { NODE_MAX_WIDTH, NODE_MIN_WIDTH, getRoleMeta } from "@/constants/prompt-editor";
import { cn } from "@/lib/utils";
import type { PromptNodeData } from "@/types/prompt-editor";

function PromptNodeComponent({ data, selected }: NodeProps) {
  const { title, content, role, combined } = data as PromptNodeData;
  const roleMeta = getRoleMeta(role);

  return (
    <div
      style={{ maxWidth: NODE_MAX_WIDTH, minWidth: NODE_MIN_WIDTH }}
      className={cn(
        "group relative w-max rounded-[--radius-lg] border bg-card text-card-foreground shadow-sm",
        "transition-[border-color,box-shadow,transform] duration-[--motion-duration-fast] ease-[--motion-ease-standard]",
        "hover:shadow-md",
        selected
          ? "border-primary ring-2 ring-primary/30"
          : "border-border hover:border-primary/40",
        combined && !selected && "border-chart-2/50",
      )}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!left-[-6px]"
        aria-label="Connect input"
      />

      <div className="flex items-center gap-2 border-b px-3 py-2">
        <Badge
          variant="outline"
          className={cn("shrink-0 text-[10px] font-medium uppercase tracking-wide", roleMeta.badgeClass)}
        >
          {roleMeta.label}
        </Badge>
        <span className="truncate text-sm font-semibold">{title}</span>
      </div>

      <div className="relative max-h-[220px] overflow-hidden px-3 py-2">
        <Markdown className="pointer-events-none">
          {content || "_Empty prompt_"}
        </Markdown>
        {/* Fade mask hinting there is more content below. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-card to-transparent" />
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className="!right-[-6px]"
        aria-label="Connect output"
      />
    </div>
  );
}

export const PromptNode = memo(PromptNodeComponent);
