"use client";

/**
 * Custom React Flow node representing a single prompt.
 *
 * Auto-sizes to its content up to {@link NODE_MAX_WIDTH} (build spec), shows a
 * role badge + title header and a markdown preview of the content (clamped with
 * a fade so tall prompts stay compact — full text is edited in the right
 * panel). Left/right handles let nodes be wired into a combined chain.
 *
 * Visual style is "glass": a heavily rounded card with a translucent,
 * backdrop-blurred/saturated surface so the canvas grid shows softly through.
 * The card never sets `overflow-hidden` because the connection handles are
 * positioned just outside its bounds and must not be clipped; the bottom fade
 * mask instead rounds its own corners to match the card radius.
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
        "group relative w-max rounded-[--radius-2xl] border text-card-foreground",
        // Glass surface: translucent card tint blurred + saturated over the canvas.
        "bg-card/70 backdrop-blur-md backdrop-saturate-150 supports-backdrop-filter:bg-card/60",
        "shadow-lg shadow-black/5 dark:shadow-black/30",
        "transition-[border-color,box-shadow,transform] duration-[--motion-duration-fast] ease-[--motion-ease-standard]",
        "hover:shadow-xl",
        selected
          ? "border-primary/60 ring-2 ring-primary/30"
          : "border-border/60 hover:border-primary/40",
        combined && !selected && "border-chart-2/50",
      )}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!left-[-6px]"
        aria-label="Connect input"
      />

      <div className="flex items-center gap-2 border-b border-border/50 px-3 py-2">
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
        {/* Fade mask hinting there is more content below. Rounds its own bottom
            corners since the card can't clip (handles overflow its bounds). */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 rounded-b-[--radius-2xl] bg-linear-to-t from-card/80 to-transparent" />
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
