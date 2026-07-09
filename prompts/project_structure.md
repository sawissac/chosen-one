# Project Structure — File Placement Rules

Last updated: 2026-07-09

Where each file type lives. Next.js 16 App Router + TypeScript + Tailwind v4.

**No `src/` folder.** Application code lives at the project root; `@/*` maps to
`./*` (see `tsconfig.json`). All paths below are root-relative.

```text
<project>/
  app/              # ROUTES ONLY
  components/       # SHARED UI
  features/         # FEATURE MODULES
  stores/           # REDUX
  providers/        # CLIENT PROVIDERS
  hooks/            # SHARED HOOKS
    mutation/       # TANSTACK MUTATION HOOKS
    query/          # TANSTACK QUERY HOOKS
  lib/              # FRAMEWORK-AGNOSTIC HELPERS
  schemas/          # ZOD SCHEMAS
  constants/        # STATIC VALUES
  types/            # SHARED TS TYPES
  styles/           # CSS + STYLE BUILDERS
  prompts/          # AI PROMPT FILES
  public/           # STATIC ASSETS (svg, png, ico)
```

Only `app/`, `prompts/`, and `public/` exist today — the rest are created on
first use, following the rules below.

---

## app/ — Routes only

| File                | Goes in                                    |
| ------------------- | ------------------------------------------ |
| Root layout         | `app/layout.tsx`                           |
| Root error boundary | `app/error.tsx`                            |
| 404 page            | `app/not-found.tsx`                        |
| Favicon             | `app/favicon.ico`                          |
| Public route page   | `app/(full-frame-public)/<name>/page.tsx`  |
| Private route page  | `app/(menu-frame-private)/<name>/page.tsx` |
| Route group layout  | `app/(<group>)/layout.tsx`                 |
| Dynamic route       | `app/<group>/<name>/[param]/page.tsx`      |
| Optional catch-all  | `app/<group>/<name>/[[...slug]]/page.tsx`  |
| Catch-all route     | `app/<group>/<name>/[...slug]/page.tsx`    |
| API handler         | `app/api/<endpoint>/route.ts`              |
| API shared helper   | `app/api/api.ts`                           |

Rule: `page.tsx` is a thin shell that mounts one feature. No markup, no fetching.

### Current routes

- `app/layout.tsx` — root layout (Geist fonts + `app/globals.css`)
- `app/page.tsx` — home page `/`
- `app/globals.css` — global Tailwind v4 stylesheet
- `app/favicon.ico`
- `app/api/api.ts` — shared `apiSuccess` / `apiError` helpers
- `app/api/projects/route.ts` — project CRUD
- `app/api/projects/[id]/route.ts` — single project PATCH/DELETE
- `app/api/projects/[id]/keys/route.ts` — project key-set selection
- `app/api/prompts/route.ts` — prompt list + create
- `app/api/prompts/[id]/route.ts` — prompt PATCH/DELETE
- `app/api/connections/route.ts` — connection list + create
- `app/api/connections/[id]/route.ts` — connection DELETE
- `app/api/keys/global/route.ts` — global key-set list + create
- `app/api/keys/global/[id]/route.ts` — global key-set PATCH/DELETE
- `app/api/chat/route.ts` — AI chat (resolves keys via ProjectApiKeys→GlobalApiKeys FK, non-streaming with thinking animation; injects retrieved knowledge-base chunks into the system prompt when `useRag`)
- `app/api/profile/route.ts` — profile GET/PATCH (upserts and updates global profile config like avatar seeds)
- `app/api/rag/documents/route.ts` — knowledge-base document list + ingest (chunk → embed → pgvector)
- `app/api/rag/documents/[id]/route.ts` — document GET (with chunks) / DELETE (cascades to chunks)
- `app/api/rag/retrieve/route.ts` — semantic search over a project's knowledge base

> **Example usage** (target convention, not yet present):
>
> - Public: `app/(full-frame-public)/login/[[...path]]/page.tsx`
> - Private: `app/(menu-frame-private)/organizations/page.tsx`
> - API: `app/api/<endpoint>/route.ts` + `app/api/api.ts` (shared helper)
> - API route handlers that touch backend resources resolve the org by **slug**, never the raw organization id (see root rule: org id never on the wire).

---

## features/ — Feature modules

| File                            | Goes in                                        |
| ------------------------------- | ---------------------------------------------- |
| Feature entry component         | `features/<FeatureName>/<FeatureName>.tsx`     |
| Feature barrel (public surface) | `features/<FeatureName>/index.ts`              |
| Feature sub-component (private) | `features/<FeatureName>/components/<Name>.tsx` |

Rule: folder name == entry file name (PascalCase). Each feature exposes an
`index.ts` barrel; cross-feature imports go through the barrel
(`@/features/<Name>`), never into another feature's internal files. Truly
private parts may stay in a local `components/` folder; a part reused by more
than one feature is promoted to its own feature folder.

See **@features.md** for the full feature-building rules.

### Current features

