# Graph Report - chosen-one  (2026-07-09)

## Corpus Check
- 102 files · ~63,707 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1162 nodes · 1734 edges · 51 communities (36 shown, 15 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 7 edges (avg confidence: 0.76)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `f81a821a`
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
- [[_COMMUNITY_Community 28|Community 28]]
- [[_COMMUNITY_Community 29|Community 29]]
- [[_COMMUNITY_Community 30|Community 30]]
- [[_COMMUNITY_Community 31|Community 31]]
- [[_COMMUNITY_Community 33|Community 33]]
- [[_COMMUNITY_Community 34|Community 34]]
- [[_COMMUNITY_Community 35|Community 35]]
- [[_COMMUNITY_Community 36|Community 36]]
- [[_COMMUNITY_Community 37|Community 37]]
- [[_COMMUNITY_Community 38|Community 38]]
- [[_COMMUNITY_Community 39|Community 39]]
- [[_COMMUNITY_Community 40|Community 40]]
- [[_COMMUNITY_Community 43|Community 43]]
- [[_COMMUNITY_Community 44|Community 44]]
- [[_COMMUNITY_Community 45|Community 45]]
- [[_COMMUNITY_Community 46|Community 46]]
- [[_COMMUNITY_Community 47|Community 47]]
- [[_COMMUNITY_Community 48|Community 48]]
- [[_COMMUNITY_Community 49|Community 49]]
- [[_COMMUNITY_Community 50|Community 50]]

## God Nodes (most connected - your core abstractions)
1. `cn()` - 98 edges
2. `User Interaction Animation Requirements` - 29 edges
3. `apiSuccess()` - 28 edges
4. `apiErrorFromException()` - 27 edges
5. `Button()` - 17 edges
6. `Project Structure — File Placement Rules` - 17 edges
7. `usePromptEditor()` - 15 edges
8. `apiError()` - 14 edges
9. `ToolBuilder Reference Feature` - 13 edges
10. `usePrompts()` - 12 edges

## Surprising Connections (you probably didn't know these)
- `pnpm Workspace Config` --conceptually_related_to--> `Home Page Component`  [INFERRED]
  pnpm-workspace.yaml → app/page.tsx
- `ProjectRow()` --calls--> `cn()`  [EXTRACTED]
  features/PromptEditor/components/ProjectPanel.tsx → lib/utils.ts
- `Pane()` --calls--> `cn()`  [EXTRACTED]
  features/PromptEditor/components/InspectorPanel.tsx → lib/utils.ts
- `AlertDialogOverlay()` --calls--> `cn()`  [EXTRACTED]
  components/ui/alert-dialog.tsx → lib/utils.ts
- `AlertDialogMedia()` --calls--> `cn()`  [EXTRACTED]
  components/ui/alert-dialog.tsx → lib/utils.ts

## Hyperedges (group relationships)
- **ToolBuilder Feature Composition** — features_toolbuilder_example, features_toolbuilder_topbar, features_toolbuilder_toolspanel, features_toolbuilder_builderpanel, features_toolbuilder_nodecard, features_toolbuilder_nodeeditor, features_toolbuilder_palettepanel, features_toolbuilder_previewpane, features_toolbuilder_slice, features_toolbuilder_hook, features_toolbuilder_types, features_toolbuilder_constants, features_toolbuilder_runtime_lib [EXTRACTED 1.00]
- **Approved Animation Tool Stack** — interaction_animation_requirements_tailwindanimatecss, interaction_animation_requirements_radixui, interaction_animation_requirements_vaul, interaction_animation_requirements_sonner, interaction_animation_requirements_motion, interaction_animation_requirements_d3 [EXTRACTED 1.00]
- **Motion Design Token Set** — interaction_animation_requirements_token_duration_instant, interaction_animation_requirements_token_duration_fast, interaction_animation_requirements_token_duration_base, interaction_animation_requirements_token_duration_slow, interaction_animation_requirements_token_ease_standard, interaction_animation_requirements_token_ease_accelerate, interaction_animation_requirements_token_ease_spring [EXTRACTED 1.00]

## Communities (51 total, 15 thin omitted)

### Community 0 - "Interaction Animation Stack"
Cohesion: 0.02
Nodes (109): AggregatePrompt, EnumPromptRoleFieldUpdateOperationsInput, FloatFieldUpdateOperationsInput, GetPromptAggregateType, GetPromptGroupByPayload, Prisma__PromptClient, Prompt$incomingConnectionsArgs, Prompt$outgoingConnectionsArgs (+101 more)

### Community 1 - "Project Convention Rules"
Cohesion: 0.02
Nodes (107): Args, At, AtLeast, AtLoose, AtStrict, BatchPayload, Boolean, Bytes (+99 more)

### Community 2 - "Tool Builder Architecture"
Cohesion: 0.02
Nodes (106): AggregatePromptConnection, GetPromptConnectionAggregateType, GetPromptConnectionGroupByPayload, Prisma__PromptConnectionClient, PromptConnectionAggregateArgs, PromptConnectionCountAggregateInputType, PromptConnectionCountAggregateOutputType, PromptConnectionCountArgs (+98 more)

### Community 3 - "Next.js Scaffold & Docs"
Cohesion: 0.02
Nodes (96): AggregateProject, DateTimeFieldUpdateOperationsInput, GetProjectAggregateType, GetProjectGroupByPayload, NullableStringFieldUpdateOperationsInput, Prisma__ProjectClient, Project$apiKeysArgs, Project$connectionsArgs (+88 more)

### Community 4 - "App Layout Internals"
Cohesion: 0.02
Nodes (88): AggregateProjectApiKeys, GetProjectApiKeysAggregateType, GetProjectApiKeysGroupByPayload, Prisma__ProjectApiKeysClient, ProjectApiKeys$globalApiKeysArgs, ProjectApiKeysAggregateArgs, ProjectApiKeysCountAggregateInputType, ProjectApiKeysCountAggregateOutputType (+80 more)

### Community 5 - "Layout Font Semantics"
Cohesion: 0.03
Nodes (72): AggregateGlobalApiKeys, GetGlobalApiKeysAggregateType, GetGlobalApiKeysGroupByPayload, GlobalApiKeys$projectKeysArgs, GlobalApiKeysAggregateArgs, GlobalApiKeysCountAggregateInputType, GlobalApiKeysCountAggregateOutputType, GlobalApiKeysCountArgs (+64 more)

### Community 6 - "PostCSS Config"
Cohesion: 0.04
Nodes (54): AggregateProfile, GetProfileAggregateType, GetProfileGroupByPayload, Prisma__ProfileClient, ProfileAggregateArgs, ProfileCountAggregateInputType, ProfileCountAggregateOutputType, ProfileCountArgs (+46 more)

### Community 7 - "ESLint Config"
Cohesion: 0.1
Nodes (36): apiError(), apiErrorFromException(), apiSuccess(), GET(), POST(), AI_MODELS, DEFAULT_MODEL, GET() (+28 more)

### Community 8 - "Next.js Config"
Cohesion: 0.05
Nodes (52): AGENTS.md Next.js 16 Breaking-Changes Notice, Build Instructions, JSDoc Documentation Requirement, Weekly project_structure.md Update Rule, CLAUDE.md Project Rules, Feature Barrel Export Pattern, Rules for Building Features, State Access Only Via Hooks Pattern (+44 more)

### Community 9 - "Home Page Internals"
Cohesion: 0.11
Nodes (25): cn(), Avatar(), AvatarBadge(), AvatarFallback(), AvatarGroup(), AvatarGroupCount(), AvatarImage(), Card() (+17 more)

### Community 10 - "Motion & Accessibility Principles"
Cohesion: 0.12
Nodes (24): API, EMPTY_CONNECTIONS, EMPTY_PROJECTS, EMPTY_PROMPTS, Envelope, ChatAuthor, ConnectionDTO, CreateConnectionInput (+16 more)

### Community 11 - "Next.js Env Types"
Cohesion: 0.06
Nodes (30): app/ — Routes only, code:text (<project>/), components/ — Shared UI, constants/ — Static values, Current assets, Current components, Current constants, Current features (+22 more)

### Community 12 - "PostCSS Plugin Doc"
Cohesion: 0.11
Nodes (15): ApiKeysDialog(), ApiKeysDialogProps, KeyFormFields, ProjectFormDialog(), ProjectFormDialogProps, ProjectFormValues, Dialog(), DialogContent() (+7 more)

### Community 13 - "ESLint Config Doc"
Cohesion: 0.08
Nodes (23): DateTimeFilter, DateTimeWithAggregatesFilter, EnumPromptRoleFilter, EnumPromptRoleWithAggregatesFilter, FloatFilter, FloatWithAggregatesFilter, NestedDateTimeFilter, NestedDateTimeWithAggregatesFilter (+15 more)

### Community 14 - "Next.js Config Doc"
Cohesion: 0.19
Nodes (13): ProjectRow(), MarkdownEditor, AlertDialog(), AlertDialogAction(), AlertDialogCancel(), AlertDialogContent(), AlertDialogDescription(), AlertDialogFooter() (+5 more)

### Community 15 - "File Icon Asset"
Cohesion: 0.1
Nodes (18): GlobalApiKeysScalarFieldEnum, ModelName, NullsOrder, NullTypes, ProfileScalarFieldEnum, ProjectApiKeysScalarFieldEnum, ProjectScalarFieldEnum, PromptConnectionScalarFieldEnum (+10 more)

### Community 16 - "Vercel Logo Asset"
Cohesion: 0.16
Nodes (13): ChatMessage, Provider, Select(), SelectContent(), SelectGroup(), SelectItem(), SelectLabel(), SelectScrollDownButton() (+5 more)

### Community 17 - "Next.js Logo Asset"
Cohesion: 0.17
Nodes (14): RIGHT_SECTIONS, gridPosition(), canUseStorage(), loadPanelLayout(), loadRightSection(), PanelLayout, savePanelLayout(), saveRightSection() (+6 more)

### Community 18 - "Globe Icon Asset"
Cohesion: 0.11
Nodes (17): 1. Stack Constraints, 2. Motion Tokens (define once, reuse), 3. Device-Specific Behavior, 4. Component Interaction Specs, 5. Loading & Async (mutations: assign, transfer, role change, domain update), 6. Accessibility — non-negotiable, 7. Performance Budget, 8. Definition of Done (+9 more)

### Community 19 - "Window Icon Asset"
Cohesion: 0.23
Nodes (10): CombinedViewProps, PromptNodeComponent(), getRoleMeta(), Markdown(), MarkdownProps, combinePrompts(), Badge(), badgeVariants (+2 more)

### Community 20 - "Community 20"
Cohesion: 0.21
Nodes (9): SectionHeader(), PANEL_IDS, PROMPT_ROLES, PromptRole, Button(), buttonVariants, ResizableHandle(), ResizablePanel() (+1 more)

### Community 21 - "Community 21"
Cohesion: 0.21
Nodes (9): InspectorPanel(), Pane(), SECTION_ICONS, ThemeToggle(), Theme, useTheme(), Tooltip(), TooltipContent() (+1 more)

### Community 22 - "Community 22"
Cohesion: 0.26
Nodes (14): ChatSection(), CombinedSection(), FlowCanvasInner(), ProjectPanel(), PromptEditorSection(), PromptTabsSection(), useConnections(), useProjects() (+6 more)

### Community 23 - "Community 23"
Cohesion: 0.22
Nodes (8): AvatarGridProps, AvatarPickerDialog(), AvatarPickerDialogProps, Tabs(), TabsContent(), TabsList(), tabsListVariants, TabsTrigger()

### Community 24 - "Community 24"
Cohesion: 0.19
Nodes (8): geistMono, geistSans, metadata, AppProviders(), StoreProvider(), makeStore(), Toaster(), TooltipProvider()

### Community 25 - "Community 25"
Cohesion: 0.22
Nodes (5): CenterTabbarProps, TabButton(), MarkdownEditorInner(), MarkdownEditorProps, Separator()

### Community 26 - "Community 26"
Cohesion: 0.22
Nodes (6): CenterTabbar(), CombinedView(), FlowCanvas(), nodeTypes, PromptNode, PromptNodeData

### Community 27 - "Community 27"
Cohesion: 0.25
Nodes (9): Next.js Generated Type Declarations, Home Page Component, pnpm Workspace Config, create-next-app, README, Geist Font, Next.js Documentation, Learn Next.js Tutorial (+1 more)

### Community 28 - "Community 28"
Cohesion: 0.43
Nodes (5): promptApi, useAppStore, AppDispatch, AppStore, RootState

### Community 29 - "Community 29"
Cohesion: 0.29
Nodes (4): config, LogOptions, PrismaClient, PrismaClientConstructor

### Community 30 - "Community 30"
Cohesion: 0.29
Nodes (6): Imports & boundaries, Naming & shape, Reference: Tool Builder, Rules for building features, Shared domain, State

### Community 31 - "Community 31"
Cohesion: 0.4
Nodes (4): code:bash (npm run dev), Deploy on Vercel, Getting Started, Learn More

### Community 34 - "Community 34"
Cohesion: 0.67
Nodes (3): Geist Mono Font Variable, Geist Sans Font Variable, RootLayout Component

## Knowledge Gaps
- **816 isolated node(s):** `config`, `eslintConfig`, `nextConfig`, `FlowNodeState`, `ChatAuthor` (+811 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **15 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `AI_MODELS` connect `ESLint Config` to `Vercel Logo Asset`?**
  _High betweenness centrality (0.145) - this node is a cross-community bridge._
- **Why does `cn()` connect `Home Page Internals` to `PostCSS Plugin Doc`, `Next.js Config Doc`, `Vercel Logo Asset`, `Window Icon Asset`, `Community 20`, `Community 21`, `Community 23`, `Community 25`?**
  _High betweenness centrality (0.099) - this node is a cross-community bridge._
- **What connects `config`, `eslintConfig`, `nextConfig` to the rest of the system?**
  _816 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Interaction Animation Stack` be split into smaller, more focused modules?**
  _Cohesion score 0.02 - nodes in this community are weakly interconnected._
- **Should `Project Convention Rules` be split into smaller, more focused modules?**
  _Cohesion score 0.02 - nodes in this community are weakly interconnected._
- **Should `Tool Builder Architecture` be split into smaller, more focused modules?**
  _Cohesion score 0.02 - nodes in this community are weakly interconnected._
- **Should `Next.js Scaffold & Docs` be split into smaller, more focused modules?**
  _Cohesion score 0.02 - nodes in this community are weakly interconnected._