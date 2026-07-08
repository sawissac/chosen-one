# Graph Report - .  (2026-07-08)

## Corpus Check
- Corpus is ~3,860 words - fits in a single context window. You may not need a graph.

## Summary
- 86 nodes · 79 edges · 20 communities (8 shown, 12 thin omitted)
- Extraction: 92% EXTRACTED · 8% INFERRED · 0% AMBIGUOUS · INFERRED: 6 edges (avg confidence: 0.75)
- Token cost: 147,482 input · 0 output

## Community Hubs (Navigation)
- [[_COMMUNITY_Interaction Animation Stack|Interaction Animation Stack]]
- [[_COMMUNITY_Project Convention Rules|Project Convention Rules]]
- [[_COMMUNITY_Tool Builder Architecture|Tool Builder Architecture]]
- [[_COMMUNITY_Next.js Scaffold & Docs|Next.js Scaffold & Docs]]
- [[_COMMUNITY_App Layout Internals|App Layout Internals]]
- [[_COMMUNITY_Layout Font Semantics|Layout Font Semantics]]
- [[_COMMUNITY_PostCSS Config|PostCSS Config]]
- [[_COMMUNITY_ESLint Config|ESLint Config]]
- [[_COMMUNITY_Next.js Config|Next.js Config]]
- [[_COMMUNITY_Motion & Accessibility Principles|Motion & Accessibility Principles]]
- [[_COMMUNITY_PostCSS Plugin Doc|PostCSS Plugin Doc]]
- [[_COMMUNITY_ESLint Config Doc|ESLint Config Doc]]
- [[_COMMUNITY_Next.js Config Doc|Next.js Config Doc]]
- [[_COMMUNITY_File Icon Asset|File Icon Asset]]
- [[_COMMUNITY_Vercel Logo Asset|Vercel Logo Asset]]
- [[_COMMUNITY_Next.js Logo Asset|Next.js Logo Asset]]
- [[_COMMUNITY_Globe Icon Asset|Globe Icon Asset]]
- [[_COMMUNITY_Window Icon Asset|Window Icon Asset]]

## God Nodes (most connected - your core abstractions)
1. `User Interaction Animation Requirements` - 29 edges
2. `ToolBuilder Reference Feature` - 13 edges
3. `Project Structure — File Placement Rules` - 9 edges
4. `Build Instructions` - 6 edges
5. `README` - 5 edges
6. `Rules for Building Features` - 5 edges
7. `Home Page Component` - 3 edges
8. `Next.js Documentation` - 3 edges
9. `RootLayout Component` - 2 edges
10. `AGENTS.md Next.js 16 Breaking-Changes Notice` - 2 edges

## Surprising Connections (you probably didn't know these)
- `pnpm Workspace Config` --conceptually_related_to--> `Home Page Component`  [INFERRED]
  pnpm-workspace.yaml → app/page.tsx
- `Next.js Generated Type Declarations` --references--> `Next.js Documentation`  [EXTRACTED]
  next-env.d.ts → README.md
- `Home Page Component` --references--> `Next.js Documentation`  [EXTRACTED]
  app/page.tsx → README.md
- `Home Page Component` --references--> `Vercel Platform`  [EXTRACTED]
  app/page.tsx → README.md
- `AGENTS.md Next.js 16 Breaking-Changes Notice` --conceptually_related_to--> `Project Structure — File Placement Rules`  [INFERRED]
  AGENTS.md → prompts/project_structure.md

## Hyperedges (group relationships)
- **ToolBuilder Feature Composition** — features_toolbuilder_example, features_toolbuilder_topbar, features_toolbuilder_toolspanel, features_toolbuilder_builderpanel, features_toolbuilder_nodecard, features_toolbuilder_nodeeditor, features_toolbuilder_palettepanel, features_toolbuilder_previewpane, features_toolbuilder_slice, features_toolbuilder_hook, features_toolbuilder_types, features_toolbuilder_constants, features_toolbuilder_runtime_lib [EXTRACTED 1.00]
- **Approved Animation Tool Stack** — interaction_animation_requirements_tailwindanimatecss, interaction_animation_requirements_radixui, interaction_animation_requirements_vaul, interaction_animation_requirements_sonner, interaction_animation_requirements_motion, interaction_animation_requirements_d3 [EXTRACTED 1.00]
- **Motion Design Token Set** — interaction_animation_requirements_token_duration_instant, interaction_animation_requirements_token_duration_fast, interaction_animation_requirements_token_duration_base, interaction_animation_requirements_token_duration_slow, interaction_animation_requirements_token_ease_standard, interaction_animation_requirements_token_ease_accelerate, interaction_animation_requirements_token_ease_spring [EXTRACTED 1.00]

## Communities (20 total, 12 thin omitted)

### Community 0 - "Interaction Animation Stack"
Cohesion: 0.08
Nodes (24): ClickBurst Component, D3, User Interaction Animation Requirements, MemberUserTable, MemberUserTableGrid, motion (framer-motion successor), OrganizationAction* Dialogs, OrganizationUserTable (+16 more)

### Community 1 - "Project Convention Rules"
Cohesion: 0.19
Nodes (14): AGENTS.md Next.js 16 Breaking-Changes Notice, Build Instructions, JSDoc Documentation Requirement, Weekly project_structure.md Update Rule, CLAUDE.md Project Rules, Feature Barrel Export Pattern, Rules for Building Features, State Access Only Via Hooks Pattern (+6 more)

### Community 2 - "Tool Builder Architecture"
Cohesion: 0.17
Nodes (12): BuilderPanel, tool-builder Constants, ToolBuilder Reference Feature, NodeCard, NodeEditor, PalettePanel, PreviewPane, tool-builder-runtime Lib (+4 more)

### Community 3 - "Next.js Scaffold & Docs"
Cohesion: 0.25
Nodes (9): Next.js Generated Type Declarations, Home Page Component, pnpm Workspace Config, create-next-app, README, Geist Font, Next.js Documentation, Learn Next.js Tutorial (+1 more)

### Community 4 - "App Layout Internals"
Cohesion: 0.4
Nodes (3): geistMono, geistSans, metadata

### Community 5 - "Layout Font Semantics"
Cohesion: 0.67
Nodes (3): Geist Mono Font Variable, Geist Sans Font Variable, RootLayout Component

## Knowledge Gaps
- **57 isolated node(s):** `config`, `eslintConfig`, `nextConfig`, `geistSans`, `geistMono` (+52 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **12 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `User Interaction Animation Requirements` connect `Interaction Animation Stack` to `Project Convention Rules`, `Motion & Accessibility Principles`?**
  _High betweenness centrality (0.267) - this node is a cross-community bridge._
- **Why does `Rules for Building Features` connect `Project Convention Rules` to `Tool Builder Architecture`?**
  _High betweenness centrality (0.153) - this node is a cross-community bridge._
- **Why does `ToolBuilder Reference Feature` connect `Tool Builder Architecture` to `Project Convention Rules`?**
  _High betweenness centrality (0.144) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `Project Structure — File Placement Rules` (e.g. with `AGENTS.md Next.js 16 Breaking-Changes Notice` and `Approved Animation Library Stack Rule`) actually correct?**
  _`Project Structure — File Placement Rules` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `config`, `eslintConfig`, `nextConfig` to the rest of the system?**
  _57 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Interaction Animation Stack` be split into smaller, more focused modules?**
  _Cohesion score 0.08 - nodes in this community are weakly interconnected._