- `PromptEditor/` — orchestrator feature (three-panel node-based prompt editor).
  Entry `PromptEditor.tsx`, barrel `index.ts`, panels in `components/`
  (`ProjectPanel`, `FlowCanvas`, `PromptNode`, `CenterTabbar`, `CombinedView`,
  `InspectorPanel`, `PromptTabsSection`, `PromptEditorSection`,
  `CombinedSection`, `ChatSection`, `ProjectFormDialog`, `ApiKeysDialog`).

> **Example usage** (target convention):
>
> - `features/AuthLogin/AuthLogin.tsx` — entry component
> - `features/AuthLogin/index.ts` — barrel re-exporting the public surface
> - `features/AuthLogin/components/AuthLoginForm.tsx` — feature-private sub-component

---

## components/ — Shared UI

| File                         | Goes in                                  |
| ---------------------------- | ---------------------------------------- |
| shadcn/ui primitive          | `components/ui/<kebab-name>.tsx`         |
| Custom variant wrapper       | `components/customs/<Name>Varient.tsx`   |
| Composite input              | `components/customs/<Name>.tsx`          |
| Domain alert / shared widget | `components/customs/<Name>.tsx`          |
| SVG icon component           | `components/icons/<Name>Icon.tsx`        |

Rule: `ui/` is lowercase-kebab. `customs/` and `icons/` are PascalCase.

### Current components

None yet.

