"use client";

/**
 * ChatModelPicker — controlled provider + model selector for the chat providers
 * (Google / OpenRouter / Ollama).
 *
 * Models come from `/api/models` (the live list the chat panel uses), which
 * replaces the static `AI_MODELS` fallback with whatever each provider actually
 * serves. The OpenRouter list is long, so the model dropdown has a search box.
 *
 * Purely controlled: it owns no provider/model state, only the transient search
 * query. Switching provider emits a sensible default model for that provider so
 * the caller never has to hold a stale cross-provider pair.
 */
import { useMemo, useState } from "react";

import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AI_MODELS, DEFAULT_MODEL } from "@/constants/ai-models";
import { useGetAvailableModelsQuery } from "@/stores/services/promptApi";
import type { ChatProviderId } from "@/types/rag";

type ModelEntry = { label: string; value: string };
type ModelsByProvider = Record<ChatProviderId, ModelEntry[]>;

const PROVIDER_LABELS: Record<ChatProviderId, string> = {
  google: "Google",
  openrouter: "OpenRouter",
  ollama: "Ollama",
};

interface ChatModelPickerProps {
  projectId: string | null;
  provider: ChatProviderId;
  model: string;
  onChange: (next: { provider: ChatProviderId; model: string }) => void;
  disabled?: boolean;
  /** Prefix for the two `<Select>` ids so multiple pickers can share a page. */
  idPrefix?: string;
}

export function ChatModelPicker({
  projectId,
  provider,
  model,
  onChange,
  disabled,
  idPrefix = "chat-model",
}: ChatModelPickerProps) {
  const { data: modelsList = AI_MODELS } = useGetAvailableModelsQuery(projectId, {
    skip: !projectId,
  });
  const [searchQuery, setSearchQuery] = useState("");

  const handleProviderChange = (next: ChatProviderId) => {
    onChange({ provider: next, model: defaultModelFor(next, modelsList[next] ?? []) });
  };

  const filteredModels = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const result = {} as ModelsByProvider;
    (Object.keys(PROVIDER_LABELS) as ChatProviderId[]).forEach((p) => {
      const list = modelsList[p] ?? [];
      result[p] = query
        ? list.filter(
            // Keep the selected model mounted so Radix doesn't lose focus mid-search.
            (m) => m.value === model || m.label.toLowerCase().includes(query),
          )
        : list;
    });
    return result;
  }, [modelsList, searchQuery, model]);

  const hasResults = useMemo(
    () => Object.values(filteredModels).some((list) => list.length > 0),
    [filteredModels],
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-1.5">
        <Select
          value={provider}
          onValueChange={(v) => handleProviderChange(v as ChatProviderId)}
          disabled={disabled}
        >
          <SelectTrigger id={`${idPrefix}-provider`} className="h-9 text-sm" aria-label="Provider">
            <SelectValue placeholder="Provider" />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(PROVIDER_LABELS) as ChatProviderId[]).map((p) => (
              <SelectItem key={p} value={p}>
                {PROVIDER_LABELS[p]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-1.5">
        <Select
          value={model || undefined}
          onValueChange={(v) => onChange({ provider, model: v })}
          onOpenChange={(o) => {
            if (!o) setSearchQuery("");
          }}
          disabled={disabled}
        >
          <SelectTrigger id={`${idPrefix}-model`} className="h-9 text-sm" aria-label="Model">
            <SelectValue placeholder="Select a model" />
          </SelectTrigger>
          <SelectContent position="popper" className="w-[--radix-select-trigger-width]">
            <div
              className="sticky top-0 z-10 border-b bg-popover p-1.5"
              onClick={(e) => e.stopPropagation()}
            >
              <Input
                placeholder="Search models…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                className="h-7 text-xs"
              />
            </div>
            {!hasResults ? (
              <p className="p-4 text-center text-xs text-muted-foreground">No models found</p>
            ) : (
              (Object.keys(filteredModels) as ChatProviderId[]).map((p) => {
                const list = filteredModels[p];
                if (list.length === 0) return null;
                return (
                  <SelectGroup key={p}>
                    <SelectLabel className="bg-muted/20 px-2 py-1 text-[10px] font-semibold text-muted-foreground">
                      {PROVIDER_LABELS[p]}
                    </SelectLabel>
                    {list.map((m) => (
                      <SelectItem key={m.value} value={m.value}>
                        {m.label}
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
  );
}

/** First choice for a provider: its static default if served, else the first served model. */
export function defaultModelFor(provider: ChatProviderId, list: ModelEntry[]): string {
  const fallback = DEFAULT_MODEL[provider];
  if (fallback && list.some((m) => m.value === fallback)) return fallback;
  return list[0]?.value ?? fallback;
}
