# TypeScript architecture atlas

Revision: b1796308daea81670ababd5aca2b7be8748257f6

| Scope | Files | Internal edge statements | Static value SCC | Static mixed SCC | With dynamic SCC |
|---|---:|---:|---:|---:|---:|
| product | 917 | 5835 | 2 | 21 | 21 |
| test | 226 | 26 | 0 | 0 | 0 |
| prototype | 16 | 34 | 0 | 1 | 1 |
| tool | 9 | 7 | 0 | 0 | 0 |
| legacy917 | 917 | 5623 | 2 | 21 | 21 |
| all | 1175 | 7188 | 2 | 22 | 22 |

## Legacy comparable graph (relative static import/export, src non-declarations)

### value
- 3 files [UI]: src/ui/components/shared/app-shell.ts:10 → src/ui/workspace/game-page-renderers.ts:5 → src/ui/controller/controller-actions-next-area.ts:3 → src/ui/components/shared/app-shell.ts
- 2 files [Engine]: src/engine/expression/game-num-build.ts:27 → src/engine/expression/game-num-tag.ts:9 → src/engine/expression/game-num-build.ts
### mixed
- 102 files [UI]: src/ui/columns/area-navigation.ts:3 → src/ui/components/shared/app-shell.ts:9 → src/ui/workspace/workspace-renderer.ts:3 → src/ui/columns/index.ts:9 → src/ui/columns/area-navigation.ts
- 32 files [Engine]: src/engine/contracts/affector.ts:1 → src/engine/types/expression.ts:8 → src/engine/contracts/timed-affector.ts:1 → src/engine/contracts/affector.ts
- 10 files [UI]: src/ui/components/presentation/entity-presentation.ts:3 → src/ui/runtime/context.ts:1 → src/ui/presentation/next-consumer-bindings.ts:17 → src/ui/components/presentation/entity-presentation.ts
- 9 files [Data Services]: src/data-services/datapack/adoption-store.ts:2 → src/data-services/datapack/content-build.ts:9 → src/data-services/datapack/pack-manager.ts:6 → src/data-services/datapack/pack-storage.ts:4 → src/data-services/datapack/adoption-store.ts
- 8 files [UI]: src/ui/story-editor/flag-catalog.ts:1 → src/ui/story-editor/model.ts:2 → src/ui/story-editor/structured-value.ts:1 → src/ui/story-editor/local-flag-navi.ts:4 → src/ui/story-editor/flag-catalog.ts
- 6 files [Product]: src/arona-clicker/services/story/completion-effect-plan.ts:3 → src/arona-clicker/services/story/story-node-action-host.ts:12 → src/arona-clicker/services/story/story-service.ts:49 → src/arona-clicker/services/story/completion-effect-plan.ts
- 4 files [Product]: src/arona-clicker/contracts/operation/operation-beat.ts:2 → src/arona-clicker/contracts/operation/operation.ts:6 → src/arona-clicker/contracts/operation/operation-beat.ts
- 4 files [Data Services]: src/data-services/authoring/content-policy-dsl.ts:20 → src/data-services/authoring/content-policy-types.ts:4 → src/data-services/registry/registry.ts:1 → src/data-services/authoring/story-authoring.ts:5 → src/data-services/authoring/content-policy-dsl.ts
- 4 files [Data Services]: src/data-services/datapack/declarations.ts:6 → src/data-services/datapack/project-source.ts:1 → src/data-services/datapack/declared-project.ts:2 → src/data-services/datapack/declarations.ts
- 3 files [Product]: src/arona-clicker/contracts/index.ts:2 → src/arona-clicker/contracts/runtime/runtime.ts:17 → src/arona-clicker/contracts/index.ts
- 3 files [Product]: src/arona-clicker/runtime/runtime-game-instance.ts:76 → src/arona-clicker/runtime/runtime-wiring.ts:11 → src/arona-clicker/runtime/runtime-game-instance.ts
- 3 files [Product]: src/arona-clicker/state/character-history.ts:3 → src/arona-clicker/types/state.ts:2 → src/arona-clicker/state/character-history.ts
- 3 files [Engine]: src/engine/expression/game-num-build.ts:23 → src/engine/expression/game-num.ts:33 → src/engine/expression/game-num-build.ts
- 3 files [UI]: src/ui/workspace/author-declaration-controls.ts:6 → src/ui/workspace/author-file-versions.ts:2 → src/ui/workspace/author-declaration-controls.ts
- 2 files [Product]: src/arona-clicker/contracts/map/map-relations.ts:1 → src/arona-clicker/contracts/map/map-run.ts:3 → src/arona-clicker/contracts/map/map-relations.ts
- 2 files [Product]: src/arona-clicker/runtime/runtime-checkpoint-domains.ts:14 → src/arona-clicker/runtime/runtime-checkpoint-state.ts:14 → src/arona-clicker/runtime/runtime-checkpoint-domains.ts
- 2 files [Product]: src/arona-clicker/services/map/gameplay-b-action-preview-resolver.ts:17 → src/arona-clicker/services/map/map-card-catalog.ts:3 → src/arona-clicker/services/map/gameplay-b-action-preview-resolver.ts
- 2 files [Data Services]: src/data-services/authoring/authoring-project-index.ts:1 → src/data-services/authoring/content-link.ts:4 → src/data-services/authoring/authoring-project-index.ts
- 2 files [Data Services]: src/data-services/contracts/story-node-actions.ts:19 → src/data-services/contracts/story-node.ts:4 → src/data-services/contracts/story-node-actions.ts
- 2 files [UI]: src/ui/components/story/story.ts:8 → src/ui/flow/flow-entry.ts:8 → src/ui/components/story/story.ts
- 2 files [UI]: src/ui/runtime-editor/world-authoring-source.ts:4 → src/ui/runtime-editor/world-browser-provider.ts:7 → src/ui/runtime-editor/world-authoring-source.ts

