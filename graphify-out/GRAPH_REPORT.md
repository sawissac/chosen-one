# Graph Report - chosen-one  (2026-07-09)

## Corpus Check
- 117 files · ~85,129 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1467 nodes · 2221 edges · 47 communities (32 shown, 15 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 8 edges (avg confidence: 0.76)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `96eb9fea`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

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
- [[_COMMUNITY_Home Page Internals|Home Page Internals]]
- [[_COMMUNITY_Motion & Accessibility Principles|Motion & Accessibility Principles]]
- [[_COMMUNITY_Next.js Env Types|Next.js Env Types]]
- [[_COMMUNITY_PostCSS Plugin Doc|PostCSS Plugin Doc]]
- [[_COMMUNITY_ESLint Config Doc|ESLint Config Doc]]
- [[_COMMUNITY_Next.js Config Doc|Next.js Config Doc]]
- [[_COMMUNITY_File Icon Asset|File Icon Asset]]
- [[_COMMUNITY_Vercel Logo Asset|Vercel Logo Asset]]
- [[_COMMUNITY_Next.js Logo Asset|Next.js Logo Asset]]
- [[_COMMUNITY_Globe Icon Asset|Globe Icon Asset]]
- [[_COMMUNITY_Window Icon Asset|Window Icon Asset]]
- [[_COMMUNITY_Community 20|Community 20]]
- [[_COMMUNITY_Community 21|Community 21]]
- [[_COMMUNITY_Community 22|Community 22]]
- [[_COMMUNITY_Community 23|Community 23]]
- [[_COMMUNITY_Community 24|Community 24]]
- [[_COMMUNITY_Community 25|Community 25]]
- [[_COMMUNITY_Community 26|Community 26]]
- [[_COMMUNITY_Community 27|Community 27]]
- [[_COMMUNITY_Community 29|Community 29]]
- [[_COMMUNITY_Community 30|Community 30]]
- [[_COMMUNITY_Community 31|Community 31]]
- [[_COMMUNITY_Community 32|Community 32]]
- [[_COMMUNITY_Community 33|Community 33]]
- [[_COMMUNITY_Community 34|Community 34]]
- [[_COMMUNITY_Community 35|Community 35]]
- [[_COMMUNITY_Community 36|Community 36]]
- [[_COMMUNITY_Community 39|Community 39]]
- [[_COMMUNITY_Community 40|Community 40]]
- [[_COMMUNITY_Community 41|Community 41]]
- [[_COMMUNITY_Community 42|Community 42]]
- [[_COMMUNITY_Community 43|Community 43]]
- [[_COMMUNITY_Community 44|Community 44]]
- [[_COMMUNITY_Community 45|Community 45]]
- [[_COMMUNITY_Community 46|Community 46]]

## God Nodes (most connected - your core abstractions)
1. `cn()` - 101 edges
2. `apiSuccess()` - 34 edges
3. `apiErrorFromException()` - 33 edges
4. `User Interaction Animation Requirements` - 29 edges
5. `Button()` - 20 edges
6. `apiError()` - 19 edges
7. `Project Structure — File Placement Rules` - 17 edges
8. `usePromptEditor()` - 15 edges
9. `useProjects()` - 14 edges
10. `ToolBuilder Reference Feature` - 13 edges

## Surprising Connections (you probably didn't know these)
- `KnowledgePanel()` --calls--> `Boolean`  [INFERRED]
  features/PromptEditor/components/KnowledgePanel.tsx → lib/generated/prisma/internal/prismaNamespace.ts
- `pnpm Workspace Config` --conceptually_related_to--> `Home Page Component`  [INFERRED]
  pnpm-workspace.yaml → app/page.tsx
- `DocumentRow()` --calls--> `cn()`  [EXTRACTED]
  features/PromptEditor/components/KnowledgePanel.tsx → lib/utils.ts
- `Toaster()` --calls--> `useTheme()`  [INFERRED]
  components/ui/sonner.tsx → hooks/useTheme.ts
- `DialogOverlay()` --calls--> `cn()`  [EXTRACTED]
  components/ui/dialog.tsx → lib/utils.ts

## Hyperedges (group relationships)
- **ToolBuilder Feature Composition** — features_toolbuilder_example, features_toolbuilder_topbar, features_toolbuilder_toolspanel, features_toolbuilder_builderpanel, features_toolbuilder_nodecard, features_toolbuilder_nodeeditor, features_toolbuilder_palettepanel, features_toolbuilder_previewpane, features_toolbuilder_slice, features_toolbuilder_hook, features_toolbuilder_types, features_toolbuilder_constants, features_toolbuilder_runtime_lib [EXTRACTED 1.00]
- **Approved Animation Tool Stack** — interaction_animation_requirements_tailwindanimatecss, interaction_animation_requirements_radixui, interaction_animation_requirements_vaul, interaction_animation_requirements_sonner, interaction_animation_requirements_motion, interaction_animation_requirements_d3 [EXTRACTED 1.00]
- **Motion Design Token Set** — interaction_animation_requirements_token_duration_instant, interaction_animation_requirements_token_duration_fast, interaction_animation_requirements_token_duration_base, interaction_animation_requirements_token_duration_slow, interaction_animation_requirements_token_ease_standard, interaction_animation_requirements_token_ease_accelerate, interaction_animation_requirements_token_ease_spring [EXTRACTED 1.00]

## Communities (47 total, 15 thin omitted)

### Community 0 - "Interaction Animation Stack"
Cohesion: 0.02
Nodes (118): AggregateProject, DateTimeFieldUpdateOperationsInput, GetProjectAggregateType, GetProjectGroupByPayload, NullableStringFieldUpdateOperationsInput, Prisma__ProjectClient, Project$apiKeysArgs, Project$connectionsArgs (+110 more)

### Community 1 - "Project Convention Rules"
Cohesion: 0.02
Nodes (109): Args, At, AtLeast, AtLoose, AtStrict, BatchPayload, Boolean, Bytes (+101 more)

### Community 2 - "Tool Builder Architecture"
Cohesion: 0.02
Nodes (109): AggregatePrompt, EnumPromptRoleFieldUpdateOperationsInput, FloatFieldUpdateOperationsInput, GetPromptAggregateType, GetPromptGroupByPayload, Prisma__PromptClient, Prompt$incomingConnectionsArgs, Prompt$outgoingConnectionsArgs (+101 more)

### Community 3 - "Next.js Scaffold & Docs"
Cohesion: 0.02
Nodes (106): AggregatePromptConnection, GetPromptConnectionAggregateType, GetPromptConnectionGroupByPayload, Prisma__PromptConnectionClient, PromptConnectionAggregateArgs, PromptConnectionCountAggregateInputType, PromptConnectionCountAggregateOutputType, PromptConnectionCountArgs (+98 more)

### Community 4 - "App Layout Internals"
Cohesion: 0.05
Nodes (80): apiError(), apiErrorFromException(), apiSuccess(), ChatMessage, lastUserMessage(), ModelChatMessage, POST(), GET() (+72 more)

### Community 5 - "Layout Font Semantics"
Cohesion: 0.02
Nodes (97): AggregateDocumentChunk, DocumentChunkAggregateArgs, DocumentChunkAvgAggregateInputType, DocumentChunkAvgAggregateOutputType, DocumentChunkAvgOrderByAggregateInput, DocumentChunkCountAggregateInputType, DocumentChunkCountAggregateOutputType, DocumentChunkCountArgs (+89 more)

### Community 6 - "PostCSS Config"
Cohesion: 0.02
Nodes (90): AggregateDocument, Document$chunksArgs, DocumentAggregateArgs, DocumentCountAggregateInputType, DocumentCountAggregateOutputType, DocumentCountArgs, DocumentCountOrderByAggregateInput, DocumentCountOutputType (+82 more)

### Community 7 - "ESLint Config"
Cohesion: 0.02
Nodes (88): AggregateProjectApiKeys, GetProjectApiKeysAggregateType, GetProjectApiKeysGroupByPayload, Prisma__ProjectApiKeysClient, ProjectApiKeys$globalApiKeysArgs, ProjectApiKeysAggregateArgs, ProjectApiKeysCountAggregateInputType, ProjectApiKeysCountAggregateOutputType (+80 more)

### Community 8 - "Next.js Config"
Cohesion: 0.03
Nodes (72): AggregateGlobalApiKeys, GetGlobalApiKeysAggregateType, GetGlobalApiKeysGroupByPayload, GlobalApiKeys$projectKeysArgs, GlobalApiKeysAggregateArgs, GlobalApiKeysCountAggregateInputType, GlobalApiKeysCountAggregateOutputType, GlobalApiKeysCountArgs (+64 more)

### Community 9 - "Home Page Internals"
Cohesion: 0.06
Nodes (42): AddDocumentDialog(), AddDocumentDialogProps, ApiKeysDialog(), ApiKeysDialogProps, KeyFormFields, AvatarGridProps, AvatarPickerDialog(), AvatarPickerDialogProps (+34 more)

### Community 10 - "Motion & Accessibility Principles"
Cohesion: 0.06
Nodes (44): geistMono, geistSans, metadata, API, EMPTY_DOCUMENTS, EMPTY_PROJECTS, AppProviders(), StoreProvider() (+36 more)

### Community 11 - "Next.js Env Types"
Cohesion: 0.04
Nodes (54): AggregateProfile, GetProfileAggregateType, GetProfileGroupByPayload, Prisma__ProfileClient, ProfileAggregateArgs, ProfileCountAggregateInputType, ProfileCountAggregateOutputType, ProfileCountArgs (+46 more)

### Community 12 - "PostCSS Plugin Doc"
Cohesion: 0.05
Nodes (52): AGENTS.md Next.js 16 Breaking-Changes Notice, Build Instructions, JSDoc Documentation Requirement, Weekly project_structure.md Update Rule, CLAUDE.md Project Rules, Feature Barrel Export Pattern, Rules for Building Features, State Access Only Via Hooks Pattern (+44 more)

### Community 13 - "ESLint Config Doc"
Cohesion: 0.08
Nodes (34): Pane(), SECTION_ICONS, ProjectRow(), MarkdownEditorInner(), MarkdownEditorProps, cn(), AlertDialogMedia(), AlertDialogOverlay() (+26 more)

### Community 14 - "Next.js Config Doc"
Cohesion: 0.06
Nodes (30): app/ — Routes only, code:text (<project>/), components/ — Shared UI, constants/ — Static values, Current assets, Current components, Current constants, Current features (+22 more)

### Community 15 - "File Icon Asset"
Cohesion: 0.07
Nodes (26): DateTimeFilter, DateTimeWithAggregatesFilter, EnumPromptRoleFilter, EnumPromptRoleWithAggregatesFilter, FloatFilter, FloatWithAggregatesFilter, IntFilter, IntWithAggregatesFilter (+18 more)

### Community 16 - "Vercel Logo Asset"
Cohesion: 0.14
Nodes (15): ChatMessage, Provider, DocumentRow(), SectionHeader(), ThemeToggle(), useTheme(), RetrievedChunkDTO, Badge() (+7 more)

### Community 17 - "Next.js Logo Asset"
Cohesion: 0.13
Nodes (17): CenterTabbar(), CenterTabbarProps, TabButton(), CombinedView(), CombinedViewProps, FlowCanvas(), nodeTypes, PromptNode (+9 more)

### Community 18 - "Globe Icon Asset"
Cohesion: 0.08
Nodes (22): DocumentChunkScalarFieldEnum, DocumentScalarFieldEnum, GlobalApiKeysScalarFieldEnum, ModelName, NullsOrder, NullTypes, ProfileScalarFieldEnum, ProjectApiKeysScalarFieldEnum (+14 more)

### Community 19 - "Window Icon Asset"
Cohesion: 0.16
Nodes (18): InspectorPanel(), KnowledgePanel(), ProjectPanel(), useProjects(), useRestoreRightSection(), canUseStorage(), loadPanelLayout(), loadRightSection() (+10 more)

### Community 20 - "Community 20"
Cohesion: 0.23
Nodes (12): AlertDialog(), AlertDialogAction(), AlertDialogCancel(), AlertDialogContent(), AlertDialogDescription(), AlertDialogFooter(), AlertDialogHeader(), AlertDialogTitle() (+4 more)

### Community 21 - "Community 21"
Cohesion: 0.11
Nodes (17): 1. Stack Constraints, 2. Motion Tokens (define once, reuse), 3. Device-Specific Behavior, 4. Component Interaction Specs, 5. Loading & Async (mutations: assign, transfer, role change, domain update), 6. Accessibility — non-negotiable, 7. Performance Budget, 8. Definition of Done (+9 more)

### Community 22 - "Community 22"
Cohesion: 0.31
Nodes (11): ChatSection(), CombinedSection(), FlowCanvasInner(), PromptEditorSection(), PromptTabsSection(), EMPTY_CONNECTIONS, useConnections(), usePromptEditor() (+3 more)

### Community 23 - "Community 23"
Cohesion: 0.19
Nodes (6): PANEL_IDS, PROMPT_ROLES, RIGHT_SECTIONS, MarkdownEditor, Theme, PromptRole

### Community 24 - "Community 24"
Cohesion: 0.25
Nodes (9): Next.js Generated Type Declarations, Home Page Component, pnpm Workspace Config, create-next-app, README, Geist Font, Next.js Documentation, Learn Next.js Tutorial (+1 more)

### Community 25 - "Community 25"
Cohesion: 0.25
Nodes (7): code:bash (npm run dev), code:bash (pnpm docker:up        # pgvector/pgvector:pg15), Database, Deploy on Vercel, Getting Started, Knowledge base (RAG), Learn More

### Community 26 - "Community 26"
Cohesion: 0.29
Nodes (4): config, LogOptions, PrismaClient, PrismaClientConstructor

### Community 27 - "Community 27"
Cohesion: 0.29
Nodes (6): Imports & boundaries, Naming & shape, Reference: Tool Builder, Rules for building features, Shared domain, State

### Community 30 - "Community 30"
Cohesion: 0.67
Nodes (3): Geist Mono Font Variable, Geist Sans Font Variable, RootLayout Component

## Knowledge Gaps
- **1056 isolated node(s):** `config`, `eslintConfig`, `nextConfig`, `FlowNodeState`, `ChatAuthor` (+1051 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **15 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Boolean` connect `Project Convention Rules` to `Window Icon Asset`?**
  _High betweenness centrality (0.215) - this node is a cross-community bridge._
- **Why does `KnowledgePanel()` connect `Window Icon Asset` to `Vercel Logo Asset`, `Home Page Internals`, `ESLint Config Doc`, `Project Convention Rules`?**
  _High betweenness centrality (0.214) - this node is a cross-community bridge._
- **Why does `cn()` connect `ESLint Config Doc` to `Home Page Internals`, `Vercel Logo Asset`, `Next.js Logo Asset`, `Window Icon Asset`, `Community 20`, `Community 22`, `Community 23`?**
  _High betweenness centrality (0.048) - this node is a cross-community bridge._
- **What connects `config`, `eslintConfig`, `nextConfig` to the rest of the system?**
  _1056 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Interaction Animation Stack` be split into smaller, more focused modules?**
  _Cohesion score 0.02 - nodes in this community are weakly interconnected._
- **Should `Project Convention Rules` be split into smaller, more focused modules?**
  _Cohesion score 0.02 - nodes in this community are weakly interconnected._
- **Should `Tool Builder Architecture` be split into smaller, more focused modules?**
  _Cohesion score 0.02 - nodes in this community are weakly interconnected._