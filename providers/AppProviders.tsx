"use client";

/**
 * Root client-provider composition, mounted once in `app/layout.tsx`.
 * Wraps the app in the Redux store and the shadcn tooltip provider (500ms
 * open delay per the interaction spec).
 */
import { TooltipProvider } from "@/components/ui/tooltip";
import { StoreProvider } from "@/providers/StoreProvider";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <StoreProvider>
      <TooltipProvider delayDuration={500}>{children}</TooltipProvider>
    </StoreProvider>
  );
}
