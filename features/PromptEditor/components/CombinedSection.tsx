"use client";

/**
 * Right panel · "Combined" section. A persistent viewer for the merged prompt
 * of all linked nodes — updates live as connections and prompt content change.
 * Shows the merged markdown, copy-to-clipboard, and a clear-links action.
 * Empty until at least two nodes are connected.
 */
import { Copy, GitMerge, Unlink } from "lucide-react";
import { useMemo } from "react";
import { toast } from "sonner";

import { Markdown } from "@/components/customs/Markdown";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useConnections } from "@/hooks/useConnections";
import { usePrompts } from "@/hooks/usePrompts";
import { combinePrompts } from "@/lib/prompt-graph";

import { SectionHeader } from "./PromptTabsSection";

export function CombinedSection({ projectId }: { projectId: string | null }) {
  const { prompts } = usePrompts(projectId);
  const { edges, clearAll } = useConnections(projectId);

  const combined = useMemo(
    () => combinePrompts(prompts, edges),
    [prompts, edges],
  );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(combined.text);
      toast.success("Combined prompt copied");
    } catch {
      toast.error("Copy failed");
    }
  };

  const clearLinks = () => {
    clearAll();
    toast.success("Connections cleared");
  };

  const hasLinks = edges.length > 0;

  return (
    <div className="flex h-full flex-col">
      <SectionHeader title="Combined">
        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            className="h-7 gap-1 px-2 text-muted-foreground"
            onClick={clearLinks}
            disabled={!hasLinks}
          >
            <Unlink className="size-4" />
            Clear
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 gap-1 px-2"
            onClick={copy}
            disabled={!combined.text}
          >
            <Copy className="size-4" />
            Copy
          </Button>
        </div>
      </SectionHeader>

      {hasLinks ? (
        <ScrollArea className="flex-1">
          <div className="px-4 py-4">
            <Markdown className="text-sm">{combined.text}</Markdown>
          </div>
        </ScrollArea>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
          <div className="flex size-11 items-center justify-center rounded-full bg-muted">
            <GitMerge className="size-5 text-muted-foreground" />
          </div>
          <p className="max-w-[220px] text-xs text-muted-foreground">
            Connect two nodes on the canvas (drag from one node&rsquo;s right
            handle to another&rsquo;s left) to merge their prompts here.
          </p>
        </div>
      )}
    </div>
  );
}
