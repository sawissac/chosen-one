"use client";

/**
 * Shared markdown renderer used for node previews, the combined-prompt view and
 * chat bubbles. GitHub-flavoured markdown; styling comes from the `.md-body`
 * rules in `styles/globals.css` (token-based, theme-aware). Links open safely
 * in a new tab.
 */
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { cn } from "@/lib/utils";

interface MarkdownProps {
  children: string;
  className?: string;
}

export function Markdown({ children, className }: MarkdownProps) {
  return (
    <div className={cn("md-body", className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ ...props }) => (
            <a {...props} target="_blank" rel="noreferrer noopener" />
          ),
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
