"use client";

/**
 * Live service status dots for the top bar.
 *
 * Polls `GET /api/health` and shows one dot per backing service (Postgres,
 * Ollama). Green = reachable, red = down, pulsing gray = first probe still in
 * flight. Hovering a dot shows the service name, state and probe latency.
 * If the app server itself is unreachable (`isError`), both dots go red.
 */
import { Cpu, Database } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { HEALTH_POLL_INTERVAL_MS } from "@/constants/health";
import { cn } from "@/lib/utils";
import { useGetHealthQuery } from "@/stores/services/promptApi";
import type { ServiceHealthDTO } from "@/types/health";

export function StatusIndicator() {
  const { data, isError } = useGetHealthQuery(undefined, {
    pollingInterval: HEALTH_POLL_INTERVAL_MS,
    skipPollingIfUnfocused: true,
  });

  // Server unreachable — report every service down rather than stale-green.
  const down: ServiceHealthDTO = { ok: false, latencyMs: 0, error: "Unreachable" };
  const postgres = isError ? down : data?.postgres;
  const ollama = isError ? down : data?.ollama;

  return (
    <div
      className="flex items-center gap-1 rounded-full border bg-background px-2 py-1"
      aria-label="Service status"
    >
      <ServiceDot label="Postgres" icon={Database} health={postgres} />
      <ServiceDot label="Ollama" icon={Cpu} health={ollama} />
    </div>
  );
}

/** One service: icon + colored liveness dot, detail in a tooltip. */
function ServiceDot({
  label,
  icon: Icon,
  health,
}: {
  label: string;
  icon: LucideIcon;
  /** Undefined while the first probe is in flight. */
  health: ServiceHealthDTO | undefined;
}) {
  const state = health === undefined ? "checking" : health.ok ? "up" : "down";

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className="flex cursor-default items-center gap-1 px-1"
          aria-label={`${label}: ${state}`}
        >
          <Icon className="size-3.5 text-muted-foreground" />
          <span
            className={cn(
              "size-2 rounded-full",
              state === "up" && "bg-emerald-500",
              state === "down" && "bg-red-500",
              state === "checking" && "animate-pulse bg-muted-foreground/40",
            )}
          />
        </span>
      </TooltipTrigger>
      <TooltipContent side="bottom">
        {state === "checking" ? (
          <span>{label} — checking…</span>
        ) : state === "up" ? (
          <span>
            {label} — live ({health?.latencyMs}ms)
          </span>
        ) : (
          <span>
            {label} — down{health?.error ? `: ${health.error}` : ""}
          </span>
        )}
      </TooltipContent>
    </Tooltip>
  );
}