## Ten largest product files

| File | Lines | Functions | Classes | In | Out |
|---|---:|---:|---:|---:|---:|
| src/arona-clicker/services/map/map-run-service.ts | 6605 | 643 | 2 | 8 | 25 |
| src/ui/story-editor/controller.ts | 6440 | 818 | 1 | 1 | 101 |
| src/ui/controller/controller.ts | 5529 | 712 | 2 | 117 | 130 |
| src/arona-clicker/runtime/runtime.ts | 3544 | 495 | 1 | 22 | 63 |
| src/arona-clicker/services/operation/operation-runtime-service.ts | 2572 | 209 | 2 | 4 | 23 |
| src/ui/runtime-editor/actions.ts | 2469 | 258 | 0 | 6 | 30 |
| src/arona-clicker/services/story/story-service.ts | 2385 | 290 | 1 | 10 | 41 |
| src/ui/controller/controller-actions-operation.ts | 2176 | 186 | 0 | 1 | 14 |
| src/arona-clicker/runtime/runtime-game-instance.ts | 1872 | 299 | 1 | 88 | 121 |
| src/data-services/registry/registry.ts | 1744 | 256 | 1 | 71 | 39 |

## Resolution and boundaries

- external: 414
- internal: 7188
- non-ts: 28

## Cross-module internal edge statements (from → to)

- App → Product: 8
- Data Services → Engine: 132
- Product → Data Services: 451
- Product → Engine: 497
- UI → App: 2
- UI → Data Services: 275
- UI → Engine: 194
- UI → Product: 205
- product → App: 1
- product → Data Services: 1
- product → Engine: 1
- product → Product: 1
- test → App: 49
- test → Data Services: 357
- test → Engine: 136
- test → Product: 313
- test → UI: 414
- test → product: 11
- test → tool: 3
- tool → Data Services: 2
- tool → UI: 1
