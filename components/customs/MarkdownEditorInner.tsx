"use client";

/**
 * MDXEditor configuration. Loaded only on the client (see `MarkdownEditor`),
 * since MDXEditor relies on browser APIs. Dark mode is toggled via MDXEditor's
 * own `dark-theme` class, driven by the app theme. Controlled via `markdown` +
 * `onChange`; callers remount with a `key` when switching documents.
 */
import {
  BlockTypeSelect,
  BoldItalicUnderlineToggles,
  CreateLink,
  headingsPlugin,
  InsertTable,
  InsertThematicBreak,
  linkDialogPlugin,
  linkPlugin,
  listsPlugin,
  ListsToggle,
  markdownShortcutPlugin,
  MDXEditor,
  quotePlugin,
  Separator,
  tablePlugin,
  thematicBreakPlugin,
  toolbarPlugin,
  UndoRedo,
} from "@mdxeditor/editor";
import "@mdxeditor/editor/style.css";

import { cn } from "@/lib/utils";

export interface MarkdownEditorProps {
  markdown: string;
  onChange?: (markdown: string) => void;
  readOnly?: boolean;
  isDark?: boolean;
  className?: string;
}

export default function MarkdownEditorInner({
  markdown,
  onChange,
  readOnly = false,
  isDark = false,
  className,
}: MarkdownEditorProps) {
  return (
    <MDXEditor
      markdown={markdown}
      onChange={onChange}
      readOnly={readOnly}
      contentEditableClassName="md-body min-h-full px-4 py-3"
      className={cn("mdxeditor-root", isDark && "dark-theme", className)}
      plugins={[
        headingsPlugin(),
        listsPlugin(),
        quotePlugin(),
        thematicBreakPlugin(),
        linkPlugin(),
        linkDialogPlugin(),
        tablePlugin(),
        markdownShortcutPlugin(),
        toolbarPlugin({
          toolbarContents: () => (
            <>
              <UndoRedo />
              <Separator />
              <BoldItalicUnderlineToggles />
              <Separator />
              <BlockTypeSelect />
              <ListsToggle />
              <Separator />
              <CreateLink />
              <InsertTable />
              <InsertThematicBreak />
            </>
          ),
        }),
      ]}
    />
  );
}
