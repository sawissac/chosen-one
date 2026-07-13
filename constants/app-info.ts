/**
 * Static "about the app" catalogs shown by the About dialog: what the app can
 * do (feature groups) and every keyboard shortcut the UI implements.
 *
 * Keep entries in sync with the code that owns each behavior:
 * - Canvas shortcuts — `features/PromptEditor/components/FlowCanvas.tsx`
 * - Chat shortcuts   — `features/PromptEditor/components/ChatSection.tsx`
 */

/** One keyboard shortcut: keys pressed together + what they do. */
export type ShortcutEntry = {
  /** Keys shown as `<kbd>` chips; combos are one array (["⌘/Ctrl", "Click"]). */
  keys: string[];
  description: string;
};

/** A titled group of related shortcuts (Canvas, Chat, …). */
export type ShortcutGroup = {
  title: string;
  shortcuts: ShortcutEntry[];
};

/** One app capability, phrased for end users. */
export type FeatureEntry = {
  title: string;
  description: string;
};

/** A titled group of related capabilities. */
export type FeatureGroup = {
  title: string;
  features: FeatureEntry[];
};

/** Every keyboard shortcut the app currently implements, grouped by surface. */
export const KEYBOARD_SHORTCUTS: ShortcutGroup[] = [
  {
    title: "Canvas",
    shortcuts: [
      {
        keys: ["Shift"],
        description:
          "Hold to switch to the Select tool — drag draws a selection box; release to return to Move",
      },
      {
        keys: ["⌘/Ctrl", "Click"],
        description: "Toggle a node in or out of the current selection",
      },
      {
        keys: ["Backspace"],
        description:
          "Delete the selected nodes or edges (node deletion asks to confirm)",
      },
      {
        keys: ["Delete"],
        description: "Same as Backspace — delete the selection",
      },
    ],
  },
  {
    title: "Chat",
    shortcuts: [
      { keys: ["Enter"], description: "Send the message" },
      { keys: ["Shift", "Enter"], description: "Insert a new line" },
    ],
  },
];

/** What the app can do, grouped by area. Shown on the About dialog. */
export const APP_FEATURES: FeatureGroup[] = [
  {
    title: "Projects & workspace",
    features: [
      {
        title: "Projects",
        description:
          "Organize prompts into projects; create, rename and delete them from the left panel.",
      },
      {
        title: "API key sets",
        description:
          "Store provider API keys globally and pick which set each project uses.",
      },
      {
        title: "Persistent layout",
        description:
          "Resizable three-panel layout with a collapsible sidebar — widths, the active section and the selected project survive reloads.",
      },
      {
        title: "Themes & profile",
        description: "Light/dark theme toggle and a pickable profile avatar.",
      },
      {
        title: "Live service status",
        description:
          "Top-bar dots show whether the database and the local Ollama server are reachable, refreshed automatically.",
      },
    ],
  },
  {
    title: "Prompt canvas",
    features: [
      {
        title: "Node-based editing",
        description:
          "Each prompt is a draggable node on an infinite canvas; positions are saved as you move them.",
      },
      {
        title: "Prompt chains",
        description:
          "Wire one node's output to another's input to combine prompts; the Combined view shows the merged result in dependency order.",
      },
      {
        title: "Multi-select & align",
        description:
          "Box-select or ⌘/Ctrl-click several nodes, drag them as a group, and align them into a row or column from the toolbar.",
      },
      {
        title: "Safe deletion",
        description:
          "Deleting nodes always asks for confirmation before removing prompts and their connections.",
      },
    ],
  },
  {
    title: "Prompt authoring",
    features: [
      {
        title: "Markdown editor",
        description:
          "Edit prompt content in a rich markdown editor with tabs for every open prompt.",
      },
      {
        title: "Prompt roles",
        description:
          "Mark each prompt as system, user or assistant to shape the final conversation.",
      },
      {
        title: "Save replies as prompts",
        description:
          "Turn any assistant chat reply into a new prompt node with one click.",
      },
    ],
  },
  {
    title: "AI chat",
    features: [
      {
        title: "Multi-provider chat",
        description:
          "Test prompts against different AI providers and models, chosen per conversation.",
      },
      {
        title: "Response timing",
        description: "Every AI reply shows how long it took to generate.",
      },
    ],
  },
  {
    title: "Knowledge base (RAG)",
    features: [
      {
        title: "Document ingestion",
        description:
          "Add documents to a project's knowledge base — they are chunked, embedded and stored for retrieval.",
      },
      {
        title: "Grounded answers",
        description:
          "Chat can retrieve relevant passages from your documents and cite them in its answers.",
      },
      {
        title: "Smart question routing",
        description:
          "Counting and listing questions (“how many chapters?”) are answered with exact facts instead of guesses, and section questions use the document's own outline.",
      },
      {
        title: "Document management",
        description: "Rename or delete knowledge-base documents at any time.",
      },
    ],
  },
];
