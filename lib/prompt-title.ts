/**
 * Title derivation for prompts created from free-form text (e.g. saving an
 * assistant chat reply as a prompt node).
 *
 * Pure string helper — no React, no Redux, no I/O.
 */

import { PROMPT_TITLE_MAX_LENGTH } from "@/constants/prompt-editor";

/** Markdown decorations stripped from a candidate title line. */
const MARKDOWN_NOISE = [
  /^\s{0,3}#{1,6}\s+/, // heading markers
  /^\s{0,3}[-*+]\s+/, // bullet markers
  /^\s{0,3}>\s+/, // blockquote markers
  /^\s{0,3}\d+\.\s+/, // ordered-list markers
];

/**
 * Turns a markdown link/image into its label: `[text](url)` → `text`.
 * Applied repeatedly so nested-looking text collapses in one pass.
 */
function unwrapLinks(line: string): string {
  return line.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1");
}

/** Removes emphasis, inline code and strikethrough markers, keeping their text. */
function stripInlineMarks(line: string): string {
  return line
    .replace(/`+/g, "")
    .replace(/(\*\*|__)(.*?)\1/g, "$2")
    .replace(/(\*|_)(.*?)\1/g, "$2")
    .replace(/~~(.*?)~~/g, "$1");
}

/**
 * Truncates on a word boundary and appends an ellipsis, so a title never cuts
 * mid-word. Returns the input untouched when it already fits.
 */
function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  // Only respect the word boundary if it isn't a hard cut near the start.
  const body = lastSpace > max * 0.5 ? cut.slice(0, lastSpace) : cut;
  return `${body.trimEnd()}…`;
}

/**
 * Derives a short, human-readable prompt title from a block of markdown.
 *
 * Takes the first line that carries words, strips its markdown decoration, and
 * truncates it to {@link PROMPT_TITLE_MAX_LENGTH} on a word boundary. Falls
 * back when the text is empty or purely decorative (e.g. a lone code fence).
 *
 * @param text - Raw markdown, typically an assistant chat reply.
 * @param fallback - Title used when nothing usable can be derived.
 * @returns A trimmed single-line title, never empty.
 *
 * @example
 * derivePromptTitle("## **Refund** policy\n\nAlways ask…") // "Refund policy"
 */
export function derivePromptTitle(
  text: string,
  fallback = "Saved reply",
): string {
  const lines = text.split("\n");

  for (const raw of lines) {
    let line = raw.trim();
    if (line.length === 0 || line.startsWith("```")) continue;

    for (const pattern of MARKDOWN_NOISE) line = line.replace(pattern, "");
    line = stripInlineMarks(unwrapLinks(line)).replace(/\s+/g, " ").trim();

    if (line.length > 0) return truncate(line, PROMPT_TITLE_MAX_LENGTH);
  }

  return fallback;
}
