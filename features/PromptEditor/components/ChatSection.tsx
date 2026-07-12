"use client";

/**
 * ChatSection — right-panel chat grounded on the combined prompt graph.
 *
 * Provider and model are selected via dropdowns. Available models are
 * populated from `constants/ai-models.ts`; switching provider auto-selects
 * the default model for that provider.
 *
 * The combined prompt (topologically sorted prompt graph) is injected as a
 * system message on every chat request via `/api/chat`.
 *
 * When Knowledge (RAG) is enabled, the server also embeds the latest user
 * message, retrieves the most similar knowledge-base chunks, and prepends them
 * to that system message. The chunks it used come back as `sources` and are
 * rendered under the reply; hovering one previews the chunk as rendered
 * markdown.
 *
 * Each assistant reply can be saved as a prompt node via `SavePromptDialog`.
 *
 * Responses are fetched as plain JSON (no streaming). A thinking animation
 * is displayed while the request is in-flight.
 */
import {
  Bot,
  BookmarkPlus,
  BookText,
  Eraser,
  SendHorizontal,
  User,
} from "lucide-react";
import { useEffect, useRef, useState, useMemo } from "react";
import { toast } from "sonner";
import NiceAvatar, { genConfig } from "react-nice-avatar";

import { Markdown } from "@/components/customs/Markdown";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useConnections } from "@/hooks/useConnections";
import { useDocuments } from "@/hooks/useDocuments";
import { usePrompts } from "@/hooks/usePrompts";
import { useProjects } from "@/hooks/useProjects";
import { combinePrompts } from "@/lib/prompt-graph";
import { AI_MODELS, DEFAULT_MODEL } from "@/constants/ai-models";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import {
  useGetAvailableModelsQuery,
  useGetProfileQuery,
} from "@/stores/services/promptApi";
import type { RetrievedChunkDTO } from "@/types/rag";

import { SavePromptDialog } from "./SavePromptDialog";
import { SectionHeader } from "./PromptTabsSection";

/** A single chat message stored locally. */
interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  /** Knowledge-base chunks the server injected to produce this reply. */
  sources?: RetrievedChunkDTO[];
  /** How long the model took to produce this reply (assistant messages only). */
  durationMs?: number;
}