> **Example usage** (target convention):
>
> - **ui/** — `components/ui/button.tsx` (shadcn/ui primitive, kebab-case)
> - **customs/** — `components/customs/ButtonVarient.tsx`, `components/customs/InputText.tsx` (PascalCase)
> - **icons/** — `components/icons/MailIcon.tsx` (PascalCase)

---

## stores/ — Redux Toolkit

| File                 | Goes in                          |
| -------------------- | -------------------------------- |
| Store config + types | `stores/store.ts`                |
| Typed hooks          | `stores/hooks.ts`                |
| Slice                | `stores/slices/<name>Slice.ts`   |

Rule: one slice per state concern. File name `<feature><Concern>Slice.ts`.

### Current store

None yet (Redux Toolkit not installed).

> **Slice ownership**: all state slices live in `stores/slices/`. Components
> never read slices directly — they go through a hook in `hooks/` (see the
> hooks rule).
>
> **Example usage** (target convention): `stores/slices/authLoginSlice.ts`

---

## providers/ — Client providers

| File                         | Goes in                              |
| ---------------------------- | ------------------------------------ |
| Redux provider wrapper       | `providers/StoreProvider.tsx`        |
| TanStack Query provider      | `providers/QueryProvider.tsx`        |
| Permission context provider  | `providers/PermissionProvider.tsx`   |
| Other React context provider | `providers/<Name>Provider.tsx`       |

Rule: all `"use client"`. Composed in `app/layout.tsx`.

### Current providers

None yet.

---

## hooks/ — Shared React hooks

| File                             | Goes in                          |
| -------------------------------- | -------------------------------- |
| Reusable hook used by >1 feature | `hooks/use<Name>.ts`             |
| TanStack Query hook (shared)     | `hooks/query/use<Name>.tsx`      |
| TanStack Mutation hook (shared)  | `hooks/mutation/use<Name>.tsx`   |

Rule: feature-only hooks stay inside feature folder, not here. Query/mutation hooks organized in subdirectories.

### Current hooks

- `hooks/usePromptEditor.ts` — right-panel section + editor UI state
- `hooks/useProjects.ts` — project list + selection + CRUD
- `hooks/usePrompts.ts` — prompts of a project (+ canvas sync)
- `hooks/useConnections.ts` — prompt-graph edges
- `hooks/useDocuments.ts` — RAG knowledge base (list / ingest / delete / retrieve)
- `hooks/useTheme.ts` — light/dark preference

> **Example usage** (target convention):
>
> - `hooks/useScrollLock.ts` — shared hook
> - `hooks/query/useOrganizationTree.tsx` — TanStack Query hook
> - `hooks/mutation/useAuthLogin.tsx` — TanStack Mutation hook

---

## lib/ — Framework-agnostic helpers

| File                    | Goes in           |
| ----------------------- | ----------------- |
| Axios client + ApiError | `lib/axios.ts`    |
| `cn()` class-merge util | `lib/utils.ts`    |
| Other pure helper       | `lib/<name>.ts`   |

Rule: no React imports unless wrapper hook. No business logic.

### Current lib

- `lib/utils.ts` — `cn()` class-merge util
- `lib/prisma.ts` — Prisma client singleton (pg driver adapter)
- `lib/prompt-graph.ts` — `combinePrompts()` topological merge of the prompt graph
- `lib/promptEditorPersistence.ts` — localStorage panel-layout persistence
- `lib/errors.ts` — `HttpError` / `RagError` + `getApiErrorMessage()` (no deps; imported by `app/api/api.ts`)
- `lib/chunking.ts` — `chunkText()` overlapping text splitter for RAG
- `lib/embeddings.ts` — embedding provider resolution (Ollama / Google, 768-dim) + batched `embedDocuments` / `embedQuery`
- `lib/rag.ts` — RAG core: `ingestDocument()`, `retrieveChunks()`, `augmentSystemPrompt()`. Owns all raw SQL touching the pgvector column.

---

## schemas/ — Zod schemas

| File                      | Goes in                 |
| ------------------------- | ----------------------- |
| Domain validation schemas | `schemas/<domain>.ts`   |

Rule: group by domain (e.g. `auth.ts`, `organization.ts`). Export named.

### Current schemas

None yet.

> **Example usage** (target convention): `schemas/auth.ts`, `schemas/organization.ts`

---

## constants/ — Static values

| File                    | Goes in                         |
| ----------------------- | ------------------------------- |
| Route paths             | `constants/routes.ts`           |
| Permission constants    | `constants/permissions.ts`      |
| Backend API paths       | `constants/backend-api.ts`      |
| Static enums / catalogs | `constants/<name>.ts`           |

Rule: never hardcode route strings in JSX — use `Routes.X`. Use `.tsx` only when the catalog stores component/icon references.

### Current constants

- `constants/api.ts` — internal Next.js API route path helpers
- `constants/ai-models.ts` — per-provider AI model lists and default model per provider
- `constants/prompt-editor.ts` — right-panel section definitions

---

## types/ — Shared TypeScript types

| File                     | Goes in                      |
| ------------------------ | ---------------------------- |
| Cross-feature types      | `types/<name>.ts`            |
| Service response types   | `types/profile-service.ts`   |
| Input/form types         | `types/inputs.ts`            |
| Environment declarations | `types/env.d.ts`             |

Rule: feature-only types co-locate with component.

### Current types

None yet.

---

## styles/ — Styles

| File                      | Goes in                     |
| ------------------------- | --------------------------- |
| Global Tailwind + tokens  | `styles/globals.css`        |
| Input style builders      | `styles/inputs.styles.ts`   |
| Shared className builders | `styles/<name>.styles.ts`   |

### Current styles

None yet — the global stylesheet still lives at `app/globals.css` (scaffold
default). Move it to `styles/globals.css` when `styles/` is created.

---

## prompts/ — AI prompt assets

| File                            | Goes in              |
| ------------------------------- | -------------------- |
| AI-readable structure/spec docs | `prompts/<name>.md`  |

### Current prompts

- `project_structure.md` — this file
- `build.md` — build instructions + rules
- `features.md` — feature-building rules (naming, barrels, boundaries, state)
- `interaction-animation-requirements.md` — UI interaction/animation spec

---

## public/ — Static assets

| File                    | Goes in             |
| ----------------------- | ------------------- |
| Logos, icons, brand SVG | `public/<name>.svg` |
| Raster images           | `public/<name>.png` |

### Current assets

- `file.svg`, `globe.svg`, `next.svg`, `vercel.svg`, `window.svg` (Next.js scaffold defaults)

---

## Project root

| File                  | Purpose                                                         |
| --------------------- | --------------------------------------------------------------- |
| `next.config.ts`      | Next config (empty scaffold)                                    |
| `tsconfig.json`       | TS config (`@/*` → `./*` — root-relative, no `src/`)            |
| `eslint.config.mjs`   | ESLint flat config                                              |
| `postcss.config.mjs`  | PostCSS / Tailwind v4                                           |
| `package.json`        | Deps + scripts (pnpm)                                           |
| `pnpm-workspace.yaml` | pnpm workspace config                                           |
| `proxy.ts`            | Next.js 16 Proxy (replaces `middleware.ts`) — not created yet   |
| `AGENTS.md`           | Agent instructions (read `node_modules/next/dist/docs/` first!) |
| `CLAUDE.md`           | Claude project rules (imports `AGENTS.md`)                      |
| `README.md`           | Project docs                                                    |

Installed stack today: Next.js 16.2.10, React 19.2.4, Tailwind v4,
TypeScript 5, ESLint 9, pnpm. Redux Toolkit, TanStack Query, Zod, shadcn/ui,
Axios are **target conventions** — add the dependency when the folder is first
needed.

---

## Decision table — "Where does this new file go?"

| What you have                              | Folder                        |
| ------------------------------------------ | ----------------------------- |
| URL-bound page                             | `app/(<group>)/.../page.tsx`  |
| Backend endpoint                           | `app/api/<name>/route.ts`     |
| Top-level component for a screen           | `features/<Name>/<Name>.tsx`  |
| Sub-component used only inside that screen | `features/<Name>/components/` |
| Reusable UI primitive (button, dialog)     | `components/ui/`              |
| Project-specific wrapper of a primitive    | `components/customs/`         |
| SVG icon                                   | `components/icons/`           |
| Global state slice                         | `stores/slices/`              |
| Context provider                           | `providers/`                  |
| Hook used across features                  | `hooks/`                      |
| TanStack Query hook (shared)               | `hooks/query/`                |
| TanStack Mutation hook (shared)            | `hooks/mutation/`             |
| Pure util / API client                     | `lib/`                        |
| Validation schema                          | `schemas/`                    |
| Route path / enum                          | `constants/`                  |
| Cross-feature TS type                      | `types/`                      |
| Global CSS / token                         | `styles/`                     |
| AI prompt / structure doc                  | `prompts/`                    |
| Static asset                               | `public/`                     |
