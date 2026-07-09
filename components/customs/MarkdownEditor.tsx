"use client";

/**
 * Client-only MDXEditor entry point. MDXEditor cannot render on the server, so
 * it is dynamically imported with `ssr: false` and a skeleton fallback.
 */
import dynamic from "next/dynamic";

import { Skeleton } from "@/components/ui/skeleton";

export const MarkdownEditor = dynamic(
  () => import("@/components/customs/MarkdownEditorInner"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full flex-col gap-2 p-4">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-full w-full flex-1" />
      </div>
    ),
  },
);

export type { MarkdownEditorProps } from "@/components/customs/MarkdownEditorInner";