/** Formats a millisecond duration as "8s" or "1m 12s" for display. */
function formatDuration(ms: number): string {
  const totalSeconds = Math.round(ms / 1000);
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m ${seconds}s`;
}

type Provider = "google" | "openrouter" | "ollama";

/**
 * Three animated dots that indicate the AI is thinking.
 * Uses CSS animation so it works with `prefers-reduced-motion`.
 */
function ThinkingDots() {
  return (
    <span className="thinking-dots" aria-label="Thinking…" role="status">
      <span />
      <span />
      <span />
    </span>
  );
}

/**
 * Live elapsed-time counter shown while a reply is in-flight, so the user can
 * see how long the model has been working (local models can take a minute).
 *
 * @param startedAt - Epoch ms when the request was sent.
 * @param typicalMs - Duration of the previous reply, shown as a rough estimate
 *   ("~50s expected") until the counter passes it. Omitted on the first send.
 */
function ElapsedTimer({
  startedAt,
  typicalMs,
}: {
  startedAt: number;
  typicalMs?: number;
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [startedAt]);

  const elapsed = Math.max(0, now - startedAt);
  const showEstimate = typicalMs !== undefined && elapsed < typicalMs;

  return (
    <span className="text-[10px] tabular-nums text-muted-foreground">
      {formatDuration(elapsed)}
      {showEstimate && ` · ~${formatDuration(typicalMs)} expected`}
    </span>
  );
}

/**
 * Attribution for a RAG-grounded reply: the knowledge-base chunks the server
 * injected into the system prompt, most similar first. Renders nothing when the
 * reply was not grounded (retrieval off, or no chunks matched).
 *
 * Chunk text is stored as raw markdown, so the hover preview renders it through
 * `Markdown` (inverted palette — the tooltip surface is `bg-foreground`) rather
 * than leaking `**` and `#` markers.
 */
function SourceList({ sources }: { sources?: RetrievedChunkDTO[] }) {
  if (!sources || sources.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-1 animate-in fade-in duration-[--motion-duration-fast]">
      <span className="text-[10px] text-muted-foreground">Sources:</span>
      {sources.map((chunk) => (
        <Tooltip key={chunk.id}>
          <TooltipTrigger asChild>
            <Badge variant="outline" className="cursor-default gap-1 text-[10px] font-normal">
              <BookText className="size-2.5" />
              <span className="max-w-32 truncate">{chunk.documentTitle}</span>
              <span className="font-mono text-muted-foreground">
                {chunk.similarity.toFixed(2)}
              </span>
            </Badge>
          </TooltipTrigger>
          <TooltipContent
            side="top"
            className="block max-h-72 max-w-80 overflow-y-auto py-2 text-left"
          >
            <Markdown className="md-body-invert">{chunk.content}</Markdown>
          </TooltipContent>
        </Tooltip>
      ))}
    </div>
  );
}

/**
 * "Save to prompt" affordance under an assistant reply.
 *
 * Hidden until the message row is hovered on a fine pointer (the `hover:` /
 * `group-hover:` variants are media-gated), always visible and 44px tall on a
 * coarse pointer, where there is no hover to reveal it. The trigger is wrapped
 * in a span so the tooltip still fires while the button is disabled.
 */
function SaveToPromptButton({
  disabled,
  hasProject,
  onClick,
}: {
  disabled: boolean;
  hasProject: boolean;
  onClick: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex w-fit">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={disabled}
            onClick={onClick}
            className={cn(
              "h-6 gap-1 px-1.5 text-[10px] text-muted-foreground opacity-0 active:scale-[0.98]",
              "transition-[opacity,transform] duration-[--motion-duration-fast] ease-[--motion-ease-standard]",
              "focus-visible:opacity-100 group-hover:opacity-100",
              "pointer-coarse:h-11 pointer-coarse:px-2 pointer-coarse:text-xs pointer-coarse:opacity-100",
            )}
          >
            <BookmarkPlus className="size-3 pointer-coarse:size-4" />
            Save to prompt
          </Button>
        </span>
      </TooltipTrigger>
      <TooltipContent side="bottom">
        {hasProject
          ? "Save this reply as a prompt node"
          : "Select a project first"}
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * Chat panel mounted inside the InspectorPanel.
 *
 * @param projectId - The currently active project (null when no project selected).
 */
export function ChatSection({ projectId }: { projectId: string | null }) {
  const { prompts } = usePrompts(projectId);
  const { edges } = useConnections(projectId);
  const { selectedProject, updateProject } = useProjects();
  const { hasKnowledgeBase, chunkCount } = useDocuments(projectId);
  const scrollBottomRef = useRef<HTMLDivElement>(null);

  const [provider, setProvider] = useState<Provider>("google");
  const [model, setModel] = useState<string>(DEFAULT_MODEL.google);
  /** When on (and the project has chunks), the server augments the system prompt. */
  const [useRag, setUseRag] = useState(true);

  const { data: modelsList = AI_MODELS } = useGetAvailableModelsQuery(projectId);
  const [searchQuery, setSearchQuery] = useState("");
  const { data: profile } = useGetProfileQuery();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  /** Epoch ms when the in-flight request was sent (null when idle). */
  const [requestStartedAt, setRequestStartedAt] = useState<number | null>(null);
  const [input, setInput] = useState("");
  /** Assistant reply currently being saved as a prompt (null = dialog closed). */
  const [savingMessage, setSavingMessage] = useState<ChatMessage | null>(null);

  // Sync state when selected project changes
  useEffect(() => {
    if (selectedProject) {
      const savedProvider = selectedProject.selectedProvider as Provider | null;
      const savedModel = selectedProject.selectedModel;

      if (savedProvider) {
        setProvider(savedProvider);
      } else {
        setProvider("google");
      }

      if (savedModel) {
        setModel(savedModel);
      } else {
        setModel(DEFAULT_MODEL[savedProvider || "google"]);
      }
    }
  }, [projectId, selectedProject?.selectedProvider, selectedProject?.selectedModel]);

  /** Auto-select the default model when the provider changes. */
  const handleProviderChange = (next: Provider) => {
    setProvider(next);
    const list = modelsList[next] || [];
    const defaultVal = DEFAULT_MODEL[next];
    const exists = list.some((m) => m.value === defaultVal);
    let nextModel = defaultVal;
    if (exists) {
      nextModel = defaultVal;
    } else if (list.length > 0) {
      nextModel = list[0].value;
    }
    setModel(nextModel);

    if (projectId) {
      updateProject({
        id: projectId,
        selectedProvider: next,
        selectedModel: nextModel,
      }).catch((err) => toast.error("Failed to save model selection"));
    }
  };

  /** Sync provider when model changes */
  const handleModelChange = (nextModel: string) => {
    const nextProvider = (Object.keys(modelsList) as Provider[]).find((p) =>
      modelsList[p]?.some((m) => m.value === nextModel)
    );
    if (nextProvider) {
      setProvider(nextProvider);
      setModel(nextModel);

      if (projectId) {
        updateProject({
          id: projectId,
          selectedProvider: nextProvider,
          selectedModel: nextModel,
        }).catch((err) => toast.error("Failed to save model selection"));
      }
    }
  };

  const filteredModels = useMemo(() => {
    if (!searchQuery.trim()) return modelsList;

    const query = searchQuery.toLowerCase().trim();
    const result: Record<Provider, { label: string; value: string }[]> = {
      google: [],
      openrouter: [],
      ollama: [],
    };

    (Object.keys(modelsList) as Provider[]).forEach((p) => {
      if (modelsList[p]) {
        result[p] = modelsList[p].filter(
          (m) =>
            m.value === model || // Always keep selected model in DOM to prevent Radix UI focus loss
            m.label.toLowerCase().includes(query) ||
            m.value.toLowerCase().includes(query) ||
            p.toLowerCase().includes(query)
        );
      }
    });

    return result;
  }, [modelsList, searchQuery, model]);

  const hasFilteredResults = useMemo(() => {
    return Object.values(filteredModels).some((list) => list.length > 0);
  }, [filteredModels]);

  const combined = useMemo(
    () => combinePrompts(prompts, edges),
    [prompts, edges],
  );

  const contextLabel = combined.text
    ? combined.ids.length === 1
      ? "Prompt"
      : "Combined Prompt"
    : "No prompt context";

  /** Retrieval only runs when the user wants it AND there is something to retrieve. */
  const ragActive = useRag && hasKnowledgeBase;

  /** Auto-scroll to bottom whenever messages update or loading state changes. */
  useEffect(() => {
    scrollBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, isLoading]);

  const resetChat = () => setMessages([]);

  /**
   * Sends the user's message to /api/chat and appends the full JSON response
   * as an assistant message. Displays a thinking animation while in-flight.
   */
  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userText = input.trim();
    setInput("");

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      text: userText,
    };

    setMessages((prev) => [...prev, userMessage]);
    setIsLoading(true);
    const startedAt = Date.now();
    setRequestStartedAt(startedAt);

    // Build the messages array the API expects (role + content pairs).
    const apiMessages = [...messages, userMessage].map((m) => ({
      role: m.role,
      content: m.text,
    }));

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: apiMessages,
          projectId,
          provider,
          model,
          context: combined.text || undefined,
          useRag: useRag && hasKnowledgeBase,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Chat request failed");
      }

      const assistantMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        text: data.text ?? "",
        sources: data.sources ?? [],
        durationMs: Date.now() - startedAt,
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err: any) {
      toast.error(err.message || "An error occurred");
    } finally {
      setIsLoading(false);
      setRequestStartedAt(null);
    }
  };

  /** Duration of the most recent reply — rough estimate for the next one. */
  const lastReplyDurationMs = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const duration = messages[i].durationMs;
      if (messages[i].role === "assistant" && duration !== undefined) {
        return duration;
      }
    }
    return undefined;
  }, [messages]);

  return (
    <div className="flex h-full flex-col">
      <SectionHeader title="Chat">
        <Button
          size="sm"
          variant="ghost"
          className="h-7 gap-1 px-2 text-muted-foreground"
          onClick={resetChat}
          disabled={messages.length === 0}
        >
          <Eraser className="size-4" />
          Clear
        </Button>
      </SectionHeader>

      {/* Context + provider/model selectors */}
      <div className="flex flex-col gap-2 border-b bg-muted/40 px-3 py-2">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-muted-foreground">Context:</span>
          <span className="truncate text-[11px] font-medium">{contextLabel}</span>

          {/* Knowledge-base retrieval toggle */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                size="sm"
                variant={ragActive ? "secondary" : "ghost"}
                aria-pressed={ragActive}
                disabled={!hasKnowledgeBase}
                onClick={() => setUseRag((previous) => !previous)}
                className={cn(
                  "ml-auto h-6 shrink-0 gap-1 px-1.5 text-[10px] transition-colors duration-[--motion-duration-fast]",
                  !ragActive && "text-muted-foreground",
                )}
              >
                <BookText className="size-3" />
                Knowledge
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              {hasKnowledgeBase
                ? ragActive
                  ? `Retrieving from ${chunkCount} ${chunkCount === 1 ? "chunk" : "chunks"}`
                  : "Knowledge retrieval off"
                : "Add a document in the Knowledge panel first"}
            </TooltipContent>
          </Tooltip>
        </div>

        {/* Provider selector */}
        <div className="flex gap-2">
          <Select
            value={provider}
            onValueChange={(v) => handleProviderChange(v as Provider)}
          >
            <SelectTrigger className="h-8 w-[120px] text-xs" aria-label="AI provider">
              <SelectValue placeholder="Provider" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="google">Google</SelectItem>
              <SelectItem value="openrouter">OpenRouter</SelectItem>
              <SelectItem value="ollama">Ollama</SelectItem>
            </SelectContent>
          </Select>

          {/* Model selector — options change based on chosen provider */}
          <Select
            value={model}
            onValueChange={handleModelChange}
            onOpenChange={(open) => {
              if (!open) setSearchQuery("");
            }}
          >
            <SelectTrigger className="h-8 flex-1 text-xs" aria-label="AI model">
              <SelectValue placeholder="Model" />
            </SelectTrigger>
            <SelectContent position="popper" className="w-[280px]">
              <div
                className="p-1.5 border-b sticky top-0 bg-popover z-10"
                onClick={(e) => e.stopPropagation()}
              >
                <Input
                  placeholder="Search models..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.stopPropagation()}
                  onKeyUp={(e) => e.stopPropagation()}
                  onKeyPress={(e) => e.stopPropagation()}
                  onPointerDown={(e) => e.stopPropagation()}
                  className="h-7 text-xs"
                />
              </div>
              {!hasFilteredResults ? (
                <p className="p-4 text-center text-xs text-muted-foreground">
                  No models found
                </p>
              ) : (
                (Object.keys(filteredModels) as Provider[]).map((p) => {
                  const list = filteredModels[p] || [];
                  if (list.length === 0) return null;
                  return (
                    <SelectGroup key={p}>
                      <SelectLabel className="capitalize font-semibold text-[10px] text-muted-foreground px-2 py-1 bg-muted/20">
                        {p === "google" ? "Google" : p === "openrouter" ? "OpenRouter" : "Ollama"}
                      </SelectLabel>
                      {list.map((m) => (
                        <SelectItem key={m.value} value={m.value}>
                          <span className="font-medium">{m.label}</span>
                          <span className="ml-1 text-[9px] text-muted-foreground uppercase bg-muted/60 px-1 py-0.2 rounded font-normal">
                            {p === "google" ? "Google" : p === "openrouter" ? "OpenRouter" : "Ollama"}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  );
                })
              )}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Message list — min-h-0 lets flex-1 shrink so content never overflows */}
      <ScrollArea className="flex-1 min-h-0">
        <div className="flex flex-col gap-3 p-3">
          {messages.length === 0 && !isLoading ? (
            <p className="px-2 py-10 text-center text-xs text-muted-foreground">
              Ask something about your prompt chain.
            </p>
          ) : (
            <>
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={cn(
                    "group flex gap-2 animate-in fade-in slide-in-from-bottom-1 duration-[--motion-duration-base]",
                    m.role === "user" ? "flex-row-reverse" : "flex-row",
                  )}
                >
                  {/* Avatar */}
                  <div
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-full overflow-hidden",
                      m.role === "user"
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    {m.role === "user" ? (
                      profile?.avatarSeed ? (
                        <NiceAvatar
                          style={{ width: 24, height: 24 }}
                          {...genConfig(profile.avatarSeed)}
                        />
                      ) : (
                        <User className="size-3.5" />
                      )
                    ) : (
                      profile?.aiAvatarSeed ? (
                        <NiceAvatar
                          style={{ width: 24, height: 24 }}
                          {...genConfig(profile.aiAvatarSeed)}
                        />
                      ) : (
                        <Bot className="size-3.5" />
                      )
                    )}
                  </div>

                  {/* Bubble */}
                  <div className="flex max-w-[85%] flex-col gap-1.5">
                    <div
                      className={cn(
                        "rounded-lg px-3 py-2 text-sm",
                        m.role === "user"
                          ? "bg-primary text-primary-foreground"
                          : "border bg-card",
                      )}
                    >
                      {m.role === "user" ? (
                        <span className="whitespace-pre-wrap break-words">{m.text}</span>
                      ) : (
                        <Markdown>{m.text}</Markdown>
                      )}
                    </div>
                    {m.role === "assistant" ? (
                      <div className="flex flex-col gap-1.5">
                        {m.durationMs !== undefined && (
                          <span className="px-1 text-[10px] tabular-nums text-muted-foreground">
                            Replied in {formatDuration(m.durationMs)}
                          </span>
                        )}
                        <SaveToPromptButton
                          disabled={!projectId || !m.text.trim()}
                          hasProject={projectId !== null}
                          onClick={() => setSavingMessage(m)}
                        />
                        <SourceList sources={m.sources} />
                      </div>
                    ) : null}
                  </div>
                </div>
              ))}

              {/* Thinking animation bubble */}
              {isLoading && (
                <div className="flex gap-2 animate-in fade-in slide-in-from-bottom-1 duration-[--motion-duration-base]">
                  <div className="flex size-6 shrink-0 items-center justify-center rounded-full overflow-hidden bg-muted text-muted-foreground">
                    {profile?.aiAvatarSeed ? (
                      <NiceAvatar
                        style={{ width: 24, height: 24 }}
                        {...genConfig(profile.aiAvatarSeed)}
                      />
                    ) : (
                      <Bot className="size-3.5" />
                    )}
                  </div>
                  <div className="flex max-w-[85%] items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm">
                    <ThinkingDots />
                    {requestStartedAt !== null && (
                      <ElapsedTimer
                        startedAt={requestStartedAt}
                        typicalMs={lastReplyDurationMs}
                      />
                    )}
                  </div>
                </div>
              )}
            </>
          )}
          <div ref={scrollBottomRef} />
        </div>
      </ScrollArea>

      {/* Input area */}
      <form
        className="flex items-end gap-2 border-t p-3"
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
      >
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          placeholder="Message…  (Enter to send)"
          rows={1}
          className="max-h-32 min-h-9 resize-none"
        />
        <Button
          type="submit"
          size="icon"
          className="size-9 shrink-0"
          disabled={!input.trim() || isLoading}
          aria-label="Send message"
        >
          <SendHorizontal className="size-4" />
        </Button>
      </form>

      {/* Radix unmounts the content on close, so the form re-seeds per reply. */}
      <SavePromptDialog
        open={savingMessage !== null}
        onOpenChange={(next) => !next && setSavingMessage(null)}
        projectId={projectId}
        initialContent={savingMessage?.text ?? ""}
      />
    </div>
  );
}
