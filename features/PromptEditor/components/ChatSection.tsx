"use client";

/**
 * Right panel · "Chat" section. A conversation grounded on the currently active
 * prompt (or the combined chain). The assistant reply is a local stub — it
 * echoes context so the UI is fully interactive; wire it to a real model
 * endpoint later. Transcript lives in the editor slice (client-only).
 */
import { Bot, Eraser, SendHorizontal, User } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Markdown } from "@/components/customs/Markdown";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { usePromptEditor } from "@/hooks/usePromptEditor";
import { usePrompts } from "@/hooks/usePrompts";
import { cn } from "@/lib/utils";

import { SectionHeader } from "./PromptTabsSection";

/** Build a deterministic stub reply that reflects the grounded context. */
function stubReply(message: string, context: string): string {
  const preview = context
    ? context.slice(0, 220) + (context.length > 220 ? "…" : "")
    : "_No prompt is currently in focus._";
  return `Here's a draft response using your prompt context:\n\n> ${preview}\n\n**You asked:** ${message}\n\n_(This is a local preview reply — connect a model to make it live.)_`;
}

export function ChatSection({ projectId }: { projectId: string | null }) {
  const { chatMessages, sendChat, resetChat, activeTabId } = usePromptEditor();
  const { prompts } = usePrompts(projectId);
  const [input, setInput] = useState("");
  const scrollBottomRef = useRef<HTMLDivElement>(null);

  const activePrompt = activeTabId
    ? (prompts.find((p) => p.id === activeTabId) ?? null)
    : null;
  const contextLabel = activePrompt?.title ?? "No prompt selected";

  useEffect(() => {
    scrollBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages.length]);

  const send = () => {
    const text = input.trim();
    if (!text) return;

    const now = new Date().toISOString();
    const context = activePrompt?.content ?? "";

    sendChat({
      id: crypto.randomUUID(),
      author: "user",
      content: text,
      createdAt: now,
    });
    sendChat({
      id: crypto.randomUUID(),
      author: "assistant",
      content: stubReply(text, context),
      createdAt: new Date().toISOString(),
    });
    setInput("");
  };

  return (
    <div className="flex h-full flex-col">
      <SectionHeader title="Chat">
        <Button
          size="sm"
          variant="ghost"
          className="h-7 gap-1 px-2 text-muted-foreground"
          onClick={resetChat}
          disabled={chatMessages.length === 0}
        >
          <Eraser className="size-4" />
          Clear
        </Button>
      </SectionHeader>

      <div className="flex items-center gap-1.5 border-b bg-muted/40 px-3 py-1.5">
        <span className="text-[11px] text-muted-foreground">Context:</span>
        <span className="truncate text-[11px] font-medium">{contextLabel}</span>
      </div>

      <ScrollArea className="flex-1">
        <div className="flex flex-col gap-3 p-3">
          {chatMessages.length === 0 ? (
            <p className="px-2 py-10 text-center text-xs text-muted-foreground">
              Ask something about the selected prompt to preview a response.
            </p>
          ) : (
            chatMessages.map((m) => (
              <div
                key={m.id}
                className={cn(
                  "flex gap-2 animate-in fade-in slide-in-from-bottom-1 duration-[--motion-duration-base]",
                  m.author === "user" ? "flex-row-reverse" : "flex-row",
                )}
              >
                <div
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full",
                    m.author === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  {m.author === "user" ? (
                    <User className="size-3.5" />
                  ) : (
                    <Bot className="size-3.5" />
                  )}
                </div>
                <div
                  className={cn(
                    "max-w-[85%] rounded-lg px-3 py-2 text-sm",
                    m.author === "user"
                      ? "bg-primary text-primary-foreground"
                      : "border bg-card",
                  )}
                >
                  {m.author === "user" ? (
                    <span className="whitespace-pre-wrap break-words">
                      {m.content}
                    </span>
                  ) : (
                    <Markdown>{m.content}</Markdown>
                  )}
                </div>
              </div>
            ))
          )}
          <div ref={scrollBottomRef} />
        </div>
      </ScrollArea>

      <div className="flex items-end gap-2 border-t p-3">
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          placeholder="Message…  (Enter to send)"
          rows={1}
          className="max-h-32 min-h-9 resize-none"
        />
        <Button
          size="icon"
          className="size-9 shrink-0"
          onClick={send}
          disabled={!input.trim()}
          aria-label="Send message"
        >
          <SendHorizontal className="size-4" />
        </Button>
      </div>
    </div>
  );
}
