# Notebook Studio

Build, connect and test AI prompts on a visual canvas. Notebook Studio is a
node-based prompt editor built with [Next.js](https://nextjs.org): each prompt
is a draggable node, nodes chain into a combined prompt, and a built-in chat
panel tests the result against real models — optionally grounded in your own
documents through a pgvector-backed knowledge base.

In-app reference: the **ⓘ button** in the top bar opens the About dialog with
this feature list and all keyboard shortcuts.

## Features

### Projects & workspace

- **Projects** — organize prompts into projects; create, rename and delete them from the left panel.
- **API key sets** — store provider API keys globally and pick which set each project uses.
- **Persistent layout** — resizable three-panel layout with a collapsible sidebar; widths, the active section and the selected project survive reloads.
- **Themes & profile** — light/dark theme toggle and a pickable profile avatar.

### Prompt canvas

- **Node-based editing** — each prompt is a draggable node on an infinite canvas; positions are saved as you move them.
- **Prompt chains** — wire one node's output to another's input; the Combined view shows the merged result in dependency order.
- **Multi-select & align** — box-select or ⌘/Ctrl-click several nodes, drag them as a group, align into a row or column from the toolbar.
- **Safe deletion** — deleting nodes always asks for confirmation.

### Prompt authoring

- **Markdown editor** — rich markdown editing with tabs for every open prompt.
- **Prompt roles** — mark each prompt as system, user or assistant.
- **Save replies as prompts** — turn any assistant chat reply into a new prompt node with one click.

### AI chat

- **Multi-provider chat** — test prompts against different AI providers and models, chosen per conversation.
- **Response timing** — every AI reply shows how long it took to generate.

## Keyboard shortcuts

| Where  | Keys                   | Action                                                                         |
| ------ | ---------------------- | ------------------------------------------------------------------------------ |
| Canvas | `Shift` (hold)         | Switch to Select tool — drag draws a selection box; release to return to Move  |
| Canvas | `⌘/Ctrl` + `Click`     | Toggle a node in or out of the current selection                               |
| Canvas | `Backspace` / `Delete` | Delete the selected nodes or edges (node deletion asks to confirm)             |
| Chat   | `Enter`                | Send the message                                                               |
| Chat   | `Shift` + `Enter`      | Insert a new line                                                              |

## Getting Started

Run the development server:

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Database

Postgres runs in Docker and **must** be the `pgvector` image — the knowledge base stores
embeddings in a `vector(768)` column:

```bash
pnpm docker:up        # pgvector/pgvector:pg15
pnpm prisma:generate  # generated client is git-ignored
pnpm prisma:migrate   # creates the `vector` extension + HNSW index
```

## Knowledge base (RAG)

Each project has a knowledge base. Documents are chunked, embedded, and stored in
pgvector; at chat time the most similar chunks are retrieved and prepended to the
system prompt. Toggle it per message with the **Knowledge** button in the chat panel.

Counting and listing questions ("how many chapters?") are routed to exact SQL
aggregates instead of vector search, and section questions ("what is unit 1
about?") are answered from the document's own heading outline — so structural
answers are facts, not guesses.

Embeddings are pinned **per project** (Settings → Embedding Settings). Both supported
models produce 768-dimension vectors:

- **Ollama** — `nomic-embed-text`. Local and free; run `ollama pull nomic-embed-text` first.
- **Google** — `gemini-embedding-001`. Uses the project's Google API key.

The provider is locked once a project has embedded documents — vectors from different
models are not comparable. Delete the documents to switch.
