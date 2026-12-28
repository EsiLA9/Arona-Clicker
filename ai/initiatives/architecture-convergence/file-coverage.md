# Task 0959 · TS 全仓文件双向去向索引

> **历史测量，不是当前文件表。** 原始测量版本、数据和结论均未改。第 1003～1027 批及后续界面重构将部分路径退役；这些路径使用 Git 的 `提交:路径` 记法。复制到 `git show` 后可读取对应退役前版本的源码（不代表该版本就是当年的测量版本）。当前去向见 [[ai/initiatives/afterclass-playback/retirement|退役台账]]。

基准 d645bce8；扫描 HEAD 586b7aca + 工作树（含未跟踪源码）。文件内容清单 SHA256：`0a6c7ef5faec25e691df0728cba2ea0a5acec5e7d273b679672cc92e8a01cd07`。机器表：`file-coverage.json`；手工归属与责任来源：`file-coverage-decisions.json`。复算：`node scripts/architecture/file-coverage.mjs`；不落盘检查：`node scripts/architecture/file-coverage.mjs --check`。

## 完整性与外围边界

原始 1175 条，当前 1422 条，新增 249、退役 2，另有 5 个施工中间路径退休（不计入基准/最终源码数量）；独立 0889 atlas 扫描 1422 条，与 Git 跟踪/未跟踪路径一致。完整任务记录存在 74/74 份（状态只报告扫描时原文，不代替验收；单独更新状态不会使源码清单失效）。缺失、重复、无效任务或退役去向均为 0；产品 TS 反向 import/export 到非 src 文件 0 条。

当前分组（包含 Base/声明/测试/工具/原型/根配置）：base-source=1，config=2，product=1128，product-declaration=1，prototype=16，script=13，test=260，tool=1。
原路径结论：保留=783，修改=310，拆分/保留原位=80，退役=2。

**证据性质**：每条旧路径的首要任务来自原始 coverage.md，每条新路径的任务、责任来源来自显式核对表；G1–G8 来自真实 Git 差异。`保留` 仅表示同路径、逐字节相等（可能经历中途修改后恢复），不代表行为测试通过。`修改` 仅表示当前内容不同；拆分来源是职责迁移而非必然逐句相同。测试是各 Task 施工记录中的实际样本，不按文件数量虚增测试覆盖。
外围审查只判断依赖方向与归属：原型由自己的入口与 Vitest 配置持有，脚本/声明、根配置、工具 demo 与测试保持其装载边界；生成物与 npm 依赖/缓存/临时证据不纳入 TS 源清单。

## 旧路径 → 当前去向（1175 条逐项）

| 旧路径 | 基线主责 | 结论 | 实际变化组 | 现存去向 |
|---|---:|---|---|---|
| `prototypes/afterclass/art.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/art.ts` |
| `prototypes/afterclass/atlas.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/atlas.ts` |
| `prototypes/afterclass/conversation-ui.test.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/conversation-ui.test.ts` |
| `prototypes/afterclass/conversation-ui.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/conversation-ui.ts` |
| `prototypes/afterclass/daylight.test.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/daylight.test.ts` |
| `prototypes/afterclass/engine.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/engine.ts` |
| `prototypes/afterclass/game-hud.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/game-hud.ts` |
| `prototypes/afterclass/main.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/main.ts` |
| `prototypes/afterclass/play.test.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/play.test.ts` |
| `prototypes/afterclass/ripple.test.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/ripple.test.ts` |
| `prototypes/afterclass/ripple.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/ripple.ts` |
| `prototypes/afterclass/scene-ui.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/scene-ui.ts` |
| `prototypes/afterclass/spots.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/spots.ts` |
| `prototypes/afterclass/stories.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/stories.ts` |
| `prototypes/afterclass/view-topology.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/view-topology.ts` |
| `prototypes/afterclass/vitest.config.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/vitest.config.ts` |
| `scripts/base-datapack-export.d.mts` | 0959 | 保留 | 无 | `scripts/base-datapack-export.d.mts` |
| `scripts/browser/game-visual-resource-fixture.config.ts` | 0959 | 保留 | 无 | `scripts/browser/game-visual-resource-fixture.config.ts` |
| `scripts/browser/theme-guard.config.ts` | 0959 | 保留 | 无 | `scripts/browser/theme-guard.config.ts` |
| `scripts/browser/theme-guard.ts` | 0959 | 修改 | G5 | `scripts/browser/theme-guard.ts` |
| `scripts/browser/theme-history.ts` | 0959 | 保留 | 无 | `scripts/browser/theme-history.ts` |
| `scripts/browser/theme-preview.config.ts` | 0959 | 保留 | 无 | `scripts/browser/theme-preview.config.ts` |
| `scripts/gen-engine-schema.d.mts` | 0959 | 保留 | 无 | `scripts/gen-engine-schema.d.mts` |
| `scripts/migrate-story-content.d.mts` | 0959 | 保留 | 无 | `scripts/migrate-story-content.d.mts` |
| `scripts/regression-assets.d.mts` | 0959 | 保留 | 无 | `scripts/regression-assets.d.mts` |
| `scripts/test-output-summary.d.mts` | 0959 | 保留 | 无 | `scripts/test-output-summary.d.mts` |
| `scripts/vite-startup-diagnostics.ts` | 0959 | 保留 | 无 | `scripts/vite-startup-diagnostics.ts` |
| `scripts/wiki-link-format.d.mts` | 0959 | 保留 | 无 | `scripts/wiki-link-format.d.mts` |
| `src/app/index.ts` | 0906 | 修改 | G5 | `src/app/index.ts` |
| `src/app/pack-configuration.ts` | 0906 | 保留 | 无 | `src/app/pack-configuration.ts` |
| `src/app/runtime-bootstrap.ts` | 0906 | 修改 | G5 | `src/app/runtime-bootstrap.ts` |
| `src/arona-clicker/content/affector-packs.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/affector-packs.ts` |
| `src/arona-clicker/content/base-datapack-source.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/base-datapack-source.ts` |
| `src/arona-clicker/content/character/affection-content.ts` | 0938 | 保留 | 无 | `src/arona-clicker/content/character/affection-content.ts` |
| `src/arona-clicker/content/character/bond-content.ts` | 0938 | 保留 | 无 | `src/arona-clicker/content/character/bond-content.ts` |
| `src/arona-clicker/content/character/chara-profiles.ts` | 0938 | 保留 | 无 | `src/arona-clicker/content/character/chara-profiles.ts` |
| `src/arona-clicker/content/character/character-persist.ts` | 0938 | 保留 | 无 | `src/arona-clicker/content/character/character-persist.ts` |
| `src/arona-clicker/content/character/character-variants.ts` | 0938 | 保留 | 无 | `src/arona-clicker/content/character/character-variants.ts` |
| `src/arona-clicker/content/character/characters.ts` | 0938 | 保留 | 无 | `src/arona-clicker/content/character/characters.ts` |
| `src/arona-clicker/content/def-factory/area.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/area.ts` |
| `src/arona-clicker/content/def-factory/chara-profile.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/chara-profile.ts` |
| `src/arona-clicker/content/def-factory/character.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/character.ts` |
| `src/arona-clicker/content/def-factory/color-equipment.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/color-equipment.ts` |
| `src/arona-clicker/content/def-factory/color-group.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/color-group.ts` |
| `src/arona-clicker/content/def-factory/cultivate-curve.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/cultivate-curve.ts` |
| `src/arona-clicker/content/def-factory/drop-table.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/drop-table.ts` |
| `src/arona-clicker/content/def-factory/enhancement.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/enhancement.ts` |
| `src/arona-clicker/content/def-factory/gacha-pool.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/gacha-pool.ts` |
| `src/arona-clicker/content/def-factory/gear.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/gear.ts` |
| `src/arona-clicker/content/def-factory/index.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/index.ts` |
| `src/arona-clicker/content/def-factory/init.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/init.ts` |
| `src/arona-clicker/content/def-factory/item.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/item.ts` |
| `src/arona-clicker/content/def-factory/passive-pool.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/passive-pool.ts` |
| `src/arona-clicker/content/def-factory/spot.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/spot.ts` |
| `src/arona-clicker/content/def-factory/story-entry.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/story-entry.ts` |
| `src/arona-clicker/content/def-factory/story.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/story.ts` |
| `src/arona-clicker/content/def-factory/variant.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/variant.ts` |
| `src/arona-clicker/content/default-datapack.ts` | 0939 | 修改 | G5 | `src/arona-clicker/content/default-datapack.ts` |
| `src/arona-clicker/content/economy/drop-tables.ts` | 0937 | 保留 | 无 | `src/arona-clicker/content/economy/drop-tables.ts` |
| `src/arona-clicker/content/economy/gacha-pools.ts` | 0937 | 保留 | 无 | `src/arona-clicker/content/economy/gacha-pools.ts` |
| `src/arona-clicker/content/economy/items.ts` | 0937 | 保留 | 无 | `src/arona-clicker/content/economy/items.ts` |
| `src/arona-clicker/content/economy/shops.ts` | 0937 | 保留 | 无 | `src/arona-clicker/content/economy/shops.ts` |
| `src/arona-clicker/content/extras.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/extras.ts` |
| `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-actual-amount-threshold-example.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-actual-amount-threshold-example.ts` |
| `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-damage-applied-resource-example.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-damage-applied-resource-example.ts` |
| `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-damage-protection-example.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-damage-protection-example.ts` |
| `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-damage-reduction-example.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-damage-reduction-example.ts` |
| `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-effect-program-example.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-effect-program-example.ts` |
| `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-enemy-defeated-reward-example.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-enemy-defeated-reward-example.ts` |
| `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-heal-applied-resource-example.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-heal-applied-resource-example.ts` |
| `src/arona-clicker/content/gameplay-b/gameplay-b-map-datapack.ts` | 0947 | 保留 | 无 | `src/arona-clicker/content/gameplay-b/gameplay-b-map-datapack.ts` |
| `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-maprun-status-example.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-maprun-status-example.ts` |
| `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-prepared-tag-combo-example.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-prepared-tag-combo-example.ts` |
| `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-revive-example.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-revive-example.ts` |
| `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-status-damage-reward-example.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-status-damage-reward-example.ts` |
| `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-status-example.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-status-example.ts` |
| `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-status-expiry-reward-example.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-status-expiry-reward-example.ts` |
| `fd244af8:src/arona-clicker/content/gameplay-b/variant-training-content.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/content/gameplay-b/variant-training-content.ts` |
| `fd244af8:src/arona-clicker/content/gameplay-b/variant-training-scenario.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/content/gameplay-b/variant-training-scenario.ts` |
| `src/arona-clicker/content/index.ts` | 0939 | 修改 | G5, G6 | `src/arona-clicker/content/index.ts` |
| `src/arona-clicker/content/package-library.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/package-library.ts` |
| `src/arona-clicker/content/pics-assets.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/pics-assets.ts` |
| `src/arona-clicker/content/progression/color-equipments.ts` | 0938 | 保留 | 无 | `src/arona-clicker/content/progression/color-equipments.ts` |
| `src/arona-clicker/content/progression/colors.ts` | 0938 | 保留 | 无 | `src/arona-clicker/content/progression/colors.ts` |
| `src/arona-clicker/content/progression/cultivate-curves.ts` | 0938 | 保留 | 无 | `src/arona-clicker/content/progression/cultivate-curves.ts` |
| `src/arona-clicker/content/progression/enhancements.ts` | 0938 | 保留 | 无 | `src/arona-clicker/content/progression/enhancements.ts` |
| `src/arona-clicker/content/progression/gears.ts` | 0938 | 保留 | 无 | `src/arona-clicker/content/progression/gears.ts` |
| `src/arona-clicker/content/resource-definitions.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/resource-definitions.ts` |
| `src/arona-clicker/content/resources.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/resources.ts` |
| `src/arona-clicker/content/story/authored-story-catalog.ts` | 0940 | 修改 | G6 | `src/arona-clicker/content/story/authored-story-catalog.ts` |
| `src/arona-clicker/content/story/stories.ts` | 0940 | 保留 | 无 | `src/arona-clicker/content/story/stories.ts` |
| `src/arona-clicker/content/story/story-abydos-main.ts` | 0940 | 保留 | 无 | `src/arona-clicker/content/story/story-abydos-main.ts` |
| `src/arona-clicker/content/story/story-active-entries.ts` | 0940 | 保留 | 无 | `src/arona-clicker/content/story/story-active-entries.ts` |
| `src/arona-clicker/content/story/story-chains.ts` | 0940 | 保留 | 无 | `src/arona-clicker/content/story/story-chains.ts` |
| `src/arona-clicker/content/story/story-conversation-walls.ts` | 0940 | 保留 | 无 | `src/arona-clicker/content/story/story-conversation-walls.ts` |
| `src/arona-clicker/content/story/story-directory.ts` | 0940 | 拆分/保留原位 | G6 | `src/arona-clicker/content/story/story-directory.ts`；`src/arona-clicker/contracts/story/story-directory-view.ts` |
| `src/arona-clicker/content/story/story-hierarchy.ts` | 0940 | 拆分/保留原位 | G6 | `src/arona-clicker/content/story/story-hierarchy.ts`；`src/arona-clicker/contracts/story/story-hierarchy.ts` |
| `src/arona-clicker/content/story/story-hoshino.ts` | 0940 | 保留 | 无 | `src/arona-clicker/content/story/story-hoshino.ts` |
| `src/arona-clicker/content/story/story-millennium-main.ts` | 0940 | 保留 | 无 | `src/arona-clicker/content/story/story-millennium-main.ts` |
| `src/arona-clicker/content/story/story-passive-entries.ts` | 0940 | 保留 | 无 | `src/arona-clicker/content/story/story-passive-entries.ts` |
| `src/arona-clicker/content/story/story-pools.ts` | 0940 | 保留 | 无 | `src/arona-clicker/content/story/story-pools.ts` |
| `src/arona-clicker/content/story/story-regional-chat.ts` | 0940 | 保留 | 无 | `src/arona-clicker/content/story/story-regional-chat.ts` |
| `src/arona-clicker/content/story/story-schale-daily.ts` | 0940 | 保留 | 无 | `src/arona-clicker/content/story/story-schale-daily.ts` |
| `src/arona-clicker/content/story/story-schale-main.ts` | 0940 | 保留 | 无 | `src/arona-clicker/content/story/story-schale-main.ts` |
| `src/arona-clicker/content/story/story-shiroko.ts` | 0940 | 保留 | 无 | `src/arona-clicker/content/story/story-shiroko.ts` |
| `src/arona-clicker/content/theme-showcase.ts` | 0939 | 修改 | G5 | `src/arona-clicker/content/theme-showcase.ts` |
| `src/arona-clicker/content/triggers.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/triggers.ts` |
| `src/arona-clicker/content/world/areas.ts` | 0936 | 保留 | 无 | `src/arona-clicker/content/world/areas.ts` |
| `src/arona-clicker/content/world/inits.ts` | 0936 | 保留 | 无 | `src/arona-clicker/content/world/inits.ts` |
| `src/arona-clicker/content/world/spots.ts` | 0936 | 保留 | 无 | `src/arona-clicker/content/world/spots.ts` |
| `src/arona-clicker/contracts/character/availability-query.ts` | 0938 | 保留 | 无 | `src/arona-clicker/contracts/character/availability-query.ts` |
| `src/arona-clicker/contracts/character/character-progression.ts` | 0938 | 保留 | 无 | `src/arona-clicker/contracts/character/character-progression.ts` |
| `src/arona-clicker/contracts/character/roster-query.ts` | 0938 | 保留 | 无 | `src/arona-clicker/contracts/character/roster-query.ts` |
| `src/arona-clicker/contracts/character/star-settlement.ts` | 0938 | 修改 | G5 | `src/arona-clicker/contracts/character/star-settlement.ts` |
| `fd244af8:src/arona-clicker/contracts/character/variant-training-scenario.ts` | 0938 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/character/variant-training-scenario.ts` |
| `fd244af8:src/arona-clicker/contracts/character/variant-training.ts` | 0938 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/character/variant-training.ts` |
| `src/arona-clicker/contracts/character/variant-translation.ts` | 0938 | 保留 | 无 | `src/arona-clicker/contracts/character/variant-translation.ts` |
| `src/arona-clicker/contracts/economy/commerce-history.ts` | 0937 | 保留 | 无 | `src/arona-clicker/contracts/economy/commerce-history.ts` |
| `src/arona-clicker/contracts/economy/gacha-query.ts` | 0937 | 保留 | 无 | `src/arona-clicker/contracts/economy/gacha-query.ts` |
| `src/arona-clicker/contracts/economy/payment.ts` | 0937 | 保留 | 无 | `src/arona-clicker/contracts/economy/payment.ts` |
| `src/arona-clicker/contracts/economy/shop-query.ts` | 0937 | 修改 | G5 | `src/arona-clicker/contracts/economy/shop-query.ts` |
| `src/arona-clicker/contracts/index.ts` | 0927 | 修改 | G5 | `src/arona-clicker/contracts/index.ts` |
| `fd244af8:src/arona-clicker/contracts/map/map-cards.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/map/map-cards.ts` |
| `src/arona-clicker/contracts/map/map-content-resolver.ts` | 0947 | 保留 | 无 | `src/arona-clicker/contracts/map/map-content-resolver.ts` |
| `fd244af8:src/arona-clicker/contracts/map/map-effects.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/map/map-effects.ts` |
| `fd244af8:src/arona-clicker/contracts/map/map-entry.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/map/map-entry.ts` |
| `fd244af8:src/arona-clicker/contracts/map/map-relations.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/map/map-relations.ts` |
| `fd244af8:src/arona-clicker/contracts/map/map-run.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/map/map-run.ts` |
| `fd244af8:src/arona-clicker/contracts/operation/operation-action.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/operation/operation-action.ts` |
| `fd244af8:src/arona-clicker/contracts/operation/operation-beat.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/operation/operation-beat.ts` |
| `fd244af8:src/arona-clicker/contracts/operation/operation-content-resolver.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/operation/operation-content-resolver.ts` |
| `src/arona-clicker/contracts/operation/operation-observation.ts` | 0955 | 保留 | 无 | `src/arona-clicker/contracts/operation/operation-observation.ts` |
| `fd244af8:src/arona-clicker/contracts/operation/operation-participant.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/operation/operation-participant.ts` |
| `fd244af8:src/arona-clicker/contracts/operation/operation-resolution.ts` | 0954 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/operation/operation-resolution.ts` |
| `fd244af8:src/arona-clicker/contracts/operation/operation-save.ts` | 0955 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/operation/operation-save.ts` |
| `fd244af8:src/arona-clicker/contracts/operation/operation-scene-action.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/operation/operation-scene-action.ts` |
| `fd244af8:src/arona-clicker/contracts/operation/operation-skill.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/operation/operation-skill.ts` |
| `fd244af8:src/arona-clicker/contracts/operation/operation-view.ts` | 0955 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/operation/operation-view.ts` |
| `fd244af8:src/arona-clicker/contracts/operation/operation.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/operation/operation.ts` |
| `fd244af8:src/arona-clicker/contracts/operation/student-operation-profile.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/operation/student-operation-profile.ts` |
| `src/arona-clicker/contracts/presentation/entity-presentation-query.ts` | 0927 | 保留 | 无 | `src/arona-clicker/contracts/presentation/entity-presentation-query.ts` |
| `src/arona-clicker/contracts/presentation/pic-query.ts` | 0927 | 保留 | 无 | `src/arona-clicker/contracts/presentation/pic-query.ts` |
| `src/arona-clicker/contracts/progression/color-equipment-query.ts` | 0938 | 保留 | 无 | `src/arona-clicker/contracts/progression/color-equipment-query.ts` |
| `src/arona-clicker/contracts/progression/color-query.ts` | 0938 | 修改 | G2, G5 | `src/arona-clicker/contracts/progression/color-query.ts` |
| `src/arona-clicker/contracts/progression/gear-query.ts` | 0938 | 保留 | 无 | `src/arona-clicker/contracts/progression/gear-query.ts` |
| `src/arona-clicker/contracts/runtime/affector-query.ts` | 0927 | 保留 | 无 | `src/arona-clicker/contracts/runtime/affector-query.ts` |
| `src/arona-clicker/contracts/runtime/command-outcome.ts` | 0927 | 保留 | 无 | `src/arona-clicker/contracts/runtime/command-outcome.ts` |
| `src/arona-clicker/contracts/runtime/condition-query.ts` | 0927 | 保留 | 无 | `src/arona-clicker/contracts/runtime/condition-query.ts` |
| `src/arona-clicker/contracts/runtime/content-catalog.ts` | 0927 | 修改 | G6 | `src/arona-clicker/contracts/runtime/content-catalog.ts` |
| `src/arona-clicker/contracts/runtime/development-commands.ts` | 0927 | 保留 | 无 | `src/arona-clicker/contracts/runtime/development-commands.ts` |
| `src/arona-clicker/contracts/runtime/effect-mutation.ts` | 0927 | 保留 | 无 | `src/arona-clicker/contracts/runtime/effect-mutation.ts` |
| `src/arona-clicker/contracts/runtime/event-catalog.ts` | 0927 | 保留 | 无 | `src/arona-clicker/contracts/runtime/event-catalog.ts` |
| `src/arona-clicker/contracts/runtime/mutation.ts` | 0927 | 修改 | G5 | `src/arona-clicker/contracts/runtime/mutation.ts` |
| `src/arona-clicker/contracts/runtime/offline-production.ts` | 0937 | 保留 | 无 | `src/arona-clicker/contracts/runtime/offline-production.ts` |
| `src/arona-clicker/contracts/runtime/results.ts` | 0927 | 保留 | 无 | `src/arona-clicker/contracts/runtime/results.ts` |
| `src/arona-clicker/contracts/runtime/runtime-content.ts` | 0927 | 保留 | 无 | `src/arona-clicker/contracts/runtime/runtime-content.ts` |
| `src/arona-clicker/contracts/runtime/runtime.ts` | 0927 | 拆分/保留原位 | G5, G6 | `src/arona-clicker/contracts/runtime/game-read-model.ts`；`src/arona-clicker/contracts/runtime/map-run-query.ts`；`src/arona-clicker/contracts/runtime/runtime.ts` |
| `src/arona-clicker/contracts/runtime/save-checkpoint.ts` | 0931 | 保留 | 无 | `src/arona-clicker/contracts/runtime/save-checkpoint.ts` |
| `src/arona-clicker/contracts/runtime/save-codec.ts` | 0931 | 保留 | 无 | `src/arona-clicker/contracts/runtime/save-codec.ts` |
| `src/arona-clicker/contracts/runtime/save-data.ts` | 0931 | 保留 | 无 | `src/arona-clicker/contracts/runtime/save-data.ts` |
| `src/arona-clicker/contracts/runtime/step-retry.ts` | 0932 | 保留 | 无 | `src/arona-clicker/contracts/runtime/step-retry.ts` |
| `src/arona-clicker/contracts/runtime/story-authoring.ts` | 0946 | 修改 | G5, G6 | `src/arona-clicker/contracts/runtime/story-authoring.ts` |
| `src/arona-clicker/contracts/runtime/story-node-playback.ts` | 0943 | 保留 | 无 | `src/arona-clicker/contracts/runtime/story-node-playback.ts` |
| `src/arona-clicker/contracts/runtime/story-presentation.ts` | 0946 | 保留 | 无 | `src/arona-clicker/contracts/runtime/story-presentation.ts` |
| `src/arona-clicker/contracts/runtime/value-query.ts` | 0927 | 保留 | 无 | `src/arona-clicker/contracts/runtime/value-query.ts` |
| `src/arona-clicker/contracts/runtime/view.ts` | 0927 | 保留 | 无 | `src/arona-clicker/contracts/runtime/view.ts` |
| `src/arona-clicker/contracts/story/story-query.ts` | 0946 | 修改 | G6 | `src/arona-clicker/contracts/story/story-query.ts` |
| `src/arona-clicker/contracts/world/area-map-query.ts` | 0936 | 保留 | 无 | `src/arona-clicker/contracts/world/area-map-query.ts` |
| `src/arona-clicker/contracts/world/spot-query.ts` | 0936 | 保留 | 无 | `src/arona-clicker/contracts/world/spot-query.ts` |
| `src/arona-clicker/contracts/world/world-catalog.ts` | 0936 | 保留 | 无 | `src/arona-clicker/contracts/world/world-catalog.ts` |
| `src/arona-clicker/index.ts` | 0939 | 修改 | G6 | `src/arona-clicker/index.ts` |
| `src/arona-clicker/read-model/achievement-view.ts` | 0938 | 拆分/保留原位 | G5 | `src/arona-clicker/contracts/runtime/achievement-query.ts`；`src/arona-clicker/read-model/achievement-view.ts` |
| `src/arona-clicker/read-model/game-view-builder.ts` | 0927 | 保留 | 无 | `src/arona-clicker/read-model/game-view-builder.ts` |
| `src/arona-clicker/read-model/story-directory-view.ts` | 0946 | 修改 | G6 | `src/arona-clicker/read-model/story-directory-view.ts` |
| `src/arona-clicker/runtime/checkpoint-json.ts` | 0931 | 保留 | 无 | `src/arona-clicker/runtime/checkpoint-json.ts` |
| `src/arona-clicker/runtime/checkpoint-resource-wallets.ts` | 0931 | 保留 | 无 | `src/arona-clicker/runtime/checkpoint-resource-wallets.ts` |
| `src/arona-clicker/runtime/command-commit.ts` | 0932 | 拆分/保留原位 | G5 | `src/arona-clicker/runtime/command-commit.ts`；`src/arona-clicker/runtime/command-delivery.ts` |
| `src/arona-clicker/runtime/current-save-codec.ts` | 0931 | 保留 | 无 | `src/arona-clicker/runtime/current-save-codec.ts` |
| `src/arona-clicker/runtime/game-write-gate.ts` | 0932 | 保留 | 无 | `src/arona-clicker/runtime/game-write-gate.ts` |
| `src/arona-clicker/runtime/owned-affector-sources.ts` | 0932 | 保留 | 无 | `src/arona-clicker/runtime/owned-affector-sources.ts` |
| `src/arona-clicker/runtime/player-checkpoint-facts.ts` | 0931 | 保留 | 无 | `src/arona-clicker/runtime/player-checkpoint-facts.ts` |
| `src/arona-clicker/runtime/restore-plan.ts` | 0931 | 保留 | 无 | `src/arona-clicker/runtime/restore-plan.ts` |
| `src/arona-clicker/runtime/runtime-adoption.ts` | 0930 | 修改 | G8 | `src/arona-clicker/runtime/runtime-adoption.ts` |
| `src/arona-clicker/runtime/runtime-author-candidate.ts` | 0930 | 保留 | 无 | `src/arona-clicker/runtime/runtime-author-candidate.ts` |
| `src/arona-clicker/runtime/runtime-checkpoint-domains.ts` | 0931 | 保留 | 无 | `src/arona-clicker/runtime/runtime-checkpoint-domains.ts` |
| `src/arona-clicker/runtime/runtime-checkpoint-state.ts` | 0931 | 保留 | 无 | `src/arona-clicker/runtime/runtime-checkpoint-state.ts` |
| `src/arona-clicker/runtime/runtime-commands.ts` | 0927 | 拆分/保留原位 | G5, G6 | `src/arona-clicker/contracts/presentation/theme-runtime-commands.ts`；`src/arona-clicker/runtime/runtime-commands.ts` |
| `src/arona-clicker/runtime/runtime-development-commands.ts` | 0927 | 修改 | G8 | `src/arona-clicker/runtime/runtime-development-commands.ts` |
| `src/arona-clicker/runtime/runtime-game-instance.ts` | 0928 | 拆分/保留原位 | G1, G5, G6, G7 | `src/arona-clicker/runtime/prepare-current-restore.ts`；`src/arona-clicker/runtime/runtime-effect-binding.ts`；`src/arona-clicker/runtime/runtime-game-instance.ts`；`src/arona-clicker/runtime/runtime-variant-binding.ts`；`fd244af8:src/arona-clicker/services/map/projection/map-entry.ts`；`src/arona-clicker/services/story/isolated-story-preview.ts` |
| `src/arona-clicker/runtime/runtime-game-surface.ts` | 0927 | 修改 | G8 | `src/arona-clicker/runtime/runtime-game-surface.ts` |
| `src/arona-clicker/runtime/runtime-installation.ts` | 0928 | 保留 | 无 | `src/arona-clicker/runtime/runtime-installation.ts` |
| `src/arona-clicker/runtime/runtime-options.ts` | 0928 | 保留 | 无 | `src/arona-clicker/runtime/runtime-options.ts` |
| `src/arona-clicker/runtime/runtime-reset.ts` | 0929 | 保留 | 无 | `src/arona-clicker/runtime/runtime-reset.ts` |
| `src/arona-clicker/runtime/runtime-save-codec.ts` | 0931 | 保留 | 无 | `src/arona-clicker/runtime/runtime-save-codec.ts` |
| `src/arona-clicker/runtime/runtime-save.ts` | 0931 | 保留 | 无 | `src/arona-clicker/runtime/runtime-save.ts` |
| `src/arona-clicker/runtime/runtime-ui-host.ts` | 0927 | 修改 | G5 | `src/arona-clicker/runtime/runtime-ui-host.ts` |
| `src/arona-clicker/runtime/runtime-ui-read-model.ts` | 0927 | 拆分/保留原位 | G5 | `src/arona-clicker/contracts/runtime/ui-read-model.ts`；`src/arona-clicker/runtime/runtime-ui-read-model.ts` |
| `src/arona-clicker/runtime/runtime-wiring.ts` | 0928 | 修改 | G1, G5 | `src/arona-clicker/runtime/runtime-wiring.ts` |
| `src/arona-clicker/runtime/runtime.ts` | 0929 | 拆分/保留原位 | G2, G5, G6, G8 | `src/arona-clicker/contracts/runtime/author-file-version.ts`；`src/arona-clicker/runtime/committed-progress.ts`；`src/arona-clicker/runtime/prepare-adoption-working.ts`；`src/arona-clicker/runtime/publish-prepared-adoption.ts`；`src/arona-clicker/runtime/runtime-ownership.ts`；`src/arona-clicker/runtime/runtime-world-preparation.ts`；`src/arona-clicker/runtime/runtime-world-transition.ts`；`src/arona-clicker/runtime/runtime.ts`；`src/arona-clicker/runtime/working-story-preview-preparation.ts` |
| `src/arona-clicker/runtime/saved-progress-summary.ts` | 0931 | 拆分/保留原位 | G5 | `src/arona-clicker/contracts/runtime/progress-port.ts`；`src/arona-clicker/runtime/saved-progress-summary.ts` |
| `src/arona-clicker/runtime/session-restore-bindings.ts` | 0931 | 保留 | 无 | `src/arona-clicker/runtime/session-restore-bindings.ts` |
| `b1796308:src/arona-clicker/runtime/story-node-playback.ts` | 0943 | 退役 | G6 | 无（退休） |
| `src/arona-clicker/services/character/affection-system.ts` | 0938 | 保留 | 无 | `src/arona-clicker/services/character/affection-system.ts` |
| `src/arona-clicker/services/character/chara-profile-resolver.ts` | 0938 | 修改 | G5 | `src/arona-clicker/services/character/chara-profile-resolver.ts` |
| `src/arona-clicker/services/character/chara-profile-service.ts` | 0938 | 修改 | G5 | `src/arona-clicker/services/character/chara-profile-service.ts` |
| `src/arona-clicker/services/character/character-availability.ts` | 0938 | 修改 | G5 | `src/arona-clicker/services/character/character-availability.ts` |
| `src/arona-clicker/services/character/character-system.ts` | 0938 | 保留 | 无 | `src/arona-clicker/services/character/character-system.ts` |
| `src/arona-clicker/services/character/roster-system.ts` | 0938 | 修改 | G5 | `src/arona-clicker/services/character/roster-system.ts` |
| `src/arona-clicker/services/character/star-settlement.ts` | 0938 | 拆分/保留原位 | G5 | `src/arona-clicker/services/character/star-settlement-plan.ts`；`src/arona-clicker/services/character/star-settlement.ts` |
| `fd244af8:src/arona-clicker/services/character/variant-training-scenario.ts` | 0938 | 保留 | 无 | `fd244af8:src/arona-clicker/services/character/variant-training-scenario.ts` |
| `fd244af8:src/arona-clicker/services/character/variant-training-service.ts` | 0938 | 保留 | 无 | `fd244af8:src/arona-clicker/services/character/variant-training-service.ts` |
| `src/arona-clicker/services/character/variant-translation-rules.ts` | 0938 | 保留 | 无 | `src/arona-clicker/services/character/variant-translation-rules.ts` |
| `src/arona-clicker/services/character/variant-translation-service.ts` | 0938 | 保留 | 无 | `src/arona-clicker/services/character/variant-translation-service.ts` |
| `src/arona-clicker/services/economy/commerce-decision-window.ts` | 0937 | 保留 | 无 | `src/arona-clicker/services/economy/commerce-decision-window.ts` |
| `src/arona-clicker/services/economy/gacha-random.ts` | 0937 | 保留 | 无 | `src/arona-clicker/services/economy/gacha-random.ts` |
| `src/arona-clicker/services/economy/gacha-service.ts` | 0937 | 拆分/保留原位 | G5 | `src/arona-clicker/services/economy/gacha-service.ts`；`src/arona-clicker/services/economy/gacha-unit-plan.ts` |
| `src/arona-clicker/services/economy/item-service.ts` | 0937 | 保留 | 无 | `src/arona-clicker/services/economy/item-service.ts` |
| `src/arona-clicker/services/economy/loot-system.ts` | 0937 | 保留 | 无 | `src/arona-clicker/services/economy/loot-system.ts` |
| `src/arona-clicker/services/economy/passive-pool-system.ts` | 0937 | 保留 | 无 | `src/arona-clicker/services/economy/passive-pool-system.ts` |
| `src/arona-clicker/services/economy/payment-accounts.ts` | 0937 | 保留 | 无 | `src/arona-clicker/services/economy/payment-accounts.ts` |
| `src/arona-clicker/services/economy/payment-authorization.ts` | 0937 | 保留 | 无 | `src/arona-clicker/services/economy/payment-authorization.ts` |
| `src/arona-clicker/services/economy/payment-reaction-ledger.ts` | 0937 | 保留 | 无 | `src/arona-clicker/services/economy/payment-reaction-ledger.ts` |
| `src/arona-clicker/services/economy/payment-service.ts` | 0937 | 保留 | 无 | `src/arona-clicker/services/economy/payment-service.ts` |
| `src/arona-clicker/services/economy/production-credit.ts` | 0937 | 保留 | 无 | `src/arona-clicker/services/economy/production-credit.ts` |
| `src/arona-clicker/services/economy/shop-service.ts` | 0937 | 拆分/保留原位 | G5 | `src/arona-clicker/services/economy/shop-quote.ts`；`src/arona-clicker/services/economy/shop-service.ts` |
| `src/arona-clicker/services/index.ts` | 0939 | 保留 | 无 | `src/arona-clicker/services/index.ts` |
| `fd244af8:src/arona-clicker/services/map/gameplay-b-action-preview-resolver.ts` | 0949 | 拆分/保留原位 | G7 | `fd244af8:src/arona-clicker/services/map/gameplay-b-action-preview-contract.ts`；`fd244af8:src/arona-clicker/services/map/gameplay-b-action-preview-resolver.ts`；`fd244af8:src/arona-clicker/services/map/gameplay-b-preview-card-targets.ts`；`fd244af8:src/arona-clicker/services/map/gameplay-b-preview-enemy-actions.ts`；`fd244af8:src/arona-clicker/services/map/gameplay-b-preview-input.ts`；`fd244af8:src/arona-clicker/services/map/gameplay-b-preview-party-actions.ts` |
| `fd244af8:src/arona-clicker/services/map/gameplay-b-ag1-scheduler.ts` | 0949 | 保留 | 无 | `fd244af8:src/arona-clicker/services/map/gameplay-b-ag1-scheduler.ts` |
| `fd244af8:src/arona-clicker/services/map/gameplay-b-ag1-source-adapter.ts` | 0949 | 修改 | G7 | `fd244af8:src/arona-clicker/services/map/gameplay-b-ag1-source-adapter.ts` |
| `fd244af8:src/arona-clicker/services/map/gameplay-b-effect-rng.ts` | 0949 | 保留 | 无 | `fd244af8:src/arona-clicker/services/map/gameplay-b-effect-rng.ts` |
| `fd244af8:src/arona-clicker/services/map/gameplay-b-hand-resolver.ts` | 0949 | 保留 | 无 | `fd244af8:src/arona-clicker/services/map/gameplay-b-hand-resolver.ts` |
| `fd244af8:src/arona-clicker/services/map/gameplay-b-target-selection.ts` | 0949 | 修改 | G8 | `fd244af8:src/arona-clicker/services/map/gameplay-b-target-selection.ts` |
| `fd244af8:src/arona-clicker/services/map/map-card-catalog.ts` | 0947 | 修改 | G7 | `fd244af8:src/arona-clicker/services/map/map-card-catalog.ts` |
| `fd244af8:src/arona-clicker/services/map/map-card-effects.ts` | 0949 | 保留 | 无 | `fd244af8:src/arona-clicker/services/map/map-card-effects.ts` |
| `fd244af8:src/arona-clicker/services/map/map-edge-conditions.ts` | 0952 | 保留 | 无 | `fd244af8:src/arona-clicker/services/map/map-edge-conditions.ts` |
| `fd244af8:src/arona-clicker/services/map/map-effect-planner.ts` | 0949 | 拆分/保留原位 | G7, G8 | `fd244af8:src/arona-clicker/services/map/map-effect-hit-instruction.ts`；`fd244af8:src/arona-clicker/services/map/map-effect-input.ts`；`fd244af8:src/arona-clicker/services/map/map-effect-planner-shared.ts`；`fd244af8:src/arona-clicker/services/map/map-effect-planner.ts`；`fd244af8:src/arona-clicker/services/map/map-effect-status-instructions.ts`；`fd244af8:src/arona-clicker/services/map/map-effect-target-set.ts`；`fd244af8:src/arona-clicker/services/map/map-effect-trigger-planning.ts` |
| `fd244af8:src/arona-clicker/services/map/map-effect-receipt-validator.ts` | 0951 | 拆分/保留原位 | G7 | `fd244af8:src/arona-clicker/services/map/map-effect-receipt-common.ts`；`fd244af8:src/arona-clicker/services/map/map-effect-receipt-e2.ts`；`fd244af8:src/arona-clicker/services/map/map-effect-receipt-hp.ts`；`fd244af8:src/arona-clicker/services/map/map-effect-receipt-resource.ts`；`fd244af8:src/arona-clicker/services/map/map-effect-receipt-sources.ts`；`fd244af8:src/arona-clicker/services/map/map-effect-receipt-state.ts`；`fd244af8:src/arona-clicker/services/map/map-effect-receipt-validator.ts` |
| `fd244af8:src/arona-clicker/services/map/map-effect-summary.ts` | 0952 | 保留 | 无 | `fd244af8:src/arona-clicker/services/map/map-effect-summary.ts` |
| `fd244af8:src/arona-clicker/services/map/map-encounter-confirmation.ts` | 0949 | 保留 | 无 | `fd244af8:src/arona-clicker/services/map/map-encounter-confirmation.ts` |
| `fd244af8:src/arona-clicker/services/map/map-encounter-locals.ts` | 0949 | 保留 | 无 | `fd244af8:src/arona-clicker/services/map/map-encounter-locals.ts` |
| `fd244af8:src/arona-clicker/services/map/map-encounter-statuses.ts` | 0949 | 保留 | 无 | `fd244af8:src/arona-clicker/services/map/map-encounter-statuses.ts` |
| `fd244af8:src/arona-clicker/services/map/map-relation-projector.ts` | 0949 | 保留 | 无 | `fd244af8:src/arona-clicker/services/map/map-relation-projector.ts` |
| `src/arona-clicker/services/map/map-run-service.ts` | 0948 | 拆分/保留原位 | G7 | `fd244af8:src/arona-clicker/services/map/map-ag1-effect-ledger.ts`；`fd244af8:src/arona-clicker/services/map/map-ag1-encounter-plan.ts`；`fd244af8:src/arona-clicker/services/map/map-ag1-round-preparation.ts`；`fd244af8:src/arona-clicker/services/map/map-ag1-source-outcome.ts`；`fd244af8:src/arona-clicker/services/map/map-ag1-source-schedule.ts`；`fd244af8:src/arona-clicker/services/map/map-encounter-commit-assembly.ts`；`fd244af8:src/arona-clicker/services/map/map-encounter-draft-restore.ts`；`fd244af8:src/arona-clicker/services/map/map-encounter-history-restore.ts`；`fd244af8:src/arona-clicker/services/map/map-encounter-plan.ts`；`fd244af8:src/arona-clicker/services/map/map-encounter-receipt-header.ts`；`fd244af8:src/arona-clicker/services/map/map-encounter-receipt-settlements.ts`；`fd244af8:src/arona-clicker/services/map/map-encounter-restore.ts`；`fd244af8:src/arona-clicker/services/map/map-encounter-settlement.ts`；`fd244af8:src/arona-clicker/services/map/map-grouped-encounter-actions.ts`；`fd244af8:src/arona-clicker/services/map/map-grouped-encounter-ledger.ts`；`fd244af8:src/arona-clicker/services/map/map-grouped-encounter-plan.ts`；`fd244af8:src/arona-clicker/services/map/map-grouped-encounter-program.ts`；`fd244af8:src/arona-clicker/services/map/map-grouped-encounter-trace.ts`；`fd244af8:src/arona-clicker/services/map/map-restore-equality.ts`；`fd244af8:src/arona-clicker/services/map/map-run-facts.ts`；`fd244af8:src/arona-clicker/services/map/map-run-model.ts`；`fd244af8:src/arona-clicker/services/map/map-run-node.ts`；`fd244af8:src/arona-clicker/services/map/map-run-progression.ts`；`fd244af8:src/arona-clicker/services/map/map-run-resources.ts`；`fd244af8:src/arona-clicker/services/map/map-run-restore.ts`；`src/arona-clicker/services/map/map-run-service.ts`；`fd244af8:src/arona-clicker/services/map/map-run-shop.ts`；`fd244af8:src/arona-clicker/services/map/map-run-snapshot.ts` |
| `fd244af8:src/arona-clicker/services/map/projection/activity-view.ts` | 0952 | 保留 | 无 | `fd244af8:src/arona-clicker/services/map/projection/activity-view.ts` |
| `fd244af8:src/arona-clicker/services/map/projection/encounter-view.ts` | 0952 | 修改 | G7 | `fd244af8:src/arona-clicker/services/map/projection/encounter-view.ts` |
| `fd244af8:src/arona-clicker/services/map/projection/receipt-view.ts` | 0952 | 保留 | 无 | `fd244af8:src/arona-clicker/services/map/projection/receipt-view.ts` |
| `fd244af8:src/arona-clicker/services/map/projection/result-view.ts` | 0952 | 修改 | G7 | `fd244af8:src/arona-clicker/services/map/projection/result-view.ts` |
| `fd244af8:src/arona-clicker/services/map/projection/source-view.ts` | 0952 | 修改 | G7 | `fd244af8:src/arona-clicker/services/map/projection/source-view.ts` |
| `fd244af8:src/arona-clicker/services/map/projection/view-helpers.ts` | 0952 | 修改 | G7 | `fd244af8:src/arona-clicker/services/map/projection/view-helpers.ts` |
| `fd244af8:src/arona-clicker/services/map/projection/workspace-query.ts` | 0952 | 修改 | G7 | `fd244af8:src/arona-clicker/services/map/projection/workspace-query.ts` |
| `src/arona-clicker/services/map/registry-map-content-resolver.ts` | 0947 | 保留 | 无 | `src/arona-clicker/services/map/registry-map-content-resolver.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-action-content-validation.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/operation-action-content-validation.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-card-candidate-resolver.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/operation-card-candidate-resolver.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-combination-resolver.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/operation-combination-resolver.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-definition-validation.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/operation-definition-validation.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-entry-service.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/operation-entry-service.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-intervention-preview.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/operation-intervention-preview.ts` |
| `src/arona-clicker/services/operation/operation-observation.ts` | 0955 | 保留 | 无 | `src/arona-clicker/services/operation/operation-observation.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-participant-admission.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/operation-participant-admission.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-plan-preparation.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/operation-plan-preparation.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-player-scene-deck.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/operation-player-scene-deck.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-progress-evaluator.ts` | 0954 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/operation-progress-evaluator.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-resolution-planner.ts` | 0954 | 修改 | G7 | `fd244af8:src/arona-clicker/services/operation/operation-resolution-planner.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-route-evaluator.ts` | 0954 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/operation-route-evaluator.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-runtime-service.ts` | 0954 | 拆分/保留原位 | G7 | `fd244af8:src/arona-clicker/services/operation/operation-resolution-write.ts`；`fd244af8:src/arona-clicker/services/operation/operation-reward-claim.ts`；`fd244af8:src/arona-clicker/services/operation/operation-run-admission.ts`；`fd244af8:src/arona-clicker/services/operation/operation-run-checkpoint-validation.ts`；`fd244af8:src/arona-clicker/services/operation/operation-run-construction.ts`；`fd244af8:src/arona-clicker/services/operation/operation-run-intervention.ts`；`fd244af8:src/arona-clicker/services/operation/operation-run-model.ts`；`fd244af8:src/arona-clicker/services/operation/operation-run-progress.ts`；`fd244af8:src/arona-clicker/services/operation/operation-run-restore.ts`；`fd244af8:src/arona-clicker/services/operation/operation-run-scene.ts`；`fd244af8:src/arona-clicker/services/operation/operation-run-tactical.ts`；`fd244af8:src/arona-clicker/services/operation/operation-run-transitions.ts`；`fd244af8:src/arona-clicker/services/operation/operation-runtime-service.ts`；`fd244af8:src/arona-clicker/services/operation/operation-scene-planning.ts`；`fd244af8:src/arona-clicker/services/operation/operation-step-command.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-tactical-definition-validation.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/operation-tactical-definition-validation.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-tactical-rng.ts` | 0954 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/operation-tactical-rng.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-target-selection.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/operation-target-selection.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-view-projector.ts` | 0955 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/operation-view-projector.ts` |
| `fd244af8:src/arona-clicker/services/operation/registry-operation-content-resolver.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/registry-operation-content-resolver.ts` |
| `fd244af8:src/arona-clicker/services/operation/student-operation-profile-resolver.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/student-operation-profile-resolver.ts` |
| `src/arona-clicker/services/presentation/entity-presentation-service.ts` | 0939 | 修改 | G5 | `src/arona-clicker/services/presentation/entity-presentation-service.ts` |
| `src/arona-clicker/services/presentation/next-theme-content.ts` | 0939 | 拆分/保留原位 | G5 | `src/arona-clicker/contracts/presentation/theme-content.ts`；`src/arona-clicker/services/presentation/next-theme-content.ts` |
| `src/arona-clicker/services/presentation/next-theme-input.ts` | 0939 | 拆分/保留原位 | G5 | `src/arona-clicker/contracts/presentation/theme-input.ts`；`src/arona-clicker/services/presentation/next-theme-input.ts` |
| `src/arona-clicker/services/presentation/theme-content-editor-service.ts` | 0939 | 修改 | G5 | `src/arona-clicker/services/presentation/theme-content-editor-service.ts` |
| `src/arona-clicker/services/presentation/user-theme-layer-service.ts` | 0939 | 保留 | 无 | `src/arona-clicker/services/presentation/user-theme-layer-service.ts` |
| `src/arona-clicker/services/presentation/user-theme-service.ts` | 0939 | 保留 | 无 | `src/arona-clicker/services/presentation/user-theme-service.ts` |
| `src/arona-clicker/services/progression/color-equipment-system.ts` | 0938 | 修改 | G5 | `src/arona-clicker/services/progression/color-equipment-system.ts` |
| `src/arona-clicker/services/progression/color-system.ts` | 0938 | 拆分/保留原位 | G2, G5 | `src/arona-clicker/contracts/presentation/theme-runtime-commands.ts`；`src/arona-clicker/services/presentation/legacy-theme-rules.ts`；`src/arona-clicker/services/presentation/stored-theme-materialization.ts`；`src/arona-clicker/services/progression/color-system.ts` |
| `src/arona-clicker/services/progression/color-unlock-reactor.ts` | 0938 | 保留 | 无 | `src/arona-clicker/services/progression/color-unlock-reactor.ts` |
| `src/arona-clicker/services/progression/cultivate-system.ts` | 0938 | 保留 | 无 | `src/arona-clicker/services/progression/cultivate-system.ts` |
| `src/arona-clicker/services/progression/enhancement-service.ts` | 0938 | 保留 | 无 | `src/arona-clicker/services/progression/enhancement-service.ts` |
| `src/arona-clicker/services/progression/gear-system.ts` | 0938 | 修改 | G5 | `src/arona-clicker/services/progression/gear-system.ts` |
| `src/arona-clicker/services/runtime/datapack-workspace-view.ts` | 0930 | 保留 | 无 | `src/arona-clicker/services/runtime/datapack-workspace-view.ts` |
| `src/arona-clicker/services/runtime/debug-labels.ts` | 0927 | 保留 | 无 | `src/arona-clicker/services/runtime/debug-labels.ts` |
| `src/arona-clicker/services/runtime/pack-configuration-session.ts` | 0930 | 保留 | 无 | `src/arona-clicker/services/runtime/pack-configuration-session.ts` |
| `src/arona-clicker/services/runtime/runtime-content-coordinator.ts` | 0930 | 保留 | 无 | `src/arona-clicker/services/runtime/runtime-content-coordinator.ts` |
| `src/arona-clicker/services/runtime/runtime-effect-reactor.ts` | 0932 | 保留 | 无 | `src/arona-clicker/services/runtime/runtime-effect-reactor.ts` |
| `src/arona-clicker/services/runtime/step-retry.ts` | 0932 | 保留 | 无 | `src/arona-clicker/services/runtime/step-retry.ts` |
| `src/arona-clicker/services/story/chat-flow-service.ts` | 0943 | 保留 | 无 | `src/arona-clicker/services/story/chat-flow-service.ts` |
| `src/arona-clicker/services/story/completion-effect-plan.ts` | 0944 | 修改 | G6 | `src/arona-clicker/services/story/completion-effect-plan.ts` |
| `src/arona-clicker/services/story/story-availability-delivery-mount.ts` | 0940 | 修改 | G6 | `src/arona-clicker/services/story/story-availability-delivery-mount.ts` |
| `src/arona-clicker/services/story/story-effect-binding.ts` | 0941 | 保留 | 无 | `src/arona-clicker/services/story/story-effect-binding.ts` |
| `src/arona-clicker/services/story/story-entry-reaction-mount.ts` | 0940 | 修改 | G6 | `src/arona-clicker/services/story/story-entry-reaction-mount.ts` |
| `src/arona-clicker/services/story/story-entry-selection.ts` | 0940 | 拆分/保留原位 | G6 | `src/arona-clicker/services/story/story-cursor-recovery.ts`；`src/arona-clicker/services/story/story-entry-eligibility.ts`；`src/arona-clicker/services/story/story-entry-facts.ts`；`src/arona-clicker/services/story/story-entry-selection.ts` |
| `src/arona-clicker/services/story/story-follow-up-mount.ts` | 0941 | 修改 | G6 | `src/arona-clicker/services/story/story-follow-up-mount.ts` |
| `src/arona-clicker/services/story/story-node-action-host.ts` | 0943 | 拆分/保留原位 | G6 | `src/arona-clicker/services/story/story-node-action-host.ts`；`src/arona-clicker/services/story/story-presentation-effect-policy.ts` |
| `src/arona-clicker/services/story/story-node-player.ts` | 0943 | 保留 | 无 | `src/arona-clicker/services/story/story-node-player.ts` |
| `src/arona-clicker/services/story/story-node-presentation-host.ts` | 0943 | 保留 | 无 | `src/arona-clicker/services/story/story-node-presentation-host.ts` |
| `src/arona-clicker/services/story/story-node-session.ts` | 0942 | 保留 | 无 | `src/arona-clicker/services/story/story-node-session.ts` |
| `src/arona-clicker/services/story/story-playback-coordinator.ts` | 0942 | 保留 | 无 | `src/arona-clicker/services/story/story-playback-coordinator.ts` |
| `src/arona-clicker/services/story/story-playback-snapshot.ts` | 0945 | 修改 | G6 | `src/arona-clicker/services/story/story-playback-snapshot.ts` |
| `src/arona-clicker/services/story/story-press-random.ts` | 0943 | 保留 | 无 | `src/arona-clicker/services/story/story-press-random.ts` |
| `src/arona-clicker/services/story/story-preview-conditions.ts` | 0940 | 修改 | G6 | `src/arona-clicker/services/story/story-preview-conditions.ts` |
| `src/arona-clicker/services/story/story-rewards.ts` | 0944 | 修改 | G6 | `src/arona-clicker/services/story/story-rewards.ts` |
| `src/arona-clicker/services/story/story-service.ts` | 0942 | 拆分/保留原位 | G6, G8 | `src/arona-clicker/services/story/story-completion.ts`；`src/arona-clicker/services/story/story-cursor-recovery.ts`；`src/arona-clicker/services/story/story-effect-handoff.ts`；`src/arona-clicker/services/story/story-effect-queue.ts`；`src/arona-clicker/services/story/story-effect-request.ts`；`src/arona-clicker/services/story/story-entry-eligibility.ts`；`src/arona-clicker/services/story/story-entry-facts.ts`；`src/arona-clicker/services/story/story-input-receipts.ts`；`src/arona-clicker/services/story/story-node-input.ts`；`src/arona-clicker/services/story/story-service.ts`；`src/arona-clicker/services/story/story-session-lifecycle.ts` |
| `src/arona-clicker/services/world/area-map-commands.ts` | 0936 | 保留 | 无 | `src/arona-clicker/services/world/area-map-commands.ts` |
| `src/arona-clicker/services/world/area-map-query.ts` | 0936 | 保留 | 无 | `src/arona-clicker/services/world/area-map-query.ts` |
| `src/arona-clicker/services/world/area-travel-routes.ts` | 0936 | 修改 | G5 | `src/arona-clicker/services/world/area-travel-routes.ts` |
| `src/arona-clicker/services/world/information-reveal-adapter.ts` | 0936 | 保留 | 无 | `src/arona-clicker/services/world/information-reveal-adapter.ts` |
| `src/arona-clicker/services/world/information-reveal-domain.ts` | 0936 | 保留 | 无 | `src/arona-clicker/services/world/information-reveal-domain.ts` |
| `src/arona-clicker/services/world/init-mount.ts` | 0936 | 保留 | 无 | `src/arona-clicker/services/world/init-mount.ts` |
| `src/arona-clicker/services/world/init-service.ts` | 0936 | 拆分/保留原位 | G5 | `src/arona-clicker/contracts/world/init-purchase.ts`；`src/arona-clicker/services/economy/init-purchase-service.ts`；`src/arona-clicker/services/world/area-travel-service.ts`；`src/arona-clicker/services/world/entry-effects.ts`；`src/arona-clicker/services/world/init-service.ts` |
| `src/arona-clicker/services/world/milestone-adapter.ts` | 0936 | 保留 | 无 | `src/arona-clicker/services/world/milestone-adapter.ts` |
| `src/arona-clicker/services/world/milestone-domain.ts` | 0936 | 保留 | 无 | `src/arona-clicker/services/world/milestone-domain.ts` |
| `src/arona-clicker/services/world/offline-production.ts` | 0937 | 保留 | 无 | `src/arona-clicker/services/world/offline-production.ts` |
| `src/arona-clicker/services/world/offline-window.ts` | 0937 | 保留 | 无 | `src/arona-clicker/services/world/offline-window.ts` |
| `src/arona-clicker/services/world/runtime-world-content-coordinator.ts` | 0936 | 保留 | 无 | `src/arona-clicker/services/world/runtime-world-content-coordinator.ts` |
| `src/arona-clicker/services/world/spot-content-service.ts` | 0936 | 保留 | 无 | `src/arona-clicker/services/world/spot-content-service.ts` |
| `src/arona-clicker/services/world/spot-functionality.ts` | 0936 | 保留 | 无 | `src/arona-clicker/services/world/spot-functionality.ts` |
| `src/arona-clicker/services/world/spot-growth-preview.ts` | 0937 | 修改 | G1 | `src/arona-clicker/services/world/spot-growth-preview.ts` |
| `src/arona-clicker/services/world/spot-service.ts` | 0937 | 拆分/保留原位 | G5 | `src/arona-clicker/services/world/spot-click-plan.ts`；`src/arona-clicker/services/world/spot-service.ts` |
| `src/arona-clicker/services/world/spot-yield-expression.ts` | 0937 | 保留 | 无 | `src/arona-clicker/services/world/spot-yield-expression.ts` |
| `src/arona-clicker/services/world/watch-registrations.ts` | 0936 | 保留 | 无 | `src/arona-clicker/services/world/watch-registrations.ts` |
| `src/arona-clicker/state/character-history.ts` | 0932 | 保留 | 无 | `src/arona-clicker/state/character-history.ts` |
| `src/arona-clicker/state/command-state-draft.ts` | 0932 | 修改 | G5 | `src/arona-clicker/state/command-state-draft.ts` |
| `src/arona-clicker/state/effect-ops.ts` | 0932 | 保留 | 无 | `src/arona-clicker/state/effect-ops.ts` |
| `src/arona-clicker/state/init-savepoint.ts` | 0932 | 保留 | 无 | `src/arona-clicker/state/init-savepoint.ts` |
| `src/arona-clicker/state/per-init-fields.ts` | 0932 | 保留 | 无 | `src/arona-clicker/state/per-init-fields.ts` |
| `src/arona-clicker/state/progress-owner.ts` | 0932 | 保留 | 无 | `src/arona-clicker/state/progress-owner.ts` |
| `src/arona-clicker/state/resource-balances.ts` | 0932 | 保留 | 无 | `src/arona-clicker/state/resource-balances.ts` |
| `src/arona-clicker/state/snapshot.ts` | 0932 | 保留 | 无 | `src/arona-clicker/state/snapshot.ts` |
| `src/arona-clicker/state/state-factory.ts` | 0932 | 保留 | 无 | `src/arona-clicker/state/state-factory.ts` |
| `src/arona-clicker/state/state-mutation-service.ts` | 0932 | 拆分/保留原位 | G5 | `src/arona-clicker/services/progression/gear-rules.ts`；`src/arona-clicker/state/state-mutation-service.ts` |
| `src/arona-clicker/state/tag-residue.ts` | 0932 | 保留 | 无 | `src/arona-clicker/state/tag-residue.ts` |
| `src/arona-clicker/types/chara-profile.ts` | 0938 | 保留 | 无 | `src/arona-clicker/types/chara-profile.ts` |
| `src/arona-clicker/types/character.ts` | 0938 | 保留 | 无 | `src/arona-clicker/types/character.ts` |
| `src/arona-clicker/types/ids.ts` | 0927 | 保留 | 无 | `src/arona-clicker/types/ids.ts` |
| `src/arona-clicker/types/state.ts` | 0927 | 保留 | 无 | `src/arona-clicker/types/state.ts` |
| `src/arona-clicker/types/story-state.ts` | 0945 | 保留 | 无 | `src/arona-clicker/types/story-state.ts` |
| `src/arona-clicker/types/user-theme.ts` | 0927 | 保留 | 无 | `src/arona-clicker/types/user-theme.ts` |
| `src/data-services/archive/archive-writer.ts` | 0933 | 保留 | 无 | `src/data-services/archive/archive-writer.ts` |
| `src/data-services/assets/image-store.ts` | 0933 | 保留 | 无 | `src/data-services/assets/image-store.ts` |
| `src/data-services/assets/pic-resolver.ts` | 0933 | 保留 | 无 | `src/data-services/assets/pic-resolver.ts` |
| `src/data-services/assets/pic-service.ts` | 0933 | 保留 | 无 | `src/data-services/assets/pic-service.ts` |
| `src/data-services/authoring/author-content-session.ts` | 0935 | 修改 | G5 | `src/data-services/authoring/author-content-session.ts` |
| `src/data-services/authoring/author-content-sources.ts` | 0935 | 修改 | G5 | `src/data-services/authoring/author-content-sources.ts` |
| `src/data-services/authoring/author-declaration-restore.ts` | 0935 | 修改 | G5 | `src/data-services/authoring/author-declaration-restore.ts` |
| `src/data-services/authoring/authoring-project-index.ts` | 0935 | 拆分/保留原位 | G5 | `src/data-services/authoring/authoring-project-index.ts`；`src/data-services/authoring/authoring-project-source.ts` |
| `src/data-services/authoring/content-change-plan.ts` | 0935 | 修改 | G5 | `src/data-services/authoring/content-change-plan.ts` |
| `src/data-services/authoring/content-id.ts` | 0935 | 修改 | G5 | `src/data-services/authoring/content-id.ts` |
| `src/data-services/authoring/content-link.ts` | 0935 | 修改 | G5 | `src/data-services/authoring/content-link.ts` |
| `src/data-services/authoring/content-policies.ts` | 0935 | 保留 | 无 | `src/data-services/authoring/content-policies.ts` |
| `src/data-services/authoring/content-policy-dsl.ts` | 0935 | 修改 | G1 | `src/data-services/authoring/content-policy-dsl.ts` |
| `src/data-services/authoring/content-policy-types.ts` | 0935 | 保留 | 无 | `src/data-services/authoring/content-policy-types.ts` |
| `src/data-services/authoring/content-policy.ts` | 0935 | 保留 | 无 | `src/data-services/authoring/content-policy.ts` |
| `src/data-services/authoring/content-query.ts` | 0935 | 修改 | G5 | `src/data-services/authoring/content-query.ts` |
| `src/data-services/authoring/definition-catalog.ts` | 0935 | 修改 | G5 | `src/data-services/authoring/definition-catalog.ts` |
| `src/data-services/authoring/json-source.ts` | 0935 | 保留 | 无 | `src/data-services/authoring/json-source.ts` |
| `src/data-services/authoring/policies/world.ts` | 0935 | 保留 | 无 | `src/data-services/authoring/policies/world.ts` |
| `src/data-services/authoring/project-content-query.ts` | 0935 | 修改 | G5 | `src/data-services/authoring/project-content-query.ts` |
| `src/data-services/authoring/reference-index.ts` | 0935 | 修改 | G5 | `src/data-services/authoring/reference-index.ts` |
| `src/data-services/authoring/schema/protocol.ts` | 0935 | 保留 | 无 | `src/data-services/authoring/schema/protocol.ts` |
| `src/data-services/authoring/schema/read.ts` | 0935 | 保留 | 无 | `src/data-services/authoring/schema/read.ts` |
| `src/data-services/authoring/story-authoring.ts` | 0935 | 修改 | G1 | `src/data-services/authoring/story-authoring.ts` |
| `src/data-services/authoring/story-content-display.ts` | 0935 | 保留 | 无 | `src/data-services/authoring/story-content-display.ts` |
| `src/data-services/authoring/story-definition-projection.ts` | 0935 | 拆分/保留原位 | G8 | `src/data-services/authoring/story-definition-projection.ts`；`src/data-services/authoring/story-projection-action.ts`；`src/data-services/authoring/story-projection-contract.ts`；`src/data-services/authoring/story-projection-expression.ts`；`src/data-services/authoring/story-projection-reader.ts`；`src/data-services/authoring/story-projection-state-action.ts`；`src/data-services/authoring/story-projection-visual.ts` |
| `src/data-services/authoring/story-directory-references.ts` | 0935 | 保留 | 无 | `src/data-services/authoring/story-directory-references.ts` |
| `src/data-services/authoring/story-identity.ts` | 0935 | 保留 | 无 | `src/data-services/authoring/story-identity.ts` |
| `src/data-services/authoring/working-content-query.ts` | 0935 | 修改 | G5 | `src/data-services/authoring/working-content-query.ts` |
| `src/data-services/contracts/affection-config.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/affection-config.ts` |
| `src/data-services/contracts/area-map.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/area-map.ts` |
| `src/data-services/contracts/chara-profile.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/chara-profile.ts` |
| `src/data-services/contracts/character-data.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/character-data.ts` |
| `src/data-services/contracts/character-persist.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/character-persist.ts` |
| `src/data-services/contracts/character-progression-def.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/character-progression-def.ts` |
| `src/data-services/contracts/character-variant.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/character-variant.ts` |
| `src/data-services/contracts/click-yield.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/click-yield.ts` |
| `src/data-services/contracts/color.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/color.ts` |
| `src/data-services/contracts/common.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/common.ts` |
| `src/data-services/contracts/cost.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/cost.ts` |
| `src/data-services/contracts/cultivate-curve.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/cultivate-curve.ts` |
| `src/data-services/contracts/datapack.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/datapack.ts` |
| `src/data-services/contracts/drop-table.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/drop-table.ts` |
| `src/data-services/contracts/enhancement.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/enhancement.ts` |
| `src/data-services/contracts/entity-presentation.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/entity-presentation.ts` |
| `src/data-services/contracts/gacha-pool.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/gacha-pool.ts` |
| `fd244af8:src/data-services/contracts/gameplay-map-effects.ts` | 0896 | 保留 | 无 | `fd244af8:src/data-services/contracts/gameplay-map-effects.ts` |
| `fd244af8:src/data-services/contracts/gameplay-map.ts` | 0896 | 保留 | 无 | `fd244af8:src/data-services/contracts/gameplay-map.ts` |
| `src/data-services/contracts/item.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/item.ts` |
| `fd244af8:src/data-services/contracts/operation.ts` | 0896 | 保留 | 无 | `fd244af8:src/data-services/contracts/operation.ts` |
| `src/data-services/contracts/passive-pool.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/passive-pool.ts` |
| `src/data-services/contracts/pic.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/pic.ts` |
| `src/data-services/contracts/runtime-content-browser.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/runtime-content-browser.ts` |
| `src/data-services/contracts/shop.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/shop.ts` |
| `src/data-services/contracts/story-card-gradient.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/story-card-gradient.ts` |
| `src/data-services/contracts/story-directory.ts` | 0896 | 修改 | G6 | `src/data-services/contracts/story-directory.ts` |
| `src/data-services/contracts/story-entry.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/story-entry.ts` |
| `src/data-services/contracts/story-node-actions.ts` | 0896 | 修改 | G1 | `src/data-services/contracts/story-node-actions.ts` |
| `src/data-services/contracts/story-node.ts` | 0896 | 拆分/保留原位 | G1 | `src/data-services/contracts/story-content.ts`；`src/data-services/contracts/story-node.ts` |
| `src/data-services/contracts/story.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/story.ts` |
| `src/data-services/contracts/world-reveal.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/world-reveal.ts` |
| `src/data-services/contracts/world.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/world.ts` |
| `src/data-services/datapack/adoption-digest.ts` | 0933 | 保留 | 无 | `src/data-services/datapack/adoption-digest.ts` |
| `src/data-services/datapack/adoption-store.ts` | 0933 | 修改 | G5 | `src/data-services/datapack/adoption-store.ts` |
| `src/data-services/datapack/author-last-runnable.ts` | 0933 | 保留 | 无 | `src/data-services/datapack/author-last-runnable.ts` |
| `src/data-services/datapack/author-leaf-replay.ts` | 0933 | 修改 | G5 | `src/data-services/datapack/author-leaf-replay.ts` |
| `src/data-services/datapack/author-organization.ts` | 0933 | 修改 | G5 | `src/data-services/datapack/author-organization.ts` |
| `src/data-services/datapack/author-save-contract.ts` | 0933 | 保留 | 无 | `src/data-services/datapack/author-save-contract.ts` |
| `src/data-services/datapack/author-save-queue.ts` | 0933 | 保留 | 无 | `src/data-services/datapack/author-save-queue.ts` |
| `src/data-services/datapack/author-source-proof.ts` | 0933 | 修改 | G5 | `src/data-services/datapack/author-source-proof.ts` |
| `src/data-services/datapack/author-switch-draft.ts` | 0933 | 修改 | G5 | `src/data-services/datapack/author-switch-draft.ts` |
| `src/data-services/datapack/content-build-lane.ts` | 0934 | 保留 | 无 | `src/data-services/datapack/content-build-lane.ts` |
| `src/data-services/datapack/content-build.ts` | 0934 | 拆分/保留原位 | G5 | `src/data-services/datapack/compiled-project.ts`；`src/data-services/datapack/content-build.ts`；`src/data-services/datapack/content-input.ts` |
| `src/data-services/datapack/content-project-input.ts` | 0934 | 修改 | G5 | `src/data-services/datapack/content-project-input.ts` |
| `src/data-services/datapack/datapack-services.ts` | 0934 | 保留 | 无 | `src/data-services/datapack/datapack-services.ts` |
| `src/data-services/datapack/declarations.ts` | 0934 | 修改 | G5 | `src/data-services/datapack/declarations.ts` |
| `src/data-services/datapack/declared-document.ts` | 0934 | 保留 | 无 | `src/data-services/datapack/declared-document.ts` |
| `src/data-services/datapack/declared-project.ts` | 0934 | 修改 | G5 | `src/data-services/datapack/declared-project.ts` |
| `src/data-services/datapack/dependency-order.ts` | 0934 | 保留 | 无 | `src/data-services/datapack/dependency-order.ts` |
| `src/data-services/datapack/entity-file-layout.ts` | 0934 | 保留 | 无 | `src/data-services/datapack/entity-file-layout.ts` |
| `src/data-services/datapack/entity-setting-working.ts` | 0934 | 修改 | G5 | `src/data-services/datapack/entity-setting-working.ts` |
| `src/data-services/datapack/fragment-parser.ts` | 0934 | 保留 | 无 | `src/data-services/datapack/fragment-parser.ts` |
| `src/data-services/datapack/manifest-scope.ts` | 0934 | 修改 | G5 | `src/data-services/datapack/manifest-scope.ts` |
| `src/data-services/datapack/manifest.ts` | 0934 | 保留 | 无 | `src/data-services/datapack/manifest.ts` |
| `src/data-services/datapack/pack-authoring-source.ts` | 0934 | 拆分/保留原位 | G5 | `src/data-services/datapack/author-pack-preview.ts`；`src/data-services/datapack/pack-authoring-source.ts` |
| `src/data-services/datapack/pack-editable-archive.ts` | 0933 | 修改 | G5 | `src/data-services/datapack/pack-editable-archive.ts` |
| `src/data-services/datapack/pack-file-storage.ts` | 0933 | 保留 | 无 | `src/data-services/datapack/pack-file-storage.ts` |
| `src/data-services/datapack/pack-manager.ts` | 0933 | 拆分/保留原位 | G5 | `src/data-services/datapack/pack-manager.ts`；`src/data-services/datapack/pack-record.ts` |
| `src/data-services/datapack/pack-parser.ts` | 0934 | 修改 | G5 | `src/data-services/datapack/pack-parser.ts` |
| `src/data-services/datapack/pack-release.ts` | 0933 | 拆分/保留原位 | G5 | `src/data-services/datapack/pack-release.ts`；`src/data-services/datapack/runtime-author-files.ts` |
| `src/data-services/datapack/pack-storage.ts` | 0933 | 拆分/保留原位 | G5 | `src/data-services/datapack/pack-storage-contract.ts`；`src/data-services/datapack/pack-storage.ts` |
| `src/data-services/datapack/package-library.ts` | 0933 | 修改 | G5 | `src/data-services/datapack/package-library.ts` |
| `src/data-services/datapack/project-layout.ts` | 0934 | 修改 | G5 | `src/data-services/datapack/project-layout.ts` |
| `src/data-services/datapack/project-source.ts` | 0934 | 拆分/保留原位 | G5 | `src/data-services/datapack/project-contract.ts`；`src/data-services/datapack/project-source.ts`；`src/data-services/datapack/project-value.ts` |
| `src/data-services/datapack/resource-definition-working.ts` | 0934 | 修改 | G5 | `src/data-services/datapack/resource-definition-working.ts` |
| `src/data-services/datapack/source-snapshot.ts` | 0933 | 保留 | 无 | `src/data-services/datapack/source-snapshot.ts` |
| `src/data-services/datapack/source.ts` | 0933 | 保留 | 无 | `src/data-services/datapack/source.ts` |
| `src/data-services/datapack/working-copy.ts` | 0933 | 拆分/保留原位 | G5 | `src/data-services/datapack/working-copy-contract.ts`；`src/data-services/datapack/working-copy.ts`；`src/data-services/datapack/working-pack-build.ts`；`src/data-services/datapack/working-source.ts` |
| `src/data-services/datapack/working-definitions.ts` | 0933 | 修改 | G5 | `src/data-services/datapack/working-definitions.ts` |
| `src/data-services/datapack/zip-loader.ts` | 0933 | 保留 | 无 | `src/data-services/datapack/zip-loader.ts` |
| `src/data-services/definition/definition-diagnostics.ts` | 0896 | 保留 | 无 | `src/data-services/definition/definition-diagnostics.ts` |
| `src/data-services/definition/definition-reference-resolution.ts` | 0896 | 保留 | 无 | `src/data-services/definition/definition-reference-resolution.ts` |
| `src/data-services/definition/definition-resolution.ts` | 0896 | 保留 | 无 | `src/data-services/definition/definition-resolution.ts` |
| `src/data-services/definition/definition-types.ts` | 0896 | 保留 | 无 | `src/data-services/definition/definition-types.ts` |
| `src/data-services/index.ts` | 0896 | 保留 | 无 | `src/data-services/index.ts` |
| `fd244af8:src/data-services/normalization/gameplay-map-effect-program.ts` | 0896 | 保留 | 无 | `fd244af8:src/data-services/normalization/gameplay-map-effect-program.ts` |
| `src/data-services/persistence/storage-adapter.ts` | 0933 | 保留 | 无 | `src/data-services/persistence/storage-adapter.ts` |
| `src/data-services/registry/area-map-validation.ts` | 0896 | 保留 | 无 | `src/data-services/registry/area-map-validation.ts` |
| `fd244af8:src/data-services/registry/operation-content-validation.ts` | 0896 | 保留 | 无 | `fd244af8:src/data-services/registry/operation-content-validation.ts` |
| `src/data-services/registry/registry-spot-mutation.ts` | 0896 | 保留 | 无 | `src/data-services/registry/registry-spot-mutation.ts` |
| `src/data-services/registry/registry-story-mutation.ts` | 0896 | 保留 | 无 | `src/data-services/registry/registry-story-mutation.ts` |
| `src/data-services/registry/registry-validate.ts` | 0896 | 拆分/保留原位 | G1 | `src/data-services/registry/registry-validate.ts`；`src/data-services/validation/datapack-effect-declarations.ts`；`fd244af8:src/data-services/validation/gameplay-map-action-catalog.ts`；`fd244af8:src/data-services/validation/gameplay-map-action-definition.ts`；`fd244af8:src/data-services/validation/gameplay-map-definition.ts`；`fd244af8:src/data-services/validation/gameplay-map-node-validation.ts`；`src/data-services/validation/plain-record.ts`；`src/data-services/validation/registry-error.ts`；`src/data-services/validation/story-declarations.ts` |
| `src/data-services/registry/registry-world-mutation.ts` | 0896 | 保留 | 无 | `src/data-services/registry/registry-world-mutation.ts` |
| `src/data-services/registry/registry.ts` | 0896 | 拆分/保留原位 | G1, G6 | `src/data-services/registry/registry-table-steps.ts`；`src/data-services/registry/registry-tables.ts`；`src/data-services/registry/registry.ts` |
| `src/data-services/registry/runtime-content-browser.ts` | 0896 | 保留 | 无 | `src/data-services/registry/runtime-content-browser.ts` |
| `fd244af8:src/data-services/registry/runtime-content-operation-context.ts` | 0896 | 保留 | 无 | `fd244af8:src/data-services/registry/runtime-content-operation-context.ts` |
| `fd244af8:src/data-services/registry/runtime-content-operation-references.ts` | 0896 | 保留 | 无 | `fd244af8:src/data-services/registry/runtime-content-operation-references.ts` |
| `src/data-services/registry/runtime-content-reference-rules.ts` | 0896 | 保留 | 无 | `src/data-services/registry/runtime-content-reference-rules.ts` |
| `src/data-services/registry/runtime-content-reference-types.ts` | 0896 | 保留 | 无 | `src/data-services/registry/runtime-content-reference-types.ts` |
| `src/data-services/registry/story-directory-validation.ts` | 0896 | 修改 | G6 | `src/data-services/registry/story-directory-validation.ts` |
| `src/data-services/registry/world-reveal-validation.ts` | 0896 | 保留 | 无 | `src/data-services/registry/world-reveal-validation.ts` |
| `fd244af8:src/data-services/validation/gameplay-map-candidate-pools.ts` | 0896 | 保留 | 无 | `fd244af8:src/data-services/validation/gameplay-map-candidate-pools.ts` |
| `fd244af8:src/data-services/validation/gameplay-map-effect-context.ts` | 0896 | 保留 | 无 | `fd244af8:src/data-services/validation/gameplay-map-effect-context.ts` |
| `fd244af8:src/data-services/validation/gameplay-map-effect-syntax.ts` | 0896 | 保留 | 无 | `fd244af8:src/data-services/validation/gameplay-map-effect-syntax.ts` |
| `src/data-services/validation/story-card-gradient.ts` | 0896 | 保留 | 无 | `src/data-services/validation/story-card-gradient.ts` |
| `src/data-services/validation/story-continuations.ts` | 0896 | 保留 | 无 | `src/data-services/validation/story-continuations.ts` |
| `src/data-services/validation/story-entry.ts` | 0896 | 保留 | 无 | `src/data-services/validation/story-entry.ts` |
| `src/data-services/validation/story-node-structure.ts` | 0896 | 保留 | 无 | `src/data-services/validation/story-node-structure.ts` |
| `src/data-services/validation/story-performance.ts` | 0896 | 保留 | 无 | `src/data-services/validation/story-performance.ts` |
| `src/data-services/validation/story-run-flags.ts` | 0896 | 保留 | 无 | `src/data-services/validation/story-run-flags.ts` |
| `src/data-services/validation/theme-scopes.ts` | 0896 | 保留 | 无 | `src/data-services/validation/theme-scopes.ts` |
| `src/data/base/datapack.ts` | 0939 | 修改 | G5 | `src/data/base/datapack.ts` |
| `src/data/test-datapack.ts` | 0939 | 保留 | 无 | `src/data/test-datapack.ts` |
| `src/engine/contracts/affector.ts` | 0892 | 拆分/保留原位 | G1 | `src/engine/contracts/affector-address.ts`；`src/engine/contracts/affector.ts` |
| `src/engine/contracts/chat-flow.ts` | 0892 | 保留 | 无 | `src/engine/contracts/chat-flow.ts` |
| `src/engine/contracts/chat-presentation.ts` | 0892 | 保留 | 无 | `src/engine/contracts/chat-presentation.ts` |
| `src/engine/contracts/color-runtime.ts` | 0895 | 修改 | G1 | `src/engine/contracts/color-runtime.ts` |
| `src/engine/contracts/color-unlock.ts` | 0895 | 保留 | 无 | `src/engine/contracts/color-unlock.ts` |
| `src/engine/contracts/effect-receipt.ts` | 0892 | 保留 | 无 | `src/engine/contracts/effect-receipt.ts` |
| `src/engine/contracts/effect-runtime.ts` | 0892 | 修改 | G1 | `src/engine/contracts/effect-runtime.ts` |
| `src/engine/contracts/evaluation-context.ts` | 0892 | 修改 | G1 | `src/engine/contracts/evaluation-context.ts` |
| `src/engine/contracts/event.ts` | 0892 | 保留 | 无 | `src/engine/contracts/event.ts` |
| `src/engine/contracts/expression.ts` | 0892 | 修改 | G1 | `src/engine/contracts/expression.ts` |
| `src/engine/contracts/extra.ts` | 0892 | 保留 | 无 | `src/engine/contracts/extra.ts` |
| `src/engine/contracts/game-num-query.ts` | 0892 | 修改 | G1 | `src/engine/contracts/game-num-query.ts` |
| `src/engine/contracts/index.ts` | 0892 | 保留 | 无 | `src/engine/contracts/index.ts` |
| `src/engine/contracts/mutation.ts` | 0892 | 修改 | G1 | `src/engine/contracts/mutation.ts` |
| `src/engine/contracts/resource.ts` | 0892 | 保留 | 无 | `src/engine/contracts/resource.ts` |
| `src/engine/contracts/reveal.ts` | 0892 | 修改 | G1 | `src/engine/contracts/reveal.ts` |
| `src/engine/contracts/save-version.ts` | 0892 | 保留 | 无 | `src/engine/contracts/save-version.ts` |
| `src/engine/contracts/spot-functionality-query.ts` | 0892 | 修改 | G1 | `src/engine/contracts/spot-functionality-query.ts` |
| `src/engine/contracts/state-query.ts` | 0892 | 修改 | G1 | `src/engine/contracts/state-query.ts` |
| `src/engine/contracts/stats.ts` | 0895 | 保留 | 无 | `src/engine/contracts/stats.ts` |
| `src/engine/contracts/story-cursor.ts` | 0892 | 保留 | 无 | `src/engine/contracts/story-cursor.ts` |
| `src/engine/contracts/story-effect.ts` | 0892 | 保留 | 无 | `src/engine/contracts/story-effect.ts` |
| `src/engine/contracts/story-node-snapshot.ts` | 0892 | 修改 | G1 | `src/engine/contracts/story-node-snapshot.ts` |
| `src/engine/contracts/story-playback-state.ts` | 0892 | 修改 | G1 | `src/engine/contracts/story-playback-state.ts` |
| `src/engine/contracts/story-presentation-snapshot.ts` | 0892 | 修改 | G1 | `src/engine/contracts/story-presentation-snapshot.ts` |
| `src/engine/contracts/story-run-flags.ts` | 0892 | 保留 | 无 | `src/engine/contracts/story-run-flags.ts` |
| `src/engine/contracts/talklet.ts` | 0892 | 保留 | 无 | `src/engine/contracts/talklet.ts` |
| `src/engine/contracts/tick.ts` | 0892 | 修改 | G1 | `src/engine/contracts/tick.ts` |
| `src/engine/contracts/timed-affector.ts` | 0892 | 修改 | G1 | `src/engine/contracts/timed-affector.ts` |
| `src/engine/contracts/witness.ts` | 0892 | 修改 | G1 | `src/engine/contracts/witness.ts` |
| `src/engine/contracts/world-information.ts` | 0892 | 保留 | 无 | `src/engine/contracts/world-information.ts` |
| `src/engine/core/anonymous-id.ts` | 0892 | 保留 | 无 | `src/engine/core/anonymous-id.ts` |
| `src/engine/core/color.ts` | 0895 | 保留 | 无 | `src/engine/core/color.ts` |
| `src/engine/core/dev-log.ts` | 0892 | 修改 | G1 | `src/engine/core/dev-log.ts` |
| `src/engine/core/display-name.ts` | 0892 | 保留 | 无 | `src/engine/core/display-name.ts` |
| `src/engine/core/engine-witness.ts` | 0892 | 保留 | 无 | `src/engine/core/engine-witness.ts` |
| `src/engine/core/entity-id.ts` | 0892 | 保留 | 无 | `src/engine/core/entity-id.ts` |
| `src/engine/core/event-bus.ts` | 0894 | 修改 | G1 | `src/engine/core/event-bus.ts` |
| `src/engine/core/resource.ts` | 0892 | 保留 | 无 | `src/engine/core/resource.ts` |
| `src/engine/core/seeded-random.ts` | 0892 | 保留 | 无 | `src/engine/core/seeded-random.ts` |
| `src/engine/core/tag.ts` | 0892 | 保留 | 无 | `src/engine/core/tag.ts` |
| `src/engine/core/theme-defaults.ts` | 0895 | 保留 | 无 | `src/engine/core/theme-defaults.ts` |
| `src/engine/core/theme-next.ts` | 0895 | 保留 | 无 | `src/engine/core/theme-next.ts` |
| `src/engine/core/theme-runtime.ts` | 0895 | 保留 | 无 | `src/engine/core/theme-runtime.ts` |
| `src/engine/def-factory/affector-pack.ts` | 0892 | 修改 | G1 | `src/engine/def-factory/affector-pack.ts` |
| `src/engine/def-factory/condition.ts` | 0892 | 修改 | G1 | `src/engine/def-factory/condition.ts` |
| `src/engine/def-factory/expr.ts` | 0892 | 修改 | G1 | `src/engine/def-factory/expr.ts` |
| `src/engine/def-factory/extra.ts` | 0892 | 修改 | G1 | `src/engine/def-factory/extra.ts` |
| `src/engine/def-factory/index.ts` | 0892 | 保留 | 无 | `src/engine/def-factory/index.ts` |
| `src/engine/def-factory/resource.ts` | 0892 | 保留 | 无 | `src/engine/def-factory/resource.ts` |
| `src/engine/def-factory/reveal.ts` | 0892 | 修改 | G1 | `src/engine/def-factory/reveal.ts` |
| `src/engine/def-factory/trigger.ts` | 0892 | 修改 | G1 | `src/engine/def-factory/trigger.ts` |
| `src/engine/effect/affector-engine.ts` | 0894 | 保留 | 无 | `src/engine/effect/affector-engine.ts` |
| `src/engine/effect/affector-text.ts` | 0894 | 保留 | 无 | `src/engine/effect/affector-text.ts` |
| `src/engine/effect/effect-engine.ts` | 0894 | 保留 | 无 | `src/engine/effect/effect-engine.ts` |
| `src/engine/effect/event-driven-reactor.ts` | 0894 | 修改 | G1 | `src/engine/effect/event-driven-reactor.ts` |
| `src/engine/effect/timed-affector.ts` | 0894 | 保留 | 无 | `src/engine/effect/timed-affector.ts` |
| `src/engine/effect/trigger-system.ts` | 0894 | 修改 | G1 | `src/engine/effect/trigger-system.ts` |
| `src/engine/expression/condition-deps.ts` | 0893 | 修改 | G1 | `src/engine/expression/condition-deps.ts` |
| `src/engine/expression/condition-system.ts` | 0893 | 修改 | G1 | `src/engine/expression/condition-system.ts` |
| `src/engine/expression/funclet-executor.ts` | 0893 | 修改 | G1 | `src/engine/expression/funclet-executor.ts` |
| `src/engine/expression/game-num-build.ts` | 0891 | 拆分/保留原位 | G1 | `src/engine/expression/expression-resource-deps.ts`；`src/engine/expression/game-num-build.ts` |
| `src/engine/expression/game-num-eval.ts` | 0893 | 拆分/保留原位 | G1 | `src/engine/contracts/game-num-node.ts`；`src/engine/expression/game-num-eval.ts` |
| `src/engine/expression/game-num-internal.ts` | 0891 | 修改 | G1 | `src/engine/expression/game-num-internal.ts` |
| `src/engine/expression/game-num-tag.ts` | 0891 | 拆分/保留原位 | G1 | `src/engine/expression/game-num-invalidation.ts`；`src/engine/expression/game-num-tag.ts` |
| `src/engine/expression/game-num.ts` | 0891 | 修改 | G1 | `src/engine/expression/game-num.ts` |
| `src/engine/expression/resource-readers.ts` | 0893 | 拆分/保留原位 | G1 | `src/engine/contracts/resource-input.ts`；`src/engine/expression/resource-readers.ts` |
| `src/engine/expression/stat-dsl.ts` | 0893 | 保留 | 无 | `src/engine/expression/stat-dsl.ts` |
| `src/engine/expression/tag-effect.ts` | 0893 | 拆分/保留原位 | G1 | `src/engine/contracts/game-num-node.ts`；`src/engine/contracts/zone.ts`；`src/engine/expression/tag-effect.ts` |
| `src/engine/expression/value-system.ts` | 0893 | 修改 | G1 | `src/engine/expression/value-system.ts` |
| `src/engine/extra/extra-construct.ts` | 0893 | 修改 | G1 | `src/engine/extra/extra-construct.ts` |
| `src/engine/extra/extra-core.ts` | 0893 | 修改 | G1 | `src/engine/extra/extra-core.ts` |
| `src/engine/extra/extra-merge.ts` | 0893 | 修改 | G1 | `src/engine/extra/extra-merge.ts` |
| `src/engine/extra/extra-path.ts` | 0893 | 拆分/保留原位 | G1 | `src/engine/extra/extra-navigation.ts`；`src/engine/extra/extra-path.ts` |
| `src/engine/extra/extra-read.ts` | 0893 | 修改 | G1 | `src/engine/extra/extra-read.ts` |
| `src/engine/extra/extra-validate.ts` | 0893 | 修改 | G1 | `src/engine/extra/extra-validate.ts` |
| `src/engine/extra/index.ts` | 0893 | 保留 | 无 | `src/engine/extra/index.ts` |
| `src/engine/index.ts` | 0892 | 保留 | 无 | `src/engine/index.ts` |
| `src/engine/runtime/session-service.ts` | 0894 | 修改 | G1 | `src/engine/runtime/session-service.ts` |
| `src/engine/stats/stats-counters.ts` | 0895 | 保留 | 无 | `src/engine/stats/stats-counters.ts` |
| `src/engine/stats/stats.ts` | 0895 | 保留 | 无 | `src/engine/stats/stats.ts` |
| `src/engine/stats/tag-stats.ts` | 0895 | 保留 | 无 | `src/engine/stats/tag-stats.ts` |
| `src/engine/stats/world-tilt.ts` | 0895 | 保留 | 无 | `src/engine/stats/world-tilt.ts` |
| `src/engine/system/tick-system.ts` | 0894 | 修改 | G1 | `src/engine/system/tick-system.ts` |
| `src/engine/theme-next/color.ts` | 0895 | 保留 | 无 | `src/engine/theme-next/color.ts` |
| `src/engine/theme-next/foreground.ts` | 0895 | 保留 | 无 | `src/engine/theme-next/foreground.ts` |
| `src/engine/theme-next/index.ts` | 0895 | 保留 | 无 | `src/engine/theme-next/index.ts` |
| `src/engine/theme-next/palette-document.ts` | 0895 | 保留 | 无 | `src/engine/theme-next/palette-document.ts` |
| `src/engine/theme-next/recipe-params.ts` | 0895 | 修改 | G1 | `src/engine/theme-next/recipe-params.ts` |
| `src/engine/theme-next/recipe.ts` | 0895 | 修改 | G1 | `src/engine/theme-next/recipe.ts` |
| `src/engine/theme-next/scheme.ts` | 0895 | 修改 | G1 | `src/engine/theme-next/scheme.ts` |
| `src/engine/theme-next/scope-document.ts` | 0895 | 保留 | 无 | `src/engine/theme-next/scope-document.ts` |
| `src/engine/theme-next/slots.ts` | 0895 | 修改 | G1 | `src/engine/theme-next/slots.ts` |
| `src/engine/theme-next/surface-contract.ts` | 0895 | 保留 | 无 | `src/engine/theme-next/surface-contract.ts` |
| `src/engine/theme-next/types.ts` | 0895 | 拆分/保留原位 | G1 | `src/engine/contracts/theme-palette.ts`；`src/engine/theme-next/types.ts` |
| `src/engine/types/character.ts` | 0892 | 保留 | 无 | `src/engine/types/character.ts` |
| `src/engine/types/events.ts` | 0892 | 修改 | G1 | `src/engine/types/events.ts` |
| `src/engine/types/expression.ts` | 0892 | 拆分/保留原位 | G1 | `src/engine/contracts/effect.ts`；`src/engine/types/expression.ts` |
| `src/engine/types/extra.ts` | 0892 | 保留 | 无 | `src/engine/types/extra.ts` |
| `src/engine/types/ids.ts` | 0892 | 保留 | 无 | `src/engine/types/ids.ts` |
| `src/engine/types/index.ts` | 0892 | 保留 | 无 | `src/engine/types/index.ts` |
| `src/engine/types/reveal.ts` | 0892 | 保留 | 无 | `src/engine/types/reveal.ts` |
| `src/engine/types/theme.ts` | 0895 | 拆分/保留原位 | G1 | `src/engine/contracts/theme-palette.ts`；`src/engine/types/theme.ts` |
| `src/engine/types/trigger.ts` | 0892 | 修改 | G1 | `src/engine/types/trigger.ts` |
| `src/engine/visibility/reveal.ts` | 0894 | 修改 | G1 | `src/engine/visibility/reveal.ts` |
| `src/engine/visibility/visibility-engine.ts` | 0894 | 修改 | G1 | `src/engine/visibility/visibility-engine.ts` |
| `src/engine/visibility/visibility-eval.ts` | 0894 | 保留 | 无 | `src/engine/visibility/visibility-eval.ts` |
| `src/engine/visibility/visibility-index.ts` | 0894 | 修改 | G1 | `src/engine/visibility/visibility-index.ts` |
| `src/main.ts` | 0906 | 保留 | 无 | `src/main.ts` |
| `fd244af8:src/ui/cards/action-card.ts` | 0957 | 保留 | 无 | `fd244af8:src/ui/cards/action-card.ts` |
| `fd244af8:src/ui/cards/card-face.ts` | 0957 | 保留 | 无 | `fd244af8:src/ui/cards/card-face.ts` |
| `fd244af8:src/ui/cards/card-host.ts` | 0957 | 保留 | 无 | `fd244af8:src/ui/cards/card-host.ts` |
| `0e666f00:src/ui/columns/area-navigation.ts` | 0914 | 修改 | G2 | `0e666f00:src/ui/columns/area-navigation.ts` |
| `b1796308:src/ui/columns/authored-story-catalog.ts` | 0915 | 退役 | G3 | `src/arona-clicker/content/story/authored-story-catalog.ts` |
| `src/ui/columns/chat-content.ts` | 0911 | 修改 | G2 | `src/ui/columns/chat-content.ts` |
| `01c39b68:src/ui/columns/column-scroll.ts` | 0911 | 保留 | 无 | `01c39b68:src/ui/columns/column-scroll.ts` |
| `0e666f00:src/ui/columns/content-columns.ts` | 0908 | 修改 | G2 | `0e666f00:src/ui/columns/content-columns.ts` |
| `0e666f00:src/ui/columns/index.ts` | 0914 | 修改 | G2 | `0e666f00:src/ui/columns/index.ts` |
| `0e666f00:src/ui/columns/inventory-effects.ts` | 0915 | 保留 | 无 | `0e666f00:src/ui/columns/inventory-effects.ts` |
| `0e666f00:src/ui/columns/semantic-column.ts` | 0908 | 修改 | G2 | `0e666f00:src/ui/columns/semantic-column.ts` |
| `src/ui/columns/story-navigation.ts` | 0915 | 修改 | G6 | `src/ui/columns/story-navigation.ts` |
| `src/ui/components/character/character-cultivation.ts` | 0914 | 保留 | 无 | `src/ui/components/character/character-cultivation.ts` |
| `src/ui/components/character/character-history.ts` | 0914 | 保留 | 无 | `src/ui/components/character/character-history.ts` |
| `0e666f00:src/ui/components/character/character-workspace.ts` | 0914 | 修改 | G2 | `0e666f00:src/ui/components/character/character-workspace.ts` |
| `0e666f00:src/ui/components/character/contacts-workspace.ts` | 0914 | 修改 | G2 | `0e666f00:src/ui/components/character/contacts-workspace.ts` |
| `src/ui/components/character/contacts.ts` | 0914 | 修改 | G2 | `src/ui/components/character/contacts.ts` |
| `src/ui/components/character/next-contact-region-refresh.ts` | 0914 | 修改 | G2 | `src/ui/components/character/next-contact-region-refresh.ts` |
| `src/ui/components/character/next-contacts-page.ts` | 0914 | 修改 | G2 | `src/ui/components/character/next-contacts-page.ts` |
| `src/ui/components/character/next-gacha-page.ts` | 0915 | 拆分/保留原位 | G2 | `src/ui/components/character/next-gacha-page.ts`；`src/ui/workspace/page-local-state.ts` |
| `fd244af8:src/ui/components/character/variant-training-panel.ts` | 0914 | 保留 | 无 | `fd244af8:src/ui/components/character/variant-training-panel.ts` |
| `0e666f00:src/ui/components/inventory/collection-modal.ts` | 0915 | 保留 | 无 | `0e666f00:src/ui/components/inventory/collection-modal.ts` |
| `src/ui/components/inventory/collection.ts` | 0915 | 保留 | 无 | `src/ui/components/inventory/collection.ts` |
| `src/ui/components/inventory/enhancements.ts` | 0915 | 保留 | 无 | `src/ui/components/inventory/enhancements.ts` |
| `src/ui/components/inventory/global-enhancement-select.ts` | 0909 | 保留 | 无 | `src/ui/components/inventory/global-enhancement-select.ts` |
| `0e666f00:src/ui/components/inventory/inventory-workspace.ts` | 0915 | 修改 | G2 | `0e666f00:src/ui/components/inventory/inventory-workspace.ts` |
| `src/ui/components/inventory/next-inventory-page.ts` | 0915 | 修改 | G2 | `src/ui/components/inventory/next-inventory-page.ts` |
| `src/ui/components/inventory/next-item-grid.ts` | 0915 | 保留 | 无 | `src/ui/components/inventory/next-item-grid.ts` |
| `src/ui/components/inventory/next-shop-page.ts` | 0915 | 修改 | G2 | `src/ui/components/inventory/next-shop-page.ts` |
| `src/ui/components/inventory/shop.ts` | 0915 | 修改 | G2 | `src/ui/components/inventory/shop.ts` |
| `src/ui/components/inventory/wearable-benefits.ts` | 0915 | 保留 | 无 | `src/ui/components/inventory/wearable-benefits.ts` |
| `src/ui/components/map/area-map-workspace.ts` | 0957 | 修改 | G2 | `src/ui/components/map/area-map-workspace.ts` |
| `fd244af8:src/ui/components/map/map-entry-workspace.ts` | 0957 | 修改 | G2 | `fd244af8:src/ui/components/map/map-entry-workspace.ts` |
| `src/ui/components/map/map-entry.ts` | 0957 | 保留 | 无 | `src/ui/components/map/map-entry.ts` |
| `fd244af8:src/ui/components/map/map-workspace.ts` | 0957 | 修改 | G2 | `fd244af8:src/ui/components/map/map-workspace.ts` |
| `src/ui/components/map/next-area-map-detail.ts` | 0914 | 保留 | 无 | `src/ui/components/map/next-area-map-detail.ts` |
| `src/ui/components/map/next-area-map-page.ts` | 0914 | 修改 | G2 | `src/ui/components/map/next-area-map-page.ts` |
| `src/ui/components/navigation/selector-graph.ts` | 0909 | 修改 | G2 | `src/ui/components/navigation/selector-graph.ts` |
| `src/ui/components/navigation/selector-page.ts` | 0909 | 修改 | G2 | `src/ui/components/navigation/selector-page.ts` |
| `fd244af8:src/ui/components/operation/operation-entry.ts` | 0957 | 保留 | 无 | `fd244af8:src/ui/components/operation/operation-entry.ts` |
| `fd244af8:src/ui/components/operation/operation-workspace.ts` | 0957 | 修改 | G2 | `fd244af8:src/ui/components/operation/operation-workspace.ts` |
| `src/ui/components/presentation/card-picture.ts` | 0905 | 修改 | G2 | `src/ui/components/presentation/card-picture.ts` |
| `src/ui/components/presentation/entity-presentation.ts` | 0905 | 修改 | G2 | `src/ui/components/presentation/entity-presentation.ts` |
| `src/ui/components/presentation/entity-theme-options.ts` | 0905 | 修改 | G2 | `src/ui/components/presentation/entity-theme-options.ts` |
| `src/ui/components/settings/next-settings-page.ts` | 0915 | 拆分/保留原位 | G2, G3, G5 | `src/ui/components/settings/next-settings-page.ts`；`src/ui/workspace/page-local-state.ts` |
| `0e666f00:src/ui/components/settings/settings-workspace.ts` | 0915 | 修改 | G2 | `0e666f00:src/ui/components/settings/settings-workspace.ts` |
| `src/ui/components/settings/user-theme-editor.ts` | 0912 | 保留 | 无 | `src/ui/components/settings/user-theme-editor.ts` |
| `src/ui/components/settings/user-theme-layer-manager.ts` | 0912 | 保留 | 无 | `src/ui/components/settings/user-theme-layer-manager.ts` |
| `src/ui/components/shared/active-editing-pack-picker.ts` | 0916 | 保留 | 无 | `src/ui/components/shared/active-editing-pack-picker.ts` |
| `src/ui/components/shared/app-shell.ts` | 0890 | 拆分/保留原位 | G1, G2 | `src/ui/components/shared/app-shell.ts`；`src/ui/workspace/app-route.ts`；`src/ui/workspace/page-local-state.ts`；`src/ui/workspace/panel-state.ts`；`src/ui/workspace/workspace-state.ts` |
| `src/ui/components/shared/condition-reference-picker.ts` | 0921 | 保留 | 无 | `src/ui/components/shared/condition-reference-picker.ts` |
| `0e666f00:src/ui/components/shared/content-columns.ts` | 0908 | 保留 | 无 | `0e666f00:src/ui/components/shared/content-columns.ts` |
| `src/ui/components/shared/editor-entity-icon.ts` | 0926 | 保留 | 无 | `src/ui/components/shared/editor-entity-icon.ts` |
| `src/ui/components/shared/errors.ts` | 0913 | 保留 | 无 | `src/ui/components/shared/errors.ts` |
| `src/ui/components/shared/header.ts` | 0913 | 保留 | 无 | `src/ui/components/shared/header.ts` |
| `src/ui/components/shared/next-datapack-page.ts` | 0915 | 修改 | G2 | `src/ui/components/shared/next-datapack-page.ts` |
| `src/ui/components/shared/next-game-hud.ts` | 0913 | 修改 | G3 | `src/ui/components/shared/next-game-hud.ts` |
| `src/ui/components/shared/next-records-page.ts` | 0915 | 修改 | G2 | `src/ui/components/shared/next-records-page.ts` |
| `src/ui/components/shared/next-saves-page.ts` | 0915 | 修改 | G2, G5 | `src/ui/components/shared/next-saves-page.ts` |
| `src/ui/components/shared/pack-entry-color.ts` | 0915 | 保留 | 无 | `src/ui/components/shared/pack-entry-color.ts` |
| `src/ui/components/shared/production.ts` | 0915 | 保留 | 无 | `src/ui/components/shared/production.ts` |
| `0e666f00:src/ui/components/shared/rail.ts` | 0913 | 保留 | 无 | `0e666f00:src/ui/components/shared/rail.ts` |
| `src/ui/components/shared/service-workspace.ts` | 0915 | 修改 | G2 | `src/ui/components/shared/service-workspace.ts` |
| `src/ui/components/shared/tabs.ts` | 0913 | 保留 | 无 | `src/ui/components/shared/tabs.ts` |
| `src/ui/components/shared/toast.ts` | 0913 | 保留 | 无 | `src/ui/components/shared/toast.ts` |
| `src/ui/components/shared/workspace-frame.ts` | 0910 | 拆分/保留原位 | G2 | `src/ui/components/shared/workspace-frame.ts`；`src/ui/workspace/workspace-frame-contracts.ts` |
| `src/ui/components/shared/workspace-titlebar.ts` | 0913 | 保留 | 无 | `src/ui/components/shared/workspace-titlebar.ts` |
| `src/ui/components/story/next-story-workspace.ts` | 0915 | 修改 | G2, G6 | `src/ui/components/story/next-story-workspace.ts` |
| `src/ui/components/story/story-directory-details.ts` | 0915 | 保留 | 无 | `src/ui/components/story/story-directory-details.ts` |
| `src/ui/components/story/story-gate.ts` | 0915 | 修改 | G2 | `src/ui/components/story/story-gate.ts` |
| `src/ui/components/story/story-identity.ts` | 0915 | 保留 | 无 | `src/ui/components/story/story-identity.ts` |
| `0e666f00:src/ui/components/story/story-workspace.ts` | 0915 | 修改 | G2 | `0e666f00:src/ui/components/story/story-workspace.ts` |
| `src/ui/components/story/story.ts` | 0915 | 修改 | G2 | `src/ui/components/story/story.ts` |
| `src/ui/components/tooltip/economy-format.ts` | 0905 | 保留 | 无 | `src/ui/components/tooltip/economy-format.ts` |
| `src/ui/components/tooltip/spot-growth-detail.ts` | 0905 | 修改 | G2 | `src/ui/components/tooltip/spot-growth-detail.ts` |
| `src/ui/components/tooltip/tooltip-detail-area.ts` | 0905 | 修改 | G2 | `src/ui/components/tooltip/tooltip-detail-area.ts` |
| `src/ui/components/tooltip/tooltip-detail-codex.ts` | 0905 | 修改 | G2 | `src/ui/components/tooltip/tooltip-detail-codex.ts` |
| `src/ui/components/tooltip/tooltip-detail-enh.ts` | 0905 | 修改 | G2 | `src/ui/components/tooltip/tooltip-detail-enh.ts` |
| `src/ui/components/tooltip/tooltip-detail-init.ts` | 0905 | 修改 | G2 | `src/ui/components/tooltip/tooltip-detail-init.ts` |
| `src/ui/components/tooltip/tooltip-detail-item.ts` | 0905 | 修改 | G2 | `src/ui/components/tooltip/tooltip-detail-item.ts` |
| `fd244af8:src/ui/components/tooltip/tooltip-detail-map-run.ts` | 0905 | 修改 | G2 | `fd244af8:src/ui/components/tooltip/tooltip-detail-map-run.ts` |
| `src/ui/components/tooltip/tooltip-detail-resource.ts` | 0905 | 修改 | G2 | `src/ui/components/tooltip/tooltip-detail-resource.ts` |
| `src/ui/components/tooltip/tooltip-detail-spot.ts` | 0905 | 修改 | G2 | `src/ui/components/tooltip/tooltip-detail-spot.ts` |
| `src/ui/components/tooltip/tooltip-enhancement.ts` | 0905 | 修改 | G2 | `src/ui/components/tooltip/tooltip-enhancement.ts` |
| `src/ui/components/tooltip/tooltip-reveal.ts` | 0905 | 修改 | G2 | `src/ui/components/tooltip/tooltip-reveal.ts` |
| `src/ui/components/tooltip/tooltip.ts` | 0905 | 修改 | G2 | `src/ui/components/tooltip/tooltip.ts` |
| `0e666f00:src/ui/components/world/area-workspace.ts` | 0914 | 修改 | G2 | `0e666f00:src/ui/components/world/area-workspace.ts` |
| `src/ui/components/world/init-select.ts` | 0909 | 保留 | 无 | `src/ui/components/world/init-select.ts` |
| `src/ui/components/world/next-area-enhancements.ts` | 0914 | 修改 | G2 | `src/ui/components/world/next-area-enhancements.ts` |
| `src/ui/components/world/next-area-model.ts` | 0914 | 修改 | G2 | `src/ui/components/world/next-area-model.ts` |
| `src/ui/components/world/next-area-page.ts` | 0914 | 修改 | G2 | `src/ui/components/world/next-area-page.ts` |
| `src/ui/components/world/next-area-region-refresh.ts` | 0914 | 修改 | G2 | `src/ui/components/world/next-area-region-refresh.ts` |
| `src/ui/components/world/next-visual-image.ts` | 0912 | 保留 | 无 | `src/ui/components/world/next-visual-image.ts` |
| `src/ui/components/world/next-visual-layers.ts` | 0912 | 拆分/保留原位 | G2 | `src/ui/components/world/next-visual-layers.ts`；`src/ui/presentation/next-visual-contracts.ts` |
| `src/ui/components/world/offline-report.ts` | 0914 | 保留 | 无 | `src/ui/components/world/offline-report.ts` |
| `src/ui/controller/commerce-feedback.ts` | 0902 | 修改 | G2 | `src/ui/controller/commerce-feedback.ts` |
| `0e666f00:src/ui/controller/controller-actions-contacts.ts` | 0903 | 拆分/保留原位 | G2 | `0e666f00:src/ui/controller/controller-actions-contacts.ts`；`b037535d:src/ui/controller/controller-actions-growth.ts` |
| `src/ui/controller/controller-actions-datapack.ts` | 0904 | 修改 | G2 | `src/ui/controller/controller-actions-datapack.ts` |
| `b037535d:src/ui/controller/controller-actions-gacha.ts` | 0902 | 修改 | G2 | `b037535d:src/ui/controller/controller-actions-gacha.ts` |
| `0e666f00:src/ui/controller/controller-actions-inventory.ts` | 0902 | 拆分/保留原位 | G2 | `b037535d:src/ui/controller/controller-actions-area.ts`；`0e666f00:src/ui/controller/controller-actions-inventory.ts`；`b037535d:src/ui/controller/controller-actions-spot.ts` |
| `b037535d:src/ui/controller/controller-actions-next-area.ts` | 0890 | 修改 | G1, G8 | `b037535d:src/ui/controller/controller-actions-next-area.ts` |
| `0e666f00:src/ui/controller/controller-actions-operation.ts` | 0956 | 拆分/保留原位 | G2, G7 | `b037535d:src/ui/controller/controller-actions-map.ts`；`0e666f00:src/ui/controller/controller-actions-operation.ts`；`b037535d:src/ui/controller/gameplay-b-action-port.ts`；`b037535d:src/ui/controller/operation-card-gestures.ts`；`src/ui/controller/operation-card-layout-plan.ts`；`b037535d:src/ui/controller/operation-card-layout.ts`；`b037535d:src/ui/controller/operation-click-actions.ts`；`b037535d:src/ui/controller/operation-draft-actions.ts` |
| `src/ui/controller/controller-actions-presentation.ts` | 0905 | 修改 | G2 | `src/ui/controller/controller-actions-presentation.ts` |
| `b037535d:src/ui/controller/controller-actions-shop.ts` | 0902 | 修改 | G2 | `b037535d:src/ui/controller/controller-actions-shop.ts` |
| `0e666f00:src/ui/controller/controller-actions-story.ts` | 0903 | 修改 | G2 | `0e666f00:src/ui/controller/controller-actions-story.ts` |
| `src/ui/controller/controller-actions-theme.ts` | 0905 | 修改 | G2 | `src/ui/controller/controller-actions-theme.ts` |
| `src/ui/controller/controller-actions-topbar.ts` | 0913 | 修改 | G2, G3 | `src/ui/controller/controller-actions-topbar.ts` |
| `fd244af8:src/ui/controller/controller-actions-variant-training.ts` | 0902 | 修改 | G2 | `fd244af8:src/ui/controller/controller-actions-variant-training.ts` |
| `src/ui/controller/controller-author-adoption.ts` | 0918 | 修改 | G4 | `src/ui/controller/controller-author-adoption.ts` |
| `src/ui/controller/controller-core.ts` | 0907 | 修改 | G2, G8 | `src/ui/controller/controller-core.ts` |
| `src/ui/controller/controller-events.ts` | 0907 | 拆分/保留原位 | G2, G3, G8 | `src/ui/controller/controller-events.ts`；`b037535d:src/ui/controller/story-replay-delivery.ts`；`src/ui/controller/ui-event-subscriptions.ts`；`src/ui/controller/ui-session-lifetime.ts`；`src/ui/presentation/chat-surface-coordinator.ts` |
| `b037535d:src/ui/controller/controller-gacha-feedback.ts` | 0902 | 修改 | G2 | `b037535d:src/ui/controller/controller-gacha-feedback.ts` |
| `src/ui/controller/controller-modals.ts` | 0913 | 拆分/保留原位 | G2, G3 | `src/ui/controller/controller-modals.ts`；`src/ui/controller/user-theme-dialog.ts` |
| `0e666f00:src/ui/controller/controller-panels.ts` | 0909 | 修改 | G2, G3, G8 | `0e666f00:src/ui/controller/controller-panels.ts` |
| `src/ui/controller/controller-save.ts` | 0904 | 修改 | G2, G5 | `src/ui/controller/controller-save.ts` |
| `src/ui/controller/controller-theme.ts` | 0912 | 拆分/保留原位 | G2, G3, G5 | `src/ui/controller/controller-theme.ts`；`src/ui/workspace/next-page-appearance.ts` |
| `src/ui/controller/controller.ts` | 0901 | 拆分/保留原位 | G1, G2, G3, G4, G7, G8 | `src/ui/controller/controller.ts`；`src/ui/controller/ui-event-subscriptions.ts`；`src/ui/controller/ui-session-lifetime.ts`；`src/ui/presentation/chat-surface-coordinator.ts`；`fd244af8:src/ui/update/map-region-updates.ts`；`src/ui/update/ui-update-executor.ts`；`src/ui/workspace/author-file-actions.ts`；`src/ui/workspace/editor-workbench-host.ts`；`src/ui/workspace/entity-sources.ts`；`src/ui/workspace/next-page-appearance.ts`；`src/ui/workspace/page-mount-transaction.ts`；`src/ui/workspace/player-region-refresh.ts`；`src/ui/workspace/retained-page-projection.ts`；`src/ui/workspace/system-page-state.ts`；`src/ui/workspace/workspace-navigation.ts` |
| `src/ui/controller/editor-theme-controls.ts` | 0916 | 修改 | G2 | `src/ui/controller/editor-theme-controls.ts` |
| `src/ui/controller/next-pipeline.ts` | 0910 | 保留 | 无 | `src/ui/controller/next-pipeline.ts` |
| `src/ui/controller/next-saves-actions.ts` | 0904 | 修改 | G2, G5 | `src/ui/controller/next-saves-actions.ts` |
| `src/ui/controller/next-spot-portal-origin.ts` | 0914 | 保留 | 无 | `src/ui/controller/next-spot-portal-origin.ts` |
| `src/ui/controller/next-theme-session.ts` | 0912 | 修改 | G2, G3, G5 | `src/ui/controller/next-theme-session.ts` |
| `b037535d:src/ui/controller/shop-session.ts` | 0902 | 保留 | 无 | `b037535d:src/ui/controller/shop-session.ts` |
| `src/ui/controller/theme-lab-draft.ts` | 0912 | 保留 | 无 | `src/ui/controller/theme-lab-draft.ts` |
| `src/ui/controller/theme-lab.ts` | 0912 | 修改 | G3, G5 | `src/ui/controller/theme-lab.ts` |
| `b037535d:src/ui/controller/workbench-documents.ts` | 0916 | 修改 | G8 | `b037535d:src/ui/controller/workbench-documents.ts` |
| `src/ui/development/area-map-demo-pack.ts` | 0914 | 保留 | 无 | `src/ui/development/area-map-demo-pack.ts` |
| `src/ui/development/area-map-demo.ts` | 0914 | 修改 | G3 | `src/ui/development/area-map-demo.ts` |
| `src/ui/development/dev-navigation.ts` | 0906 | 修改 | G8 | `src/ui/development/dev-navigation.ts` |
| `src/ui/development/development-datapack-loader.ts` | 0906 | 保留 | 无 | `src/ui/development/development-datapack-loader.ts` |
| `src/ui/development/editor-overlay-host.ts` | 0916 | 保留 | 无 | `src/ui/development/editor-overlay-host.ts` |
| `src/ui/development/frame-inspector.ts` | 0913 | 保留 | 无 | `src/ui/development/frame-inspector.ts` |
| `src/ui/development/gameplay-b-quick-test-console.ts` | 0957 | 修改 | G3 | `src/ui/development/gameplay-b-quick-test-console.ts` |
| `src/ui/development/runtime-frame-inspector.ts` | 0913 | 修改 | G3 | `src/ui/development/runtime-frame-inspector.ts` |
| `fd244af8:src/ui/development/variant-training-panel.ts` | 0914 | 保留 | 无 | `fd244af8:src/ui/development/variant-training-panel.ts` |
| `src/ui/flow/flow-entry.ts` | 0911 | 修改 | G2 | `src/ui/flow/flow-entry.ts` |
| `src/ui/flow/flow-render.ts` | 0911 | 保留 | 无 | `src/ui/flow/flow-render.ts` |
| `src/ui/flow/flow-scroll.ts` | 0911 | 保留 | 无 | `src/ui/flow/flow-scroll.ts` |
| `fd244af8:src/ui/flow/map-flow-model.ts` | 0957 | 保留 | 无 | `fd244af8:src/ui/flow/map-flow-model.ts` |
| `src/ui/interaction/focus.ts` | 0913 | 保留 | 无 | `src/ui/interaction/focus.ts` |
| `src/ui/interaction/modal.ts` | 0913 | 修改 | G3 | `src/ui/interaction/modal.ts` |
| `src/ui/interaction/overlay-drag.ts` | 0913 | 保留 | 无 | `src/ui/interaction/overlay-drag.ts` |
| `src/ui/interaction/overlay-scrollbar.ts` | 0913 | 保留 | 无 | `src/ui/interaction/overlay-scrollbar.ts` |
| `src/ui/interaction/popovers.ts` | 0913 | 保留 | 无 | `src/ui/interaction/popovers.ts` |
| `src/ui/interaction/scroll.ts` | 0911 | 保留 | 无 | `src/ui/interaction/scroll.ts` |
| `src/ui/interaction/workspace-scroll.ts` | 0911 | 保留 | 无 | `src/ui/interaction/workspace-scroll.ts` |
| `src/ui/main.ts` | 0906 | 拆分/保留原位 | G3, G4, G8 | `src/ui/main.ts`；`src/ui/startup/player-startup.ts` |
| `src/ui/navigation/next-selector-paint.ts` | 0909 | 修改 | G2 | `src/ui/navigation/next-selector-paint.ts` |
| `src/ui/navigation/selector-graph-transition.ts` | 0909 | 保留 | 无 | `src/ui/navigation/selector-graph-transition.ts` |
| `src/ui/navigation/selector-page.ts` | 0909 | 拆分/保留原位 | G2, G5 | `src/ui/navigation/selector-contracts.ts`；`src/ui/navigation/selector-page.ts` |
| `src/ui/presentation/avatar-renderer.ts` | 0900 | 保留 | 无 | `src/ui/presentation/avatar-renderer.ts` |
| `src/ui/presentation/background-color.ts` | 0912 | 修改 | G2 | `src/ui/presentation/background-color.ts` |
| `src/ui/presentation/background-service.ts` | 0912 | 拆分/保留原位 | G2 | `src/ui/presentation/background-service.ts`；`src/ui/presentation/view-contracts.ts` |
| `src/ui/presentation/character-facts.ts` | 0900 | 修改 | G2 | `src/ui/presentation/character-facts.ts` |
| `src/ui/presentation/chat-stream.ts` | 0911 | 修改 | G2, G3 | `src/ui/presentation/chat-stream.ts` |
| `src/ui/presentation/color-scheme.ts` | 0912 | 保留 | 无 | `src/ui/presentation/color-scheme.ts` |
| `src/ui/presentation/condition-presentation.ts` | 0900 | 修改 | G2 | `src/ui/presentation/condition-presentation.ts` |
| `src/ui/presentation/host-visual-intent.ts` | 0912 | 保留 | 无 | `src/ui/presentation/host-visual-intent.ts` |
| `src/ui/presentation/next-consumer-bindings.ts` | 0912 | 修改 | G1, G2 | `src/ui/presentation/next-consumer-bindings.ts` |
| `src/ui/presentation/next-control-forest.ts` | 0912 | 保留 | 无 | `src/ui/presentation/next-control-forest.ts` |
| `src/ui/presentation/next-control-index.ts` | 0912 | 保留 | 无 | `src/ui/presentation/next-control-index.ts` |
| `src/ui/presentation/next-control-refresh.ts` | 0912 | 保留 | 无 | `src/ui/presentation/next-control-refresh.ts` |
| `src/ui/presentation/next-control-relations.ts` | 0912 | 保留 | 无 | `src/ui/presentation/next-control-relations.ts` |
| `src/ui/presentation/next-native-follow.ts` | 0912 | 保留 | 无 | `src/ui/presentation/next-native-follow.ts` |
| `src/ui/presentation/next-render-plan.ts` | 0912 | 保留 | 无 | `src/ui/presentation/next-render-plan.ts` |
| `src/ui/presentation/next-selector-plan.ts` | 0909 | 保留 | 无 | `src/ui/presentation/next-selector-plan.ts` |
| `src/ui/presentation/next-surfaces.ts` | 0912 | 修改 | G2 | `src/ui/presentation/next-surfaces.ts` |
| `src/ui/presentation/next-theme-sheet.ts` | 0912 | 保留 | 无 | `src/ui/presentation/next-theme-sheet.ts` |
| `src/ui/presentation/next-theme-vars.ts` | 0912 | 保留 | 无 | `src/ui/presentation/next-theme-vars.ts` |
| `fd244af8:src/ui/presentation/operation-card-hover-overlay.ts` | 0957 | 保留 | 无 | `fd244af8:src/ui/presentation/operation-card-hover-overlay.ts` |
| `src/ui/presentation/operation-card-relation.ts` | 0957 | 保留 | 无 | `src/ui/presentation/operation-card-relation.ts` |
| `src/ui/presentation/outer-background.ts` | 0912 | 保留 | 无 | `src/ui/presentation/outer-background.ts` |
| `src/ui/presentation/presentation-config.ts` | 0912 | 保留 | 无 | `src/ui/presentation/presentation-config.ts` |
| `src/ui/presentation/presentation-service.ts` | 0912 | 拆分/保留原位 | G2 | `src/ui/presentation/presentation-service.ts`；`src/ui/presentation/view-contracts.ts` |
| `src/ui/presentation/presentation-targets.ts` | 0912 | 保留 | 无 | `src/ui/presentation/presentation-targets.ts` |
| `0e666f00:src/ui/presentation/selector-scene-background.ts` | 0909 | 保留 | 无 | `0e666f00:src/ui/presentation/selector-scene-background.ts` |
| `src/ui/presentation/selector-theme.ts` | 0909 | 拆分/保留原位 | G2, G5 | `src/ui/navigation/selector-contracts.ts`；`src/ui/presentation/selector-theme.ts` |
| `src/ui/presentation/theme-cascade-service.ts` | 0912 | 保留 | 无 | `src/ui/presentation/theme-cascade-service.ts` |
| `src/ui/presentation/theme-layer-value.ts` | 0912 | 保留 | 无 | `src/ui/presentation/theme-layer-value.ts` |
| `src/ui/presentation/theme-palette.ts` | 0912 | 保留 | 无 | `src/ui/presentation/theme-palette.ts` |
| `src/ui/presentation/theme-tree.ts` | 0912 | 修改 | G5 | `src/ui/presentation/theme-tree.ts` |
| `src/ui/runtime-editor/actions.ts` | 0925 | 拆分/保留原位 | G3, G4, G8 | `src/ui/runtime-editor/action-bindings.ts`；`src/ui/runtime-editor/actions.ts`；`src/ui/runtime-editor/codex/reading-session.ts`；`src/ui/runtime-editor/world-form-bindings.ts`；`src/ui/workspace/entity-sources.ts` |
| `src/ui/runtime-editor/codex-details/field-tree.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/codex-details/field-tree.ts` |
| `src/ui/runtime-editor/codex-details/index.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/codex-details/index.ts` |
| `src/ui/runtime-editor/codex-details/profiles.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/codex-details/profiles.ts` |
| `src/ui/runtime-editor/codex-details/render.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/codex-details/render.ts` |
| `src/ui/runtime-editor/codex-details/semantic.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/codex-details/semantic.ts` |
| `src/ui/runtime-editor/codex-details/types.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/codex-details/types.ts` |
| `src/ui/runtime-editor/codex/content-labels.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/codex/content-labels.ts` |
| `src/ui/runtime-editor/codex/dom-updates.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/codex/dom-updates.ts` |
| `src/ui/runtime-editor/codex/helpers.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/codex/helpers.ts` |
| `src/ui/runtime-editor/codex/index.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/codex/index.ts` |
| `src/ui/runtime-editor/codex/model.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/codex/model.ts` |
| `src/ui/runtime-editor/codex/state.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/codex/state.ts` |
| `src/ui/runtime-editor/codex/view.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/codex/view.ts` |
| `src/ui/runtime-editor/codex/workspace.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/codex/workspace.ts` |
| `src/ui/runtime-editor/collection-prototypes.ts` | 0925 | 保留 | 无 | `src/ui/runtime-editor/collection-prototypes.ts` |
| `src/ui/runtime-editor/collections.ts` | 0925 | 保留 | 无 | `src/ui/runtime-editor/collections.ts` |
| `src/ui/runtime-editor/condition-target-editors.ts` | 0925 | 保留 | 无 | `src/ui/runtime-editor/condition-target-editors.ts` |
| `src/ui/runtime-editor/debug.ts` | 0925 | 修改 | G2 | `src/ui/runtime-editor/debug.ts` |
| `src/ui/runtime-editor/definition-descriptor.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/definition-descriptor.ts` |
| `src/ui/runtime-editor/definition-diagnostics.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/definition-diagnostics.ts` |
| `src/ui/runtime-editor/dsl-editors.ts` | 0925 | 保留 | 无 | `src/ui/runtime-editor/dsl-editors.ts` |
| `src/ui/runtime-editor/form.ts` | 0925 | 保留 | 无 | `src/ui/runtime-editor/form.ts` |
| `src/ui/runtime-editor/index.ts` | 0925 | 保留 | 无 | `src/ui/runtime-editor/index.ts` |
| `src/ui/runtime-editor/launcher.ts` | 0925 | 修改 | G8 | `src/ui/runtime-editor/launcher.ts` |
| `src/ui/runtime-editor/pack-export.ts` | 0925 | 保留 | 无 | `src/ui/runtime-editor/pack-export.ts` |
| `src/ui/runtime-editor/persistence.ts` | 0925 | 保留 | 无 | `src/ui/runtime-editor/persistence.ts` |
| `src/ui/runtime-editor/recovery-tree.ts` | 0925 | 保留 | 无 | `src/ui/runtime-editor/recovery-tree.ts` |
| `src/ui/runtime-editor/reference-options.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/reference-options.ts` |
| `src/ui/runtime-editor/sections.ts` | 0925 | 保留 | 无 | `src/ui/runtime-editor/sections.ts` |
| `src/ui/runtime-editor/state.ts` | 0925 | 保留 | 无 | `src/ui/runtime-editor/state.ts` |
| `src/ui/runtime-editor/subdialog.ts` | 0925 | 保留 | 无 | `src/ui/runtime-editor/subdialog.ts` |
| `src/ui/runtime-editor/view.ts` | 0925 | 修改 | G2, G4 | `src/ui/runtime-editor/view.ts` |
| `src/ui/runtime-editor/working-area.ts` | 0926 | 修改 | G4 | `src/ui/runtime-editor/working-area.ts` |
| `src/ui/runtime-editor/working-spot-functions.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/working-spot-functions.ts` |
| `src/ui/runtime-editor/working-spot-payments.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/working-spot-payments.ts` |
| `src/ui/runtime-editor/working-world-reveal.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/working-world-reveal.ts` |
| `src/ui/runtime-editor/world-authoring-source.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/world-authoring-source.ts` |
| `src/ui/runtime-editor/world-browser-provider.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/world-browser-provider.ts` |
| `src/ui/runtime-editor/world-browser.ts` | 0926 | 拆分/保留原位 | G2, G4, G8 | `src/ui/runtime-editor/create-world-area-edits.ts`；`src/ui/runtime-editor/create-world-common-edits.ts`；`src/ui/runtime-editor/create-world-definition-edits.ts`；`src/ui/runtime-editor/create-world-spot-edits.ts`；`src/ui/runtime-editor/world-browser-bindings.ts`；`src/ui/runtime-editor/world-browser.ts`；`src/ui/runtime-editor/world-edit-model.ts`；`src/ui/runtime-editor/world-edit-ports.ts` |
| `src/ui/runtime/context.ts` | 0900 | 拆分/保留原位 | G1, G2 | `src/ui/components/tooltip/tooltip-read-context.ts`；`src/ui/presentation/view-format.ts`；`src/ui/runtime/context-contracts.ts`；`src/ui/runtime/context.ts` |
| `src/ui/runtime/service-definitions.ts` | 0900 | 保留 | 无 | `src/ui/runtime/service-definitions.ts` |
| `src/ui/runtime/ui-host-registry.ts` | 0901 | 保留 | 无 | `src/ui/runtime/ui-host-registry.ts` |
| `src/ui/startup/startup-content.ts` | 0906 | 保留 | 无 | `src/ui/startup/startup-content.ts` |
| `src/ui/startup/startup-phase.ts` | 0906 | 保留 | 无 | `src/ui/startup/startup-phase.ts` |
| `src/ui/story-editor/author-story-analysis.ts` | 0922 | 保留 | 无 | `src/ui/story-editor/author-story-analysis.ts` |
| `src/ui/story-editor/authoring-model.ts` | 0922 | 保留 | 无 | `src/ui/story-editor/authoring-model.ts` |
| `src/ui/story-editor/authoring-view.ts` | 0922 | 拆分/保留原位 | G4 | `src/ui/story-editor/authoring-view.ts`；`src/ui/story-editor/entry-field-seeds.ts` |
| `src/ui/story-editor/card-gradient-dialog.ts` | 0920 | 保留 | 无 | `src/ui/story-editor/card-gradient-dialog.ts` |
| `src/ui/story-editor/catalog-dialog.ts` | 0920 | 修改 | G3, G6 | `src/ui/story-editor/catalog-dialog.ts` |
| `src/ui/story-editor/condition-fields.ts` | 0923 | 保留 | 无 | `src/ui/story-editor/condition-fields.ts` |
| `b6c1c13c:src/ui/story-editor/condition-leaf-editors.ts` | 0923 | 1056 清退 | 共享条件 | `src/ui/components/shared/conditions/tools.ts` |
| `b6c1c13c:src/ui/story-editor/condition-reference-navi.ts` | 0921 | 1056 清退 | 共享条件 | `src/ui/components/shared/conditions/reference.ts` |
| `b6c1c13c:src/ui/story-editor/condition-tree-dialog.ts` | 0920 | 1056 清退 | 共享条件 | `src/ui/components/shared/conditions/dialog.ts` |
| `b6c1c13c:src/ui/story-editor/condition-tree-model.ts` | 0923 | 1056 清退 | 共享条件 | `src/ui/components/shared/conditions/model.ts` |
| `src/ui/story-editor/controller.ts` | 0919 | 拆分/保留原位 | G2, G3, G4, G6, G8 | `src/ui/story-editor/author-story-analysis-session.ts`；`src/ui/story-editor/binding-contracts.ts`；`src/ui/story-editor/binding-document.ts`；`src/ui/story-editor/binding-inspector.ts`；`src/ui/story-editor/binding-node-interactions.ts`；`src/ui/story-editor/binding-preview-reference.ts`；`src/ui/story-editor/controller.ts`；`src/ui/story-editor/directory-mount.ts`；`src/ui/story-editor/directory-reference-projection.ts`；`src/ui/story-editor/flag-inspector.ts`；`src/ui/story-editor/preview-session.ts`；`src/ui/story-editor/property-inspector.ts`；`src/ui/story-editor/region-binding.ts`；`src/ui/story-editor/source-session.ts`；`src/ui/story-editor/working-document-save-session.ts`；`src/ui/story-editor/working-node-commands.ts` |
| `src/ui/story-editor/directory-instance.ts` | 0921 | 保留 | 无 | `src/ui/story-editor/directory-instance.ts` |
| `src/ui/story-editor/directory-management-state.ts` | 0921 | 保留 | 无 | `src/ui/story-editor/directory-management-state.ts` |
| `src/ui/story-editor/directory-management.ts` | 0921 | 拆分/保留原位 | G6, G8 | `src/ui/story-editor/directory-catalog-session.ts`；`src/ui/story-editor/directory-design-draft.ts`；`src/ui/story-editor/directory-explorer-rows.ts`；`src/ui/story-editor/directory-management.ts` |
| `src/ui/story-editor/directory-status.ts` | 0921 | 修改 | G6 | `src/ui/story-editor/directory-status.ts` |
| `src/ui/story-editor/document-actions.ts` | 0920 | 保留 | 无 | `src/ui/story-editor/document-actions.ts` |
| `src/ui/story-editor/editor-dialog.ts` | 0920 | 保留 | 无 | `src/ui/story-editor/editor-dialog.ts` |
| `src/ui/story-editor/entry-activation.ts` | 0922 | 保留 | 无 | `src/ui/story-editor/entry-activation.ts` |
| `src/ui/story-editor/flag-catalog-view.ts` | 0923 | 保留 | 无 | `src/ui/story-editor/flag-catalog-view.ts` |
| `src/ui/story-editor/flag-catalog.ts` | 0923 | 保留 | 无 | `src/ui/story-editor/flag-catalog.ts` |
| `src/ui/story-editor/flag-fields.ts` | 0923 | 保留 | 无 | `src/ui/story-editor/flag-fields.ts` |
| `src/ui/story-editor/flag-table-binding.ts` | 0923 | 保留 | 无 | `src/ui/story-editor/flag-table-binding.ts` |
| `src/ui/story-editor/identity.ts` | 0921 | 保留 | 无 | `src/ui/story-editor/identity.ts` |
| `src/ui/story-editor/inline-text.ts` | 0922 | 保留 | 无 | `src/ui/story-editor/inline-text.ts` |
| `src/ui/story-editor/linked-story-attachment.ts` | 0921 | 保留 | 无 | `src/ui/story-editor/linked-story-attachment.ts` |
| `src/ui/story-editor/linked-story-combobox.ts` | 0921 | 保留 | 无 | `src/ui/story-editor/linked-story-combobox.ts` |
| `src/ui/story-editor/linked-story-navi.ts` | 0921 | 保留 | 无 | `src/ui/story-editor/linked-story-navi.ts` |
| `src/ui/story-editor/local-flag-navi.ts` | 0921 | 修改 | G4 | `src/ui/story-editor/local-flag-navi.ts` |
| `src/ui/story-editor/model.ts` | 0922 | 修改 | G6 | `src/ui/story-editor/model.ts` |
| `src/ui/story-editor/node-clipboard.ts` | 0922 | 保留 | 无 | `src/ui/story-editor/node-clipboard.ts` |
| `src/ui/story-editor/node-context-menu.ts` | 0920 | 保留 | 无 | `src/ui/story-editor/node-context-menu.ts` |
| `src/ui/story-editor/pack-source.ts` | 0919 | 保留 | 无 | `src/ui/story-editor/pack-source.ts` |
| `src/ui/story-editor/persistence.ts` | 0919 | 保留 | 无 | `src/ui/story-editor/persistence.ts` |
| `src/ui/story-editor/preview-view.ts` | 0924 | 修改 | G2 | `src/ui/story-editor/preview-view.ts` |
| `src/ui/story-editor/property-fields.ts` | 0923 | 修改 | G2 | `src/ui/story-editor/property-fields.ts` |
| `src/ui/story-editor/property-model.ts` | 0923 | 保留 | 无 | `src/ui/story-editor/property-model.ts` |
| `src/ui/story-editor/property-options.ts` | 0923 | 保留 | 无 | `src/ui/story-editor/property-options.ts` |
| `src/ui/story-editor/recovery-tree.ts` | 0922 | 保留 | 无 | `src/ui/story-editor/recovery-tree.ts` |
| `src/ui/story-editor/reference-navi.ts` | 0921 | 保留 | 无 | `src/ui/story-editor/reference-navi.ts` |
| `src/ui/story-editor/relations-model.ts` | 0921 | 保留 | 无 | `src/ui/story-editor/relations-model.ts` |
| `src/ui/story-editor/relations-view.ts` | 0921 | 保留 | 无 | `src/ui/story-editor/relations-view.ts` |
| `src/ui/story-editor/required-flag-dropdown.ts` | 0923 | 保留 | 无 | `src/ui/story-editor/required-flag-dropdown.ts` |
| `src/ui/story-editor/scene-view.ts` | 0924 | 保留 | 无 | `src/ui/story-editor/scene-view.ts` |
| `src/ui/story-editor/sidebar-tree.ts` | 0921 | 修改 | G6 | `src/ui/story-editor/sidebar-tree.ts` |
| `src/ui/story-editor/structured-value.ts` | 0923 | 保留 | 无 | `src/ui/story-editor/structured-value.ts` |
| `src/ui/story-editor/target-view.ts` | 0923 | 保留 | 无 | `src/ui/story-editor/target-view.ts` |
| `src/ui/story-editor/transfer-view.ts` | 0924 | 保留 | 无 | `src/ui/story-editor/transfer-view.ts` |
| `src/ui/story-editor/view.ts` | 0924 | 修改 | G2 | `src/ui/story-editor/view.ts` |
| `src/ui/story-editor/working-entry-commands.ts` | 0922 | 修改 | G4 | `src/ui/story-editor/working-entry-commands.ts` |
| `src/ui/story-editor/working-entry-fields.ts` | 0922 | 修改 | G4 | `src/ui/story-editor/working-entry-fields.ts` |
| `src/ui/story-editor/working-entry-outcomes.ts` | 0922 | 拆分/保留原位 | G4 | `src/ui/story-editor/entry-field-seeds.ts`；`src/ui/story-editor/working-entry-outcomes.ts` |
| `src/ui/story-editor/working-pool-editor.ts` | 0922 | 修改 | G4 | `src/ui/story-editor/working-pool-editor.ts` |
| `src/ui/story-editor/workspace-session.ts` | 0919 | 保留 | 无 | `src/ui/story-editor/workspace-session.ts` |
| `src/ui/update/ui-behaviors.ts` | 0908 | 修改 | G3, G5 | `src/ui/update/ui-behaviors.ts` |
| `src/ui/update/ui-surface.ts` | 0908 | 修改 | G2 | `src/ui/update/ui-surface.ts` |
| `src/ui/update/ui-update-dispatcher.ts` | 0908 | 保留 | 无 | `src/ui/update/ui-update-dispatcher.ts` |
| `src/ui/update/ui-update-types.ts` | 0908 | 保留 | 无 | `src/ui/update/ui-update-types.ts` |
| `src/ui/utilities/file-download.ts` | 0900 | 保留 | 无 | `src/ui/utilities/file-download.ts` |
| `src/ui/utilities/import-export.ts` | 0900 | 修改 | G2 | `src/ui/utilities/import-export.ts` |
| `src/ui/utilities/inventory-view.ts` | 0900 | 保留 | 无 | `src/ui/utilities/inventory-view.ts` |
| `src/ui/utilities/layer-css-safety.ts` | 0900 | 保留 | 无 | `src/ui/utilities/layer-css-safety.ts` |
| `src/ui/utilities/legacy-authoring.ts` | 0900 | 保留 | 无 | `src/ui/utilities/legacy-authoring.ts` |
| `src/ui/utilities/surface-styles.ts` | 0900 | 修改 | G2 | `src/ui/utilities/surface-styles.ts` |
| `src/ui/workspace/area-map-camera.ts` | 0914 | 保留 | 无 | `src/ui/workspace/area-map-camera.ts` |
| `src/ui/workspace/area-map-controller.ts` | 0914 | 修改 | G2, G3 | `src/ui/workspace/area-map-controller.ts` |
| `src/ui/workspace/area-map-dom.ts` | 0914 | 修改 | G2 | `src/ui/workspace/area-map-dom.ts` |
| `src/ui/workspace/area-map-session.ts` | 0914 | 保留 | 无 | `src/ui/workspace/area-map-session.ts` |
| `src/ui/workspace/author-bookmarks.ts` | 0917 | 保留 | 无 | `src/ui/workspace/author-bookmarks.ts` |
| `src/ui/workspace/author-declaration-controls.ts` | 0918 | 拆分/保留原位 | G2 | `src/ui/workspace/author-declaration-controls.ts`；`src/ui/workspace/author-view-contracts.ts` |
| `src/ui/workspace/author-diagnostic-review.ts` | 0918 | 修改 | G2, G4, G8 | `src/ui/workspace/author-diagnostic-review.ts` |
| `src/ui/workspace/author-editor-history.ts` | 0918 | 保留 | 无 | `src/ui/workspace/author-editor-history.ts` |
| `src/ui/workspace/author-file-versions.ts` | 0918 | 拆分/保留原位 | G2 | `src/ui/workspace/author-file-versions.ts`；`src/ui/workspace/author-view-contracts.ts` |
| `src/ui/workspace/author-maintenance-tool.ts` | 0916 | 修改 | G4 | `src/ui/workspace/author-maintenance-tool.ts` |
| `src/ui/workspace/author-markdown-workbench.ts` | 0918 | 保留 | 无 | `src/ui/workspace/author-markdown-workbench.ts` |
| `src/ui/workspace/author-navi.ts` | 0917 | 保留 | 无 | `src/ui/workspace/author-navi.ts` |
| `src/ui/workspace/author-organization-controls.ts` | 0918 | 保留 | 无 | `src/ui/workspace/author-organization-controls.ts` |
| `src/ui/workspace/author-reference.ts` | 0917 | 保留 | 无 | `src/ui/workspace/author-reference.ts` |
| `src/ui/workspace/author-save-conflicts.ts` | 0918 | 保留 | 无 | `src/ui/workspace/author-save-conflicts.ts` |
| `src/ui/workspace/author-semantic-reference.ts` | 0917 | 修改 | G2 | `src/ui/workspace/author-semantic-reference.ts` |
| `src/ui/workspace/author-view-save.ts` | 0918 | 保留 | 无 | `src/ui/workspace/author-view-save.ts` |
| `src/ui/workspace/author-workbench-close.ts` | 0918 | 保留 | 无 | `src/ui/workspace/author-workbench-close.ts` |
| `src/ui/workspace/browse-instance-manager.ts` | 0917 | 保留 | 无 | `src/ui/workspace/browse-instance-manager.ts` |
| `src/ui/workspace/column-actions.ts` | 0908 | 保留 | 无 | `src/ui/workspace/column-actions.ts` |
| `src/ui/workspace/datapack-actions.ts` | 0904 | 修改 | G2 | `src/ui/workspace/datapack-actions.ts` |
| `src/ui/workspace/datapack-explorer.ts` | 0904 | 保留 | 无 | `src/ui/workspace/datapack-explorer.ts` |
| `src/ui/workspace/datapack-management-view.ts` | 0904 | 修改 | G5 | `src/ui/workspace/datapack-management-view.ts` |
| `src/ui/workspace/datapack-workspace-state.ts` | 0904 | 保留 | 无 | `src/ui/workspace/datapack-workspace-state.ts` |
| `src/ui/workspace/definition-creation-feedback.ts` | 0918 | 保留 | 无 | `src/ui/workspace/definition-creation-feedback.ts` |
| `src/ui/workspace/editor-browse-instances.ts` | 0917 | 保留 | 无 | `src/ui/workspace/editor-browse-instances.ts` |
| `src/ui/workspace/editor-datapack-management.ts` | 0918 | 修改 | G2 | `src/ui/workspace/editor-datapack-management.ts` |
| `src/ui/workspace/editor-directory-scroll.ts` | 0917 | 保留 | 无 | `src/ui/workspace/editor-directory-scroll.ts` |
| `src/ui/workspace/editor-directory.ts` | 0917 | 保留 | 无 | `src/ui/workspace/editor-directory.ts` |
| `src/ui/workspace/editor-dom.ts` | 0916 | 保留 | 无 | `src/ui/workspace/editor-dom.ts` |
| `src/ui/workspace/editor-explorer-column.ts` | 0917 | 保留 | 无 | `src/ui/workspace/editor-explorer-column.ts` |
| `src/ui/workspace/editor-explorer-nodes.ts` | 0917 | 保留 | 无 | `src/ui/workspace/editor-explorer-nodes.ts` |
| `src/ui/workspace/editor-explorer-service.ts` | 0917 | 保留 | 无 | `src/ui/workspace/editor-explorer-service.ts` |
| `src/ui/workspace/editor-location-history.ts` | 0917 | 修改 | G4 | `src/ui/workspace/editor-location-history.ts` |
| `src/ui/workspace/editor-recovery-tree.ts` | 0918 | 保留 | 无 | `src/ui/workspace/editor-recovery-tree.ts` |
| `src/ui/workspace/editor-resource-request.ts` | 0918 | 保留 | 无 | `src/ui/workspace/editor-resource-request.ts` |
| `src/ui/workspace/editor-return.ts` | 0917 | 修改 | G2, G4 | `src/ui/workspace/editor-return.ts` |
| `src/ui/workspace/editor-review.ts` | 0918 | 保留 | 无 | `src/ui/workspace/editor-review.ts` |
| `src/ui/workspace/editor-ribbon.ts` | 0916 | 保留 | 无 | `src/ui/workspace/editor-ribbon.ts` |
| `src/ui/workspace/editor-static-directory.ts` | 0917 | 保留 | 无 | `src/ui/workspace/editor-static-directory.ts` |
| `src/ui/workspace/editor-workbench.ts` | 0916 | 拆分/保留原位 | G2 | `src/ui/workspace/editor-workbench-host.ts`；`src/ui/workspace/editor-workbench.ts` |
| `src/ui/workspace/editor-workspace-appearance.ts` | 0916 | 修改 | G2, G5 | `src/ui/workspace/editor-workspace-appearance.ts` |
| `src/ui/workspace/editor-workspace-frame.ts` | 0916 | 修改 | G2 | `src/ui/workspace/editor-workspace-frame.ts` |
| `src/ui/workspace/editor-workspace.ts` | 0916 | 修改 | G2 | `src/ui/workspace/editor-workspace.ts` |
| `src/ui/workspace/entity-document.ts` | 0926 | 修改 | G4 | `src/ui/workspace/entity-document.ts` |
| `src/ui/workspace/entity-routes.ts` | 0926 | 保留 | 无 | `src/ui/workspace/entity-routes.ts` |
| `src/ui/workspace/entity-settings.ts` | 0926 | 修改 | G4 | `src/ui/workspace/entity-settings.ts` |
| `src/ui/workspace/entity-workbench.ts` | 0926 | 修改 | G4 | `src/ui/workspace/entity-workbench.ts` |
| `src/ui/workspace/foreground-interaction.ts` | 0911 | 修改 | G2 | `src/ui/workspace/foreground-interaction.ts` |
| `src/ui/workspace/game-page-renderers.ts` | 0899 | 拆分/保留原位 | G2 | `src/ui/workspace/game-page-contracts.ts`；`src/ui/workspace/game-page-policy.ts`；`01c39b68:src/ui/workspace/game-page-preference.ts`；`src/ui/workspace/game-page-renderers.ts` |
| `src/ui/workspace/game-page-theme.ts` | 0912 | 修改 | G5 | `src/ui/workspace/game-page-theme.ts` |
| `src/ui/workspace/map-dom-updates.ts` | 0957 | 保留 | 无 | `src/ui/workspace/map-dom-updates.ts` |
| `fd244af8:src/ui/workspace/map-relation-interaction.ts` | 0957 | 修改 | G7 | `fd244af8:src/ui/workspace/map-relation-interaction.ts` |
| `fd244af8:src/ui/workspace/map-relation-presentation.ts` | 0957 | 保留 | 无 | `fd244af8:src/ui/workspace/map-relation-presentation.ts` |
| `src/ui/workspace/next-area-refresh.ts` | 0914 | 修改 | G2 | `src/ui/workspace/next-area-refresh.ts` |
| `src/ui/workspace/next-area-visual.ts` | 0914 | 保留 | 无 | `src/ui/workspace/next-area-visual.ts` |
| `src/ui/workspace/next-page-host.ts` | 0910 | 修改 | G2, G3 | `src/ui/workspace/next-page-host.ts` |
| `src/ui/workspace/next-play-motion.ts` | 0910 | 保留 | 无 | `src/ui/workspace/next-play-motion.ts` |
| `src/ui/workspace/next-play-scene.ts` | 0910 | 拆分/保留原位 | G2 | `src/ui/workspace/next-play-scene-contract.ts`；`src/ui/workspace/next-play-scene.ts` |
| `src/ui/workspace/next-region-patch.ts` | 0910 | 修改 | G2 | `src/ui/workspace/next-region-patch.ts` |
| `src/ui/workspace/next-scroll.ts` | 0911 | 修改 | G5 | `src/ui/workspace/next-scroll.ts` |
| `src/ui/workspace/next-visual-layer-paint.ts` | 0912 | 保留 | 无 | `src/ui/workspace/next-visual-layer-paint.ts` |
| `src/ui/workspace/pack-work-state.ts` | 0918 | 保留 | 无 | `src/ui/workspace/pack-work-state.ts` |
| `src/ui/workspace/pack-working-definitions.ts` | 0918 | 拆分/保留原位 | G4, G8 | `src/ui/workspace/author-file-actions.ts`；`src/ui/workspace/pack-working-definitions.ts` |
| `src/ui/workspace/pack-working-files.ts` | 0918 | 拆分/保留原位 | G2, G4, G8 | `src/ui/workspace/author-file-actions.ts`；`src/ui/workspace/pack-working-files.ts` |
| `src/ui/workspace/runtime-pack-source.ts` | 0918 | 保留 | 无 | `src/ui/workspace/runtime-pack-source.ts` |
| `src/ui/workspace/single-tree.ts` | 0917 | 保留 | 无 | `src/ui/workspace/single-tree.ts` |
| `src/ui/workspace/story-presentation-session.ts` | 0903 | 修改 | G2 | `src/ui/workspace/story-presentation-session.ts` |
| `src/ui/workspace/story-search.ts` | 0917 | 保留 | 无 | `src/ui/workspace/story-search.ts` |
| `src/ui/workspace/working-list-controls.ts` | 0918 | 保留 | 无 | `src/ui/workspace/working-list-controls.ts` |
| `src/ui/workspace/workspace-columns.ts` | 0908 | 修改 | G2 | `src/ui/workspace/workspace-columns.ts` |
| `src/ui/workspace/workspace-renderer.ts` | 0910 | 修改 | G2 | `src/ui/workspace/workspace-renderer.ts` |
| `src/ui/workspace/workspace-router.ts` | 0909 | 保留 | 无 | `src/ui/workspace/workspace-router.ts` |
| `src/vite-env.d.ts` | 0959 | 保留 | 无 | `src/vite-env.d.ts` |
| `tests/data/area-map/area-map-pack.test.ts` | 0936 | 保留 | 无 | `tests/data/area-map/area-map-pack.test.ts` |
| `tests/data/datapack/pack-parser.test.ts` | 0934 | 保留 | 无 | `tests/data/datapack/pack-parser.test.ts` |
| `tests/engine/effects/engine-witness.test.ts` | 0894 | 保留 | 无 | `tests/engine/effects/engine-witness.test.ts` |
| `tests/engine/effects/frames-runtime.test.ts` | 0894 | 保留 | 无 | `tests/engine/effects/frames-runtime.test.ts` |
| `tests/engine/effects/hosted-frame.test.ts` | 0894 | 保留 | 无 | `tests/engine/effects/hosted-frame.test.ts` |
| `tests/engine/effects/owned-affectors-runtime.test.ts` | 0894 | 保留 | 无 | `tests/engine/effects/owned-affectors-runtime.test.ts` |
| `tests/engine/effects/source-contributions.test.ts` | 0894 | 保留 | 无 | `tests/engine/effects/source-contributions.test.ts` |
| `tests/engine/effects/spot-timed-command.test.ts` | 0937 | 保留 | 无 | `tests/engine/effects/spot-timed-command.test.ts` |
| `tests/engine/effects/timed-affectors.test.ts` | 0894 | 保留 | 无 | `tests/engine/effects/timed-affectors.test.ts` |
| `tests/engine/effects/timed-grant-binding.test.ts` | 0894 | 保留 | 无 | `tests/engine/effects/timed-grant-binding.test.ts` |
| `tests/engine/effects/trigger-snapshots.test.ts` | 0894 | 保留 | 无 | `tests/engine/effects/trigger-snapshots.test.ts` |
| `tests/engine/effects/watch-rollback.test.ts` | 0894 | 保留 | 无 | `tests/engine/effects/watch-rollback.test.ts` |
| `tests/engine/progression/global-enhancement.test.ts` | 0938 | 保留 | 无 | `tests/engine/progression/global-enhancement.test.ts` |
| `tests/engine/story/story-test-fixtures.ts` | 0961 | 保留 | 无 | `tests/engine/story/story-test-fixtures.ts` |
| `tests/engine/theme-next/color.test.ts` | 0895 | 保留 | 无 | `tests/engine/theme-next/color.test.ts` |
| `tests/engine/theme-next/foreground.test.ts` | 0895 | 保留 | 无 | `tests/engine/theme-next/foreground.test.ts` |
| `tests/engine/theme-next/palette-document.test.ts` | 0895 | 保留 | 无 | `tests/engine/theme-next/palette-document.test.ts` |
| `tests/engine/theme-next/scheme.test.ts` | 0895 | 保留 | 无 | `tests/engine/theme-next/scheme.test.ts` |
| `tests/engine/theme-next/scope-document.test.ts` | 0895 | 保留 | 无 | `tests/engine/theme-next/scope-document.test.ts` |
| `tests/engine/theme/next-source.test.ts` | 0895 | 修改 | G5 | `tests/engine/theme/next-source.test.ts` |
| `tests/engine/theme/next.test.ts` | 0895 | 保留 | 无 | `tests/engine/theme/next.test.ts` |
| `tests/engine/theme/user-theme-service.test.ts` | 0895 | 保留 | 无 | `tests/engine/theme/user-theme-service.test.ts` |
| `tests/engine/world/init-global-lifecycle.test.ts` | 0936 | 保留 | 无 | `tests/engine/world/init-global-lifecycle.test.ts` |
| `tests/engineering-modularization/adoption-atomicity.test.ts` | 0930 | 修改 | G6 | `tests/engineering-modularization/adoption-atomicity.test.ts` |
| `tests/engineering-modularization/adoption-indexeddb.test.ts` | 0930 | 保留 | 无 | `tests/engineering-modularization/adoption-indexeddb.test.ts` |
| `tests/engineering-modularization/area-travel-commit.test.ts` | 0936 | 修改 | G5 | `tests/engineering-modularization/area-travel-commit.test.ts` |
| `tests/engineering-modularization/author-action-receipt.test.ts` | 0918 | 保留 | 无 | `tests/engineering-modularization/author-action-receipt.test.ts` |
| `tests/engineering-modularization/author-bookmarks.test.ts` | 0917 | 保留 | 无 | `tests/engineering-modularization/author-bookmarks.test.ts` |
| `tests/engineering-modularization/author-content-session.test.ts` | 0935 | 保留 | 无 | `tests/engineering-modularization/author-content-session.test.ts` |
| `tests/engineering-modularization/author-content-sources.test.ts` | 0935 | 保留 | 无 | `tests/engineering-modularization/author-content-sources.test.ts` |
| `tests/engineering-modularization/author-device-preset.test.ts` | 0961 | 保留 | 无 | `tests/engineering-modularization/author-device-preset.test.ts` |
| `tests/engineering-modularization/author-editor-history.test.ts` | 0918 | 保留 | 无 | `tests/engineering-modularization/author-editor-history.test.ts` |
| `tests/engineering-modularization/author-integrated-buttons.test.ts` | 0916 | 修改 | G4, G8 | `tests/engineering-modularization/author-integrated-buttons.test.ts` |
| `tests/engineering-modularization/author-linked-story-navi.test.ts` | 0921 | 保留 | 无 | `tests/engineering-modularization/author-linked-story-navi.test.ts` |
| `tests/engineering-modularization/author-navi.test.ts` | 0917 | 保留 | 无 | `tests/engineering-modularization/author-navi.test.ts` |
| `tests/engineering-modularization/author-pack-indexeddb.test.ts` | 0933 | 修改 | G2, G4, G8 | `tests/engineering-modularization/author-pack-indexeddb.test.ts` |
| `tests/engineering-modularization/author-preview-run-storage.test.ts` | 0924 | 保留 | 无 | `tests/engineering-modularization/author-preview-run-storage.test.ts` |
| `tests/engineering-modularization/author-receipt-native.test.ts` | 0918 | 保留 | 无 | `tests/engineering-modularization/author-receipt-native.test.ts` |
| `tests/engineering-modularization/author-required-creation.test.ts` | 0923 | 保留 | 无 | `tests/engineering-modularization/author-required-creation.test.ts` |
| `tests/engineering-modularization/author-roundtrip.test.ts` | 0935 | 保留 | 无 | `tests/engineering-modularization/author-roundtrip.test.ts` |
| `tests/engineering-modularization/author-story-effective-relations-ui.test.ts` | 0941 | 保留 | 无 | `tests/engineering-modularization/author-story-effective-relations-ui.test.ts` |
| `tests/engineering-modularization/author-story-effective-relations.test.ts` | 0941 | 保留 | 无 | `tests/engineering-modularization/author-story-effective-relations.test.ts` |
| `tests/engineering-modularization/author-story-view-save.test.ts` | 0919 | 保留 | 无 | `tests/engineering-modularization/author-story-view-save.test.ts` |
| `tests/engineering-modularization/author-version-provider-targets.test.ts` | 0918 | 保留 | 无 | `tests/engineering-modularization/author-version-provider-targets.test.ts` |
| `tests/engineering-modularization/author-version-readiness-probe.test.ts` | 0918 | 保留 | 无 | `tests/engineering-modularization/author-version-readiness-probe.test.ts` |
| `tests/engineering-modularization/author-view-save.test.ts` | 0918 | 保留 | 无 | `tests/engineering-modularization/author-view-save.test.ts` |
| `tests/engineering-modularization/author-world-entity-sources.test.ts` | 0926 | 修改 | G4, G8 | `tests/engineering-modularization/author-world-entity-sources.test.ts` |
| `tests/engineering-modularization/authoring-current-format.test.ts` | 0935 | 保留 | 无 | `tests/engineering-modularization/authoring-current-format.test.ts` |
| `tests/engineering-modularization/authoring-legacy-writes.test.ts` | 0935 | 保留 | 无 | `tests/engineering-modularization/authoring-legacy-writes.test.ts` |
| `tests/engineering-modularization/authoring-project-index.test.ts` | 0935 | 保留 | 无 | `tests/engineering-modularization/authoring-project-index.test.ts` |
| `tests/engineering-modularization/boot-v4-recovery.test.ts` | 0931 | 保留 | 无 | `tests/engineering-modularization/boot-v4-recovery.test.ts` |
| `tests/engineering-modularization/character-global-statistics.test.ts` | 0938 | 修改 | G5 | `tests/engineering-modularization/character-global-statistics.test.ts` |
| `tests/engineering-modularization/command-affector-integration.test.ts` | 0932 | 保留 | 无 | `tests/engineering-modularization/command-affector-integration.test.ts` |
| `tests/engineering-modularization/command-commit.test.ts` | 0932 | 保留 | 无 | `tests/engineering-modularization/command-commit.test.ts` |
| `tests/engineering-modularization/command-notifications.test.ts` | 0932 | 保留 | 无 | `tests/engineering-modularization/command-notifications.test.ts` |
| `tests/engineering-modularization/commerce-receipt-feedback.test.ts` | 0937 | 保留 | 无 | `tests/engineering-modularization/commerce-receipt-feedback.test.ts` |
| `tests/engineering-modularization/content-incremental.test.ts` | 0934 | 保留 | 无 | `tests/engineering-modularization/content-incremental.test.ts` |
| `tests/engineering-modularization/content-link.test.ts` | 0935 | 保留 | 无 | `tests/engineering-modularization/content-link.test.ts` |
| `tests/engineering-modularization/content-project-input.test.ts` | 0934 | 保留 | 无 | `tests/engineering-modularization/content-project-input.test.ts` |
| `tests/engineering-modularization/content-query.test.ts` | 0935 | 保留 | 无 | `tests/engineering-modularization/content-query.test.ts` |
| `tests/engineering-modularization/content-source.test.ts` | 0935 | 保留 | 无 | `tests/engineering-modularization/content-source.test.ts` |
| `tests/engineering-modularization/current-base-export.test.ts` | 0934 | 保留 | 无 | `tests/engineering-modularization/current-base-export.test.ts` |
| `fd244af8:tests/engineering-modularization/current-operation-authoring.test.ts` | 0925 | 保留 | 无 | `fd244af8:tests/engineering-modularization/current-operation-authoring.test.ts` |
| `tests/engineering-modularization/current-project-layout.test.ts` | 0934 | 保留 | 无 | `tests/engineering-modularization/current-project-layout.test.ts` |
| `tests/engineering-modularization/current-schema.test.ts` | 0934 | 保留 | 无 | `tests/engineering-modularization/current-schema.test.ts` |
| `tests/engineering-modularization/declared-project.test.ts` | 0934 | 保留 | 无 | `tests/engineering-modularization/declared-project.test.ts` |
| `tests/engineering-modularization/engine-0567-checkpoint.test.ts` | 0931 | 保留 | 无 | `tests/engineering-modularization/engine-0567-checkpoint.test.ts` |
| `tests/engineering-modularization/engine-0567-domain-restore.test.ts` | 0931 | 保留 | 无 | `tests/engineering-modularization/engine-0567-domain-restore.test.ts` |
| `tests/engineering-modularization/engine-0567-player-facts.test.ts` | 0931 | 保留 | 无 | `tests/engineering-modularization/engine-0567-player-facts.test.ts` |
| `tests/engineering-modularization/engine-0567-product-checkpoint.test.ts` | 0931 | 保留 | 无 | `tests/engineering-modularization/engine-0567-product-checkpoint.test.ts` |
| `tests/engineering-modularization/engine-0567-session-bindings.test.ts` | 0931 | 保留 | 无 | `tests/engineering-modularization/engine-0567-session-bindings.test.ts` |
| `tests/engineering-modularization/engine-profile-fixture.ts` | 0961 | 保留 | 无 | `tests/engineering-modularization/engine-profile-fixture.ts` |
| `tests/engineering-modularization/engine-profile-meter.ts` | 0961 | 保留 | 无 | `tests/engineering-modularization/engine-profile-meter.ts` |
| `tests/engineering-modularization/engine-profile.test.ts` | 0961 | 保留 | 无 | `tests/engineering-modularization/engine-profile.test.ts` |
| `tests/engineering-modularization/engine-vertical/fixture.test.ts` | 0961 | 保留 | 无 | `tests/engineering-modularization/engine-vertical/fixture.test.ts` |
| `tests/engineering-modularization/engine-vertical/fixture.ts` | 0961 | 保留 | 无 | `tests/engineering-modularization/engine-vertical/fixture.ts` |
| `tests/engineering-modularization/engine-vertical/ownership.test.ts` | 0961 | 修改 | G1 | `tests/engineering-modularization/engine-vertical/ownership.test.ts` |
| `tests/engineering-modularization/engine-vertical/product.test.ts` | 0961 | 保留 | 无 | `tests/engineering-modularization/engine-vertical/product.test.ts` |
| `tests/engineering-modularization/entity-document.test.ts` | 0926 | 保留 | 无 | `tests/engineering-modularization/entity-document.test.ts` |
| `tests/engineering-modularization/entity-files.test.ts` | 0926 | 保留 | 无 | `tests/engineering-modularization/entity-files.test.ts` |
| `tests/engineering-modularization/entity-panel.test.ts` | 0926 | 保留 | 无 | `tests/engineering-modularization/entity-panel.test.ts` |
| `tests/engineering-modularization/entity-routes.test.ts` | 0926 | 保留 | 无 | `tests/engineering-modularization/entity-routes.test.ts` |
| `tests/engineering-modularization/entity-settings.test.ts` | 0926 | 保留 | 无 | `tests/engineering-modularization/entity-settings.test.ts` |
| `tests/engineering-modularization/formal-init-transaction.test.ts` | 0936 | 保留 | 无 | `tests/engineering-modularization/formal-init-transaction.test.ts` |
| `tests/engineering-modularization/gacha-settlement.test.ts` | 0937 | 修改 | G5 | `tests/engineering-modularization/gacha-settlement.test.ts` |
| `tests/engineering-modularization/game-num-invalidation.test.ts` | 0891 | 修改 | G1 | `tests/engineering-modularization/game-num-invalidation.test.ts` |
| `tests/engineering-modularization/incremental-assertions.ts` | 0934 | 保留 | 无 | `tests/engineering-modularization/incremental-assertions.ts` |
| `tests/engineering-modularization/init-run-offline-window.test.ts` | 0937 | 保留 | 无 | `tests/engineering-modularization/init-run-offline-window.test.ts` |
| `tests/engineering-modularization/instance-handover.test.ts` | 0930 | 保留 | 无 | `tests/engineering-modularization/instance-handover.test.ts` |
| `fd244af8:tests/engineering-modularization/map-step.test.ts` | 0952 | 修改 | G7 | `fd244af8:tests/engineering-modularization/map-step.test.ts` |
| `tests/engineering-modularization/next-records-browser-state.test.ts` | 0915 | 修改 | G2 | `tests/engineering-modularization/next-records-browser-state.test.ts` |
| `tests/engineering-modularization/next-story-workspace-directory.test.ts` | 0915 | 保留 | 无 | `tests/engineering-modularization/next-story-workspace-directory.test.ts` |
| `tests/engineering-modularization/offline-compression.test.ts` | 0937 | 保留 | 无 | `tests/engineering-modularization/offline-compression.test.ts` |
| `tests/engineering-modularization/offline-feedback.test.ts` | 0937 | 保留 | 无 | `tests/engineering-modularization/offline-feedback.test.ts` |
| `tests/engineering-modularization/offline-settlement.test.ts` | 0937 | 保留 | 无 | `tests/engineering-modularization/offline-settlement.test.ts` |
| `fd244af8:tests/engineering-modularization/operation-step.test.ts` | 0955 | 修改 | G7 | `fd244af8:tests/engineering-modularization/operation-step.test.ts` |
| `tests/engineering-modularization/pack-maintenance-entry.test.ts` | 0916 | 保留 | 无 | `tests/engineering-modularization/pack-maintenance-entry.test.ts` |
| `tests/engineering-modularization/passive-story-rng.test.ts` | 0940 | 保留 | 无 | `tests/engineering-modularization/passive-story-rng.test.ts` |
| `tests/engineering-modularization/payment-authorization.test.ts` | 0937 | 保留 | 无 | `tests/engineering-modularization/payment-authorization.test.ts` |
| `tests/engineering-modularization/prepared-content.test.ts` | 0934 | 保留 | 无 | `tests/engineering-modularization/prepared-content.test.ts` |
| `tests/engineering-modularization/r1-regressions-adoption-failures.test.ts` | 0930 | 保留 | 无 | `tests/engineering-modularization/r1-regressions-adoption-failures.test.ts` |
| `tests/engineering-modularization/r1-regressions-document-lifecycle.test.ts` | 0918 | 保留 | 无 | `tests/engineering-modularization/r1-regressions-document-lifecycle.test.ts` |
| `tests/engineering-modularization/r1-regressions-entry-pool.test.ts` | 0940 | 保留 | 无 | `tests/engineering-modularization/r1-regressions-entry-pool.test.ts` |
| `tests/engineering-modularization/r1-regressions-file-persistence.test.ts` | 0933 | 修改 | G4, G8 | `tests/engineering-modularization/r1-regressions-file-persistence.test.ts` |
| `tests/engineering-modularization/r1-regressions-fixture.ts` | 0961 | 保留 | 无 | `tests/engineering-modularization/r1-regressions-fixture.ts` |
| `tests/engineering-modularization/r1-regressions-layout-recovery.test.ts` | 0917 | 保留 | 无 | `tests/engineering-modularization/r1-regressions-layout-recovery.test.ts` |
| `tests/engineering-modularization/r1-regressions-pack-recovery.test.ts` | 0933 | 保留 | 无 | `tests/engineering-modularization/r1-regressions-pack-recovery.test.ts` |
| `tests/engineering-modularization/r1-regressions-story-forms.test.ts` | 0919 | 保留 | 无 | `tests/engineering-modularization/r1-regressions-story-forms.test.ts` |
| `tests/engineering-modularization/r1-regressions-working-declarations.test.ts` | 0961 | 修改 | G4, G8 | `tests/engineering-modularization/r1-regressions-working-declarations.test.ts` |
| `tests/engineering-modularization/r1-regressions-world-forms.test.ts` | 0926 | 保留 | 无 | `tests/engineering-modularization/r1-regressions-world-forms.test.ts` |
| `tests/engineering-modularization/records-update-wave.test.ts` | 0908 | 修改 | G2 | `tests/engineering-modularization/records-update-wave.test.ts` |
| `tests/engineering-modularization/resource-wallet-settlement.test.ts` | 0937 | 保留 | 无 | `tests/engineering-modularization/resource-wallet-settlement.test.ts` |
| `tests/engineering-modularization/retired-facility-manager.test.ts` | 0937 | 修改 | G6 | `tests/engineering-modularization/retired-facility-manager.test.ts` |
| `tests/engineering-modularization/review-area-arrival.test.ts` | 0936 | 保留 | 无 | `tests/engineering-modularization/review-area-arrival.test.ts` |
| `tests/engineering-modularization/review-direct-effects.test.ts` | 0894 | 保留 | 无 | `tests/engineering-modularization/review-direct-effects.test.ts` |
| `tests/engineering-modularization/runtime-commit-observation.test.ts` | 0932 | 保留 | 无 | `tests/engineering-modularization/runtime-commit-observation.test.ts` |
| `tests/engineering-modularization/runtime-ui-ports.test.ts` | 0927 | 保留 | 无 | `tests/engineering-modularization/runtime-ui-ports.test.ts` |
| `tests/engineering-modularization/shop-init-settlement.test.ts` | 0937 | 保留 | 无 | `tests/engineering-modularization/shop-init-settlement.test.ts` |
| `tests/engineering-modularization/spot-growth-fixture.ts` | 0937 | 保留 | 无 | `tests/engineering-modularization/spot-growth-fixture.ts` |
| `tests/engineering-modularization/spot-growth-preview.test.ts` | 0937 | 保留 | 无 | `tests/engineering-modularization/spot-growth-preview.test.ts` |
| `tests/engineering-modularization/spot-growth.test.ts` | 0937 | 保留 | 无 | `tests/engineering-modularization/spot-growth.test.ts` |
| `tests/engineering-modularization/spot-payment-intent.test.ts` | 0937 | 保留 | 无 | `tests/engineering-modularization/spot-payment-intent.test.ts` |
| `tests/engineering-modularization/spot-tag-authority.test.ts` | 0937 | 保留 | 无 | `tests/engineering-modularization/spot-tag-authority.test.ts` |
| `tests/engineering-modularization/star-settlement.test.ts` | 0938 | 保留 | 无 | `tests/engineering-modularization/star-settlement.test.ts` |
| `tests/engineering-modularization/step-retry.test.ts` | 0932 | 保留 | 无 | `tests/engineering-modularization/step-retry.test.ts` |
| `tests/engineering-modularization/story-arrival-follow-up.test.ts` | 0941 | 保留 | 无 | `tests/engineering-modularization/story-arrival-follow-up.test.ts` |
| `tests/engineering-modularization/story-completion.test.ts` | 0944 | 修改 | G6 | `tests/engineering-modularization/story-completion.test.ts` |
| `tests/engineering-modularization/story-effect-handoff.test.ts` | 0941 | 修改 | G6 | `tests/engineering-modularization/story-effect-handoff.test.ts` |
| `tests/engineering-modularization/story-effect-pump.test.ts` | 0941 | 修改 | G6 | `tests/engineering-modularization/story-effect-pump.test.ts` |
| `tests/engineering-modularization/story-presentation-session.test.ts` | 0903 | 修改 | G2 | `tests/engineering-modularization/story-presentation-session.test.ts` |
| `tests/engineering-modularization/story-press-resume.test.ts` | 0945 | 修改 | G6 | `tests/engineering-modularization/story-press-resume.test.ts` |
| `tests/engineering-modularization/theme-author-working-file.test.ts` | 0912 | 保留 | 无 | `tests/engineering-modularization/theme-author-working-file.test.ts` |
| `tests/engineering-modularization/workbench-registration.test.ts` | 0916 | 保留 | 无 | `tests/engineering-modularization/workbench-registration.test.ts` |
| `tests/engineering-modularization/working-content-query.test.ts` | 0935 | 保留 | 无 | `tests/engineering-modularization/working-content-query.test.ts` |
| `tests/setup.ts` | 0961 | 保留 | 无 | `tests/setup.ts` |
| `tests/tooling/archive-docs.test.ts` | 0959 | 保留 | 无 | `tests/tooling/archive-docs.test.ts` |
| `tests/tooling/engine-repairs.test.ts` | 0959 | 修改 | G8 | `tests/tooling/engine-repairs.test.ts` |
| `tests/tooling/regression-assets.test.ts` | 0959 | 保留 | 无 | `tests/tooling/regression-assets.test.ts` |
| `tests/tooling/startup-assets.test.ts` | 0959 | 修改 | G8 | `tests/tooling/startup-assets.test.ts` |
| `tests/tooling/task-manager.test.ts` | 0959 | 保留 | 无 | `tests/tooling/task-manager.test.ts` |
| `tests/ui/character/player-character-collection.test.ts` | 0938 | 保留 | 无 | `tests/ui/character/player-character-collection.test.ts` |
| `tests/ui/character/player-character-facts.test.ts` | 0938 | 保留 | 无 | `tests/ui/character/player-character-facts.test.ts` |
| `tests/ui/components/global-enhancement-select.test.ts` | 0909 | 保留 | 无 | `tests/ui/components/global-enhancement-select.test.ts` |
| `tests/ui/controller/author-adoption-workflow.test.ts` | 0930 | 保留 | 无 | `tests/ui/controller/author-adoption-workflow.test.ts` |
| `tests/ui/controller/controller-tab-linkage.test.ts` | 0961 | 保留 | 无 | `tests/ui/controller/controller-tab-linkage.test.ts` |
| `tests/ui/controller/lobby-selector-mount.test.ts` | 0909 | 保留 | 无 | `tests/ui/controller/lobby-selector-mount.test.ts` |
| `tests/ui/controller/next-settings-page.test.ts` | 0904 | 修改 | G2, G3 | `tests/ui/controller/next-settings-page.test.ts` |
| `tests/ui/controller/session-recovery.test.ts` | 0931 | 修改 | G2 | `tests/ui/controller/session-recovery.test.ts` |
| `tests/ui/controller/ui-host-lifetime.test.ts` | 0907 | 修改 | G3 | `tests/ui/controller/ui-host-lifetime.test.ts` |
| `tests/ui/controller/ui-update-dispatcher.test.ts` | 0908 | 修改 | G2, G3 | `tests/ui/controller/ui-update-dispatcher.test.ts` |
| `tests/ui/interaction/host-owned-portals.test.ts` | 0910 | 保留 | 无 | `tests/ui/interaction/host-owned-portals.test.ts` |
| `tests/ui/pipeline-measure.ts` | 0961 | 保留 | 无 | `tests/ui/pipeline-measure.ts` |
| `tests/ui/runtime-editor/runtime-editor-payment-actions.test.ts` | 0925 | 修改 | G4 | `tests/ui/runtime-editor/runtime-editor-payment-actions.test.ts` |
| `tests/ui/startup/development-datapack-loader.test.ts` | 0961 | 保留 | 无 | `tests/ui/startup/development-datapack-loader.test.ts` |
| `tests/ui/theme/editor-theme-memory.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/editor-theme-memory.test.ts` |
| `tests/ui/theme/header-brand-color.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/header-brand-color.test.ts` |
| `tests/ui/theme/host-visual-intent-0748.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/host-visual-intent-0748.test.ts` |
| `tests/ui/theme/host-visual-templates-0750.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/host-visual-templates-0750.test.ts` |
| `tests/ui/theme/next-author-paint-boundary.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-author-paint-boundary.test.ts` |
| `tests/ui/theme/next-card-picture.test.ts` | 0912 | 修改 | G2 | `tests/ui/theme/next-card-picture.test.ts` |
| `tests/ui/theme/next-control-forest.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-control-forest.test.ts` |
| `tests/ui/theme/next-control-incremental.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-control-incremental.test.ts` |
| `tests/ui/theme/next-control-refresh.test.ts` | 0912 | 修改 | G3 | `tests/ui/theme/next-control-refresh.test.ts` |
| `tests/ui/theme/next-control-relationships-0746.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-control-relationships-0746.test.ts` |
| `tests/ui/theme/next-control-resources-0746.test.ts` | 0912 | 修改 | G3, G5 | `tests/ui/theme/next-control-resources-0746.test.ts` |
| `tests/ui/theme/next-control-scope.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-control-scope.test.ts` |
| `tests/ui/theme/next-fixed-style.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-fixed-style.test.ts` |
| `tests/ui/theme/next-game-local-paint.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-game-local-paint.test.ts` |
| `tests/ui/theme/next-native-follow.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-native-follow.test.ts` |
| `tests/ui/theme/next-ownership-lifetime-0751.test.ts` | 0912 | 修改 | G3, G5 | `tests/ui/theme/next-ownership-lifetime-0751.test.ts` |
| `tests/ui/theme/next-ownership-writer-0749.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-ownership-writer-0749.test.ts` |
| `tests/ui/theme/next-scope-author-file.test.ts` | 0918 | 保留 | 无 | `tests/ui/theme/next-scope-author-file.test.ts` |
| `tests/ui/theme/next-selector-paint.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-selector-paint.test.ts` |
| `tests/ui/theme/next-selector-snapshot-0751.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-selector-snapshot-0751.test.ts` |
| `tests/ui/theme/next-shaped-edge-0752.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-shaped-edge-0752.test.ts` |
| `tests/ui/theme/next-surface-resolver.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-surface-resolver.test.ts` |
| `tests/ui/theme/next-surface.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-surface.test.ts` |
| `tests/ui/theme/next-theme-cascade.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-theme-cascade.test.ts` |
| `tests/ui/theme/next-theme-projection.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-theme-projection.test.ts` |
| `tests/ui/theme/next-theme-value-validation-0752.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-theme-value-validation-0752.test.ts` |
| `tests/ui/theme/next-visual-output-ownership.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-visual-output-ownership.test.ts` |
| `tests/ui/theme/selector-theme.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/selector-theme.test.ts` |
| `tests/ui/theme/theme-independence.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/theme-independence.test.ts` |
| `tests/ui/theme/theme-lab.test.ts` | 0912 | 修改 | G3 | `tests/ui/theme/theme-lab.test.ts` |
| `tests/ui/theme/theme-patch-snapshot.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/theme-patch-snapshot.test.ts` |
| `tests/ui/theme/theme-portal-transaction-0746.test.ts` | 0912 | 修改 | G3 | `tests/ui/theme/theme-portal-transaction-0746.test.ts` |
| `tests/ui/theme/theme-recipe-lab.test.ts` | 0912 | 修改 | G3 | `tests/ui/theme/theme-recipe-lab.test.ts` |
| `tests/ui/theme/theme-switch-transaction.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/theme-switch-transaction.test.ts` |
| `tests/ui/workspace/author-content-version-workbench.test.ts` | 0916 | 修改 | G2 | `tests/ui/workspace/author-content-version-workbench.test.ts` |
| `tests/ui/workspace/author-diagnostic-review.test.ts` | 0918 | 修改 | G4, G8 | `tests/ui/workspace/author-diagnostic-review.test.ts` |
| `tests/ui/workspace/author-file-version-selection.test.ts` | 0918 | 保留 | 无 | `tests/ui/workspace/author-file-version-selection.test.ts` |
| `tests/ui/workspace/author-maintenance-tool.test.ts` | 0916 | 保留 | 无 | `tests/ui/workspace/author-maintenance-tool.test.ts` |
| `tests/ui/workspace/author-save-conflict-choice.test.ts` | 0918 | 保留 | 无 | `tests/ui/workspace/author-save-conflict-choice.test.ts` |
| `tests/ui/workspace/content-columns.test.ts` | 0908 | 修改 | G2, G8 | `tests/ui/workspace/content-columns.test.ts` |
| `tests/ui/workspace/dev-navigation-routing.test.ts` | 0909 | 修改 | G8 | `tests/ui/workspace/dev-navigation-routing.test.ts` |
| `tests/ui/workspace/editor-explorer-loading.test.ts` | 0917 | 保留 | 无 | `tests/ui/workspace/editor-explorer-loading.test.ts` |
| `tests/ui/workspace/editor-explorer-structure.test.ts` | 0917 | 修改 | G4 | `tests/ui/workspace/editor-explorer-structure.test.ts` |
| `tests/ui/workspace/editor-frame-geometry.test.ts` | 0916 | 保留 | 无 | `tests/ui/workspace/editor-frame-geometry.test.ts` |
| `tests/ui/workspace/editor-static-directory.test.ts` | 0917 | 保留 | 无 | `tests/ui/workspace/editor-static-directory.test.ts` |
| `tests/ui/workspace/entity-document-close.test.ts` | 0926 | 保留 | 无 | `tests/ui/workspace/entity-document-close.test.ts` |
| `tests/ui/workspace/entity-document-views.test.ts` | 0926 | 保留 | 无 | `tests/ui/workspace/entity-document-views.test.ts` |
| `tests/ui/workspace/game-page-renderers.test.ts` | 0899 | 修改 | G1, G2 | `tests/ui/workspace/game-page-renderers.test.ts` |
| `tests/ui/workspace/historical-entry-identity.test.ts` | 0921 | 保留 | 无 | `tests/ui/workspace/historical-entry-identity.test.ts` |
| `tests/ui/workspace/next-area-facility.test.ts` | 0914 | 保留 | 无 | `tests/ui/workspace/next-area-facility.test.ts` |
| `tests/ui/workspace/next-area-model.test.ts` | 0914 | 保留 | 无 | `tests/ui/workspace/next-area-model.test.ts` |
| `tests/ui/workspace/next-area-page-integration.test.ts` | 0914 | 修改 | G1 | `tests/ui/workspace/next-area-page-integration.test.ts` |
| `tests/ui/workspace/next-area-visual.test.ts` | 0914 | 修改 | G2 | `tests/ui/workspace/next-area-visual.test.ts` |
| `tests/ui/workspace/next-contact-visual.test.ts` | 0914 | 保留 | 无 | `tests/ui/workspace/next-contact-visual.test.ts` |
| `tests/ui/workspace/next-contacts-page-integration.test.ts` | 0914 | 修改 | G1, G2, G8 | `tests/ui/workspace/next-contacts-page-integration.test.ts` |
| `tests/ui/workspace/next-contacts-targeted-refresh.test.ts` | 0914 | 保留 | 无 | `tests/ui/workspace/next-contacts-targeted-refresh.test.ts` |
| `tests/ui/workspace/next-datapack-integration.test.ts` | 0904 | 保留 | 无 | `tests/ui/workspace/next-datapack-integration.test.ts` |
| `tests/ui/workspace/next-gacha-integration.test.ts` | 0902 | 修改 | G1, G2 | `tests/ui/workspace/next-gacha-integration.test.ts` |
| `tests/ui/workspace/next-game-page-handoff.test.ts` | 0910 | 修改 | G1, G2, G3 | `tests/ui/workspace/next-game-page-handoff.test.ts` |
| `tests/ui/workspace/next-inventory-integration.test.ts` | 0902 | 修改 | G1 | `tests/ui/workspace/next-inventory-integration.test.ts` |
| `tests/ui/workspace/next-play-motion.test.ts` | 0910 | 保留 | 无 | `tests/ui/workspace/next-play-motion.test.ts` |
| `tests/ui/workspace/next-play-scene.test.ts` | 0910 | 保留 | 无 | `tests/ui/workspace/next-play-scene.test.ts` |
| `tests/ui/workspace/next-saves-page.test.ts` | 0904 | 修改 | G2 | `tests/ui/workspace/next-saves-page.test.ts` |
| `tests/ui/workspace/next-shop-integration.test.ts` | 0902 | 修改 | G1 | `tests/ui/workspace/next-shop-integration.test.ts` |
| `tests/ui/workspace/next-spot-portals.test.ts` | 0914 | 保留 | 无 | `tests/ui/workspace/next-spot-portals.test.ts` |
| `tests/ui/workspace/next-story-input-ownership.test.ts` | 0903 | 保留 | 无 | `tests/ui/workspace/next-story-input-ownership.test.ts` |
| `tests/ui/workspace/next-visual-image.test.ts` | 0912 | 保留 | 无 | `tests/ui/workspace/next-visual-image.test.ts` |
| `tests/ui/workspace/next-visual-layer-paint.test.ts` | 0912 | 保留 | 无 | `tests/ui/workspace/next-visual-layer-paint.test.ts` |
| `tests/ui/workspace/next-visual-layers.test.ts` | 0912 | 保留 | 无 | `tests/ui/workspace/next-visual-layers.test.ts` |
| `tests/ui/workspace/story-replay-confirmation.test.ts` | 0945 | 保留 | 无 | `tests/ui/workspace/story-replay-confirmation.test.ts` |
| `tests/ui/workspace/story-search-behavior.test.ts` | 0921 | 保留 | 无 | `tests/ui/workspace/story-search-behavior.test.ts` |
| `tests/ui/workspace/surface-styles.test.ts` | 0912 | 保留 | 无 | `tests/ui/workspace/surface-styles.test.ts` |
| `tools/node-graph-ui-demo/app.ts` | 0959 | 保留 | 无 | `tools/node-graph-ui-demo/app.ts` |
| `vite.config.ts` | 0959 | 保留 | 无 | `vite.config.ts` |
| `vitest.config.ts` | 0959 | 保留 | 无 | `vitest.config.ts` |

## 当前路径 → 原始责任或新增验证

| 当前路径 | 主责 Task | 结论 | 变更组 | 原始责任 |
|---|---:|---|---|---|
| `prototypes/afterclass/art.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/art.ts` |
| `prototypes/afterclass/atlas.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/atlas.ts` |
| `prototypes/afterclass/conversation-ui.test.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/conversation-ui.test.ts` |
| `prototypes/afterclass/conversation-ui.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/conversation-ui.ts` |
| `prototypes/afterclass/daylight.test.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/daylight.test.ts` |
| `prototypes/afterclass/engine.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/engine.ts` |
| `prototypes/afterclass/game-hud.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/game-hud.ts` |
| `prototypes/afterclass/main.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/main.ts` |
| `prototypes/afterclass/play.test.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/play.test.ts` |
| `prototypes/afterclass/ripple.test.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/ripple.test.ts` |
| `prototypes/afterclass/ripple.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/ripple.ts` |
| `prototypes/afterclass/scene-ui.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/scene-ui.ts` |
| `prototypes/afterclass/spots.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/spots.ts` |
| `prototypes/afterclass/stories.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/stories.ts` |
| `prototypes/afterclass/view-topology.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/view-topology.ts` |
| `prototypes/afterclass/vitest.config.ts` | 0959 | 保留 | 无 | `prototypes/afterclass/vitest.config.ts` |
| `scripts/architecture/performance-sample.mts` | 0961 | 新增验证 | G8 | 新验证，无旧实现 |
| `scripts/base-datapack-export.d.mts` | 0959 | 保留 | 无 | `scripts/base-datapack-export.d.mts` |
| `scripts/browser/game-visual-resource-fixture.config.ts` | 0959 | 保留 | 无 | `scripts/browser/game-visual-resource-fixture.config.ts` |
| `scripts/browser/theme-guard.config.ts` | 0959 | 保留 | 无 | `scripts/browser/theme-guard.config.ts` |
| `scripts/browser/theme-guard.ts` | 0959 | 修改 | G5 | `scripts/browser/theme-guard.ts` |
| `scripts/browser/theme-history.ts` | 0959 | 保留 | 无 | `scripts/browser/theme-history.ts` |
| `scripts/browser/theme-preview.config.ts` | 0959 | 保留 | 无 | `scripts/browser/theme-preview.config.ts` |
| `scripts/gen-engine-schema.d.mts` | 0959 | 保留 | 无 | `scripts/gen-engine-schema.d.mts` |
| `scripts/migrate-story-content.d.mts` | 0959 | 保留 | 无 | `scripts/migrate-story-content.d.mts` |
| `scripts/regression-assets.d.mts` | 0959 | 保留 | 无 | `scripts/regression-assets.d.mts` |
| `scripts/test-output-summary.d.mts` | 0959 | 保留 | 无 | `scripts/test-output-summary.d.mts` |
| `scripts/vite-startup-diagnostics.ts` | 0959 | 保留 | 无 | `scripts/vite-startup-diagnostics.ts` |
| `scripts/wiki-link-format.d.mts` | 0959 | 保留 | 无 | `scripts/wiki-link-format.d.mts` |
| `src/app/index.ts` | 0906 | 修改 | G5 | `src/app/index.ts` |
| `src/app/pack-configuration.ts` | 0906 | 保留 | 无 | `src/app/pack-configuration.ts` |
| `src/app/runtime-bootstrap.ts` | 0906 | 修改 | G5 | `src/app/runtime-bootstrap.ts` |
| `src/arona-clicker/content/affector-packs.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/affector-packs.ts` |
| `src/arona-clicker/content/base-datapack-source.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/base-datapack-source.ts` |
| `src/arona-clicker/content/character/affection-content.ts` | 0938 | 保留 | 无 | `src/arona-clicker/content/character/affection-content.ts` |
| `src/arona-clicker/content/character/bond-content.ts` | 0938 | 保留 | 无 | `src/arona-clicker/content/character/bond-content.ts` |
| `src/arona-clicker/content/character/chara-profiles.ts` | 0938 | 保留 | 无 | `src/arona-clicker/content/character/chara-profiles.ts` |
| `src/arona-clicker/content/character/character-persist.ts` | 0938 | 保留 | 无 | `src/arona-clicker/content/character/character-persist.ts` |
| `src/arona-clicker/content/character/character-variants.ts` | 0938 | 保留 | 无 | `src/arona-clicker/content/character/character-variants.ts` |
| `src/arona-clicker/content/character/characters.ts` | 0938 | 保留 | 无 | `src/arona-clicker/content/character/characters.ts` |
| `src/arona-clicker/content/def-factory/area.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/area.ts` |
| `src/arona-clicker/content/def-factory/chara-profile.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/chara-profile.ts` |
| `src/arona-clicker/content/def-factory/character.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/character.ts` |
| `src/arona-clicker/content/def-factory/color-equipment.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/color-equipment.ts` |
| `src/arona-clicker/content/def-factory/color-group.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/color-group.ts` |
| `src/arona-clicker/content/def-factory/cultivate-curve.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/cultivate-curve.ts` |
| `src/arona-clicker/content/def-factory/drop-table.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/drop-table.ts` |
| `src/arona-clicker/content/def-factory/enhancement.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/enhancement.ts` |
| `src/arona-clicker/content/def-factory/gacha-pool.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/gacha-pool.ts` |
| `src/arona-clicker/content/def-factory/gear.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/gear.ts` |
| `src/arona-clicker/content/def-factory/index.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/index.ts` |
| `src/arona-clicker/content/def-factory/init.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/init.ts` |
| `src/arona-clicker/content/def-factory/item.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/item.ts` |
| `src/arona-clicker/content/def-factory/passive-pool.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/passive-pool.ts` |
| `src/arona-clicker/content/def-factory/spot.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/spot.ts` |
| `src/arona-clicker/content/def-factory/story-entry.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/story-entry.ts` |
| `src/arona-clicker/content/def-factory/story.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/story.ts` |
| `src/arona-clicker/content/def-factory/variant.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/def-factory/variant.ts` |
| `src/arona-clicker/content/default-datapack.ts` | 0939 | 修改 | G5 | `src/arona-clicker/content/default-datapack.ts` |
| `src/arona-clicker/content/economy/drop-tables.ts` | 0937 | 保留 | 无 | `src/arona-clicker/content/economy/drop-tables.ts` |
| `src/arona-clicker/content/economy/gacha-pools.ts` | 0937 | 保留 | 无 | `src/arona-clicker/content/economy/gacha-pools.ts` |
| `src/arona-clicker/content/economy/items.ts` | 0937 | 保留 | 无 | `src/arona-clicker/content/economy/items.ts` |
| `src/arona-clicker/content/economy/shops.ts` | 0937 | 保留 | 无 | `src/arona-clicker/content/economy/shops.ts` |
| `src/arona-clicker/content/extras.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/extras.ts` |
| `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-actual-amount-threshold-example.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-actual-amount-threshold-example.ts` |
| `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-damage-applied-resource-example.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-damage-applied-resource-example.ts` |
| `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-damage-protection-example.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-damage-protection-example.ts` |
| `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-damage-reduction-example.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-damage-reduction-example.ts` |
| `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-effect-program-example.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-effect-program-example.ts` |
| `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-enemy-defeated-reward-example.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-enemy-defeated-reward-example.ts` |
| `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-heal-applied-resource-example.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-heal-applied-resource-example.ts` |
| `src/arona-clicker/content/gameplay-b/gameplay-b-map-datapack.ts` | 0947 | 保留 | 无 | `src/arona-clicker/content/gameplay-b/gameplay-b-map-datapack.ts` |
| `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-maprun-status-example.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-maprun-status-example.ts` |
| `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-prepared-tag-combo-example.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-prepared-tag-combo-example.ts` |
| `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-revive-example.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-revive-example.ts` |
| `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-status-damage-reward-example.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-status-damage-reward-example.ts` |
| `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-status-example.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-status-example.ts` |
| `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-status-expiry-reward-example.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/content/gameplay-b/gameplay-b-status-expiry-reward-example.ts` |
| `fd244af8:src/arona-clicker/content/gameplay-b/variant-training-content.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/content/gameplay-b/variant-training-content.ts` |
| `fd244af8:src/arona-clicker/content/gameplay-b/variant-training-scenario.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/content/gameplay-b/variant-training-scenario.ts` |
| `src/arona-clicker/content/index.ts` | 0939 | 修改 | G5, G6 | `src/arona-clicker/content/index.ts` |
| `src/arona-clicker/content/package-library.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/package-library.ts` |
| `src/arona-clicker/content/pics-assets.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/pics-assets.ts` |
| `src/arona-clicker/content/progression/color-equipments.ts` | 0938 | 保留 | 无 | `src/arona-clicker/content/progression/color-equipments.ts` |
| `src/arona-clicker/content/progression/colors.ts` | 0938 | 保留 | 无 | `src/arona-clicker/content/progression/colors.ts` |
| `src/arona-clicker/content/progression/cultivate-curves.ts` | 0938 | 保留 | 无 | `src/arona-clicker/content/progression/cultivate-curves.ts` |
| `src/arona-clicker/content/progression/enhancements.ts` | 0938 | 保留 | 无 | `src/arona-clicker/content/progression/enhancements.ts` |
| `src/arona-clicker/content/progression/gears.ts` | 0938 | 保留 | 无 | `src/arona-clicker/content/progression/gears.ts` |
| `src/arona-clicker/content/resource-definitions.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/resource-definitions.ts` |
| `src/arona-clicker/content/resources.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/resources.ts` |
| `src/arona-clicker/content/story/authored-story-catalog.ts` | 0940 | 修改 | G6 | `src/arona-clicker/content/story/authored-story-catalog.ts`；`b1796308:src/ui/columns/authored-story-catalog.ts` |
| `src/arona-clicker/content/story/stories.ts` | 0940 | 保留 | 无 | `src/arona-clicker/content/story/stories.ts` |
| `src/arona-clicker/content/story/story-abydos-main.ts` | 0940 | 保留 | 无 | `src/arona-clicker/content/story/story-abydos-main.ts` |
| `src/arona-clicker/content/story/story-active-entries.ts` | 0940 | 保留 | 无 | `src/arona-clicker/content/story/story-active-entries.ts` |
| `src/arona-clicker/content/story/story-chains.ts` | 0940 | 保留 | 无 | `src/arona-clicker/content/story/story-chains.ts` |
| `src/arona-clicker/content/story/story-conversation-walls.ts` | 0940 | 保留 | 无 | `src/arona-clicker/content/story/story-conversation-walls.ts` |
| `src/arona-clicker/content/story/story-directory.ts` | 0940 | 修改 | G6 | `src/arona-clicker/content/story/story-directory.ts` |
| `src/arona-clicker/content/story/story-hierarchy.ts` | 0940 | 修改 | G6 | `src/arona-clicker/content/story/story-hierarchy.ts` |
| `src/arona-clicker/content/story/story-hoshino.ts` | 0940 | 保留 | 无 | `src/arona-clicker/content/story/story-hoshino.ts` |
| `src/arona-clicker/content/story/story-millennium-main.ts` | 0940 | 保留 | 无 | `src/arona-clicker/content/story/story-millennium-main.ts` |
| `src/arona-clicker/content/story/story-passive-entries.ts` | 0940 | 保留 | 无 | `src/arona-clicker/content/story/story-passive-entries.ts` |
| `src/arona-clicker/content/story/story-pools.ts` | 0940 | 保留 | 无 | `src/arona-clicker/content/story/story-pools.ts` |
| `src/arona-clicker/content/story/story-regional-chat.ts` | 0940 | 保留 | 无 | `src/arona-clicker/content/story/story-regional-chat.ts` |
| `src/arona-clicker/content/story/story-schale-daily.ts` | 0940 | 保留 | 无 | `src/arona-clicker/content/story/story-schale-daily.ts` |
| `src/arona-clicker/content/story/story-schale-main.ts` | 0940 | 保留 | 无 | `src/arona-clicker/content/story/story-schale-main.ts` |
| `src/arona-clicker/content/story/story-shiroko.ts` | 0940 | 保留 | 无 | `src/arona-clicker/content/story/story-shiroko.ts` |
| `src/arona-clicker/content/theme-showcase.ts` | 0939 | 修改 | G5 | `src/arona-clicker/content/theme-showcase.ts` |
| `src/arona-clicker/content/triggers.ts` | 0939 | 保留 | 无 | `src/arona-clicker/content/triggers.ts` |
| `src/arona-clicker/content/world/areas.ts` | 0936 | 保留 | 无 | `src/arona-clicker/content/world/areas.ts` |
| `src/arona-clicker/content/world/inits.ts` | 0936 | 保留 | 无 | `src/arona-clicker/content/world/inits.ts` |
| `src/arona-clicker/content/world/spots.ts` | 0936 | 保留 | 无 | `src/arona-clicker/content/world/spots.ts` |
| `src/arona-clicker/contracts/character/availability-query.ts` | 0938 | 保留 | 无 | `src/arona-clicker/contracts/character/availability-query.ts` |
| `src/arona-clicker/contracts/character/character-progression.ts` | 0938 | 保留 | 无 | `src/arona-clicker/contracts/character/character-progression.ts` |
| `src/arona-clicker/contracts/character/roster-query.ts` | 0938 | 保留 | 无 | `src/arona-clicker/contracts/character/roster-query.ts` |
| `src/arona-clicker/contracts/character/star-settlement.ts` | 0938 | 修改 | G5 | `src/arona-clicker/contracts/character/star-settlement.ts` |
| `fd244af8:src/arona-clicker/contracts/character/variant-training-scenario.ts` | 0938 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/character/variant-training-scenario.ts` |
| `fd244af8:src/arona-clicker/contracts/character/variant-training.ts` | 0938 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/character/variant-training.ts` |
| `src/arona-clicker/contracts/character/variant-translation.ts` | 0938 | 保留 | 无 | `src/arona-clicker/contracts/character/variant-translation.ts` |
| `src/arona-clicker/contracts/economy/commerce-history.ts` | 0937 | 保留 | 无 | `src/arona-clicker/contracts/economy/commerce-history.ts` |
| `src/arona-clicker/contracts/economy/gacha-query.ts` | 0937 | 保留 | 无 | `src/arona-clicker/contracts/economy/gacha-query.ts` |
| `src/arona-clicker/contracts/economy/payment.ts` | 0937 | 保留 | 无 | `src/arona-clicker/contracts/economy/payment.ts` |
| `src/arona-clicker/contracts/economy/shop-query.ts` | 0937 | 修改 | G5 | `src/arona-clicker/contracts/economy/shop-query.ts` |
| `src/arona-clicker/contracts/index.ts` | 0927 | 修改 | G5 | `src/arona-clicker/contracts/index.ts` |
| `fd244af8:src/arona-clicker/contracts/map/map-cards.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/map/map-cards.ts` |
| `src/arona-clicker/contracts/map/map-content-resolver.ts` | 0947 | 保留 | 无 | `src/arona-clicker/contracts/map/map-content-resolver.ts` |
| `fd244af8:src/arona-clicker/contracts/map/map-effects.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/map/map-effects.ts` |
| `fd244af8:src/arona-clicker/contracts/map/map-entry.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/map/map-entry.ts` |
| `fd244af8:src/arona-clicker/contracts/map/map-relations.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/map/map-relations.ts` |
| `fd244af8:src/arona-clicker/contracts/map/map-run.ts` | 0947 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/map/map-run.ts` |
| `fd244af8:src/arona-clicker/contracts/operation/operation-action.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/operation/operation-action.ts` |
| `fd244af8:src/arona-clicker/contracts/operation/operation-beat.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/operation/operation-beat.ts` |
| `fd244af8:src/arona-clicker/contracts/operation/operation-content-resolver.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/operation/operation-content-resolver.ts` |
| `src/arona-clicker/contracts/operation/operation-observation.ts` | 0955 | 保留 | 无 | `src/arona-clicker/contracts/operation/operation-observation.ts` |
| `fd244af8:src/arona-clicker/contracts/operation/operation-participant.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/operation/operation-participant.ts` |
| `fd244af8:src/arona-clicker/contracts/operation/operation-resolution.ts` | 0954 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/operation/operation-resolution.ts` |
| `fd244af8:src/arona-clicker/contracts/operation/operation-save.ts` | 0955 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/operation/operation-save.ts` |
| `fd244af8:src/arona-clicker/contracts/operation/operation-scene-action.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/operation/operation-scene-action.ts` |
| `fd244af8:src/arona-clicker/contracts/operation/operation-skill.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/operation/operation-skill.ts` |
| `fd244af8:src/arona-clicker/contracts/operation/operation-view.ts` | 0955 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/operation/operation-view.ts` |
| `fd244af8:src/arona-clicker/contracts/operation/operation.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/operation/operation.ts` |
| `fd244af8:src/arona-clicker/contracts/operation/student-operation-profile.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/contracts/operation/student-operation-profile.ts` |
| `src/arona-clicker/contracts/presentation/entity-presentation-query.ts` | 0927 | 保留 | 无 | `src/arona-clicker/contracts/presentation/entity-presentation-query.ts` |
| `src/arona-clicker/contracts/presentation/pic-query.ts` | 0927 | 保留 | 无 | `src/arona-clicker/contracts/presentation/pic-query.ts` |
| `src/arona-clicker/contracts/presentation/theme-content.ts` | 0939 | 拆分/迁入 | G5 | `src/arona-clicker/services/presentation/next-theme-content.ts` |
| `src/arona-clicker/contracts/presentation/theme-input.ts` | 0939 | 拆分/迁入 | G5 | `src/arona-clicker/services/presentation/next-theme-input.ts` |
| `src/arona-clicker/contracts/presentation/theme-runtime-commands.ts` | 0939 | 拆分/迁入 | G5 | `src/arona-clicker/runtime/runtime-commands.ts`；`src/arona-clicker/services/progression/color-system.ts` |
| `src/arona-clicker/contracts/progression/color-equipment-query.ts` | 0938 | 保留 | 无 | `src/arona-clicker/contracts/progression/color-equipment-query.ts` |
| `src/arona-clicker/contracts/progression/color-query.ts` | 0938 | 修改 | G2, G5 | `src/arona-clicker/contracts/progression/color-query.ts` |
| `src/arona-clicker/contracts/progression/gear-query.ts` | 0938 | 保留 | 无 | `src/arona-clicker/contracts/progression/gear-query.ts` |
| `src/arona-clicker/contracts/runtime/achievement-query.ts` | 0927 | 拆分/迁入 | G5 | `src/arona-clicker/read-model/achievement-view.ts` |
| `src/arona-clicker/contracts/runtime/affector-query.ts` | 0927 | 保留 | 无 | `src/arona-clicker/contracts/runtime/affector-query.ts` |
| `src/arona-clicker/contracts/runtime/author-file-version.ts` | 0904 | 拆分/迁入 | G2 | `src/arona-clicker/runtime/runtime.ts` |
| `src/arona-clicker/contracts/runtime/command-outcome.ts` | 0927 | 保留 | 无 | `src/arona-clicker/contracts/runtime/command-outcome.ts` |
| `src/arona-clicker/contracts/runtime/condition-query.ts` | 0927 | 保留 | 无 | `src/arona-clicker/contracts/runtime/condition-query.ts` |
| `src/arona-clicker/contracts/runtime/content-catalog.ts` | 0927 | 修改 | G6 | `src/arona-clicker/contracts/runtime/content-catalog.ts` |
| `src/arona-clicker/contracts/runtime/development-commands.ts` | 0927 | 保留 | 无 | `src/arona-clicker/contracts/runtime/development-commands.ts` |
| `src/arona-clicker/contracts/runtime/effect-mutation.ts` | 0927 | 保留 | 无 | `src/arona-clicker/contracts/runtime/effect-mutation.ts` |
| `src/arona-clicker/contracts/runtime/event-catalog.ts` | 0927 | 保留 | 无 | `src/arona-clicker/contracts/runtime/event-catalog.ts` |
| `src/arona-clicker/contracts/runtime/game-read-model.ts` | 0927 | 拆分/迁入 | G5 | `src/arona-clicker/contracts/runtime/runtime.ts` |
| `src/arona-clicker/contracts/runtime/map-run-query.ts` | 0927 | 拆分/迁入 | G5 | `src/arona-clicker/contracts/runtime/runtime.ts` |
| `src/arona-clicker/contracts/runtime/mutation.ts` | 0927 | 修改 | G5 | `src/arona-clicker/contracts/runtime/mutation.ts` |
| `src/arona-clicker/contracts/runtime/offline-production.ts` | 0937 | 保留 | 无 | `src/arona-clicker/contracts/runtime/offline-production.ts` |
| `src/arona-clicker/contracts/runtime/progress-port.ts` | 0927 | 拆分/迁入 | G5 | `src/arona-clicker/runtime/saved-progress-summary.ts` |
| `src/arona-clicker/contracts/runtime/results.ts` | 0927 | 保留 | 无 | `src/arona-clicker/contracts/runtime/results.ts` |
| `src/arona-clicker/contracts/runtime/runtime-content.ts` | 0927 | 保留 | 无 | `src/arona-clicker/contracts/runtime/runtime-content.ts` |
| `src/arona-clicker/contracts/runtime/runtime.ts` | 0927 | 修改 | G5, G6 | `src/arona-clicker/contracts/runtime/runtime.ts` |
| `src/arona-clicker/contracts/runtime/save-checkpoint.ts` | 0931 | 保留 | 无 | `src/arona-clicker/contracts/runtime/save-checkpoint.ts` |
| `src/arona-clicker/contracts/runtime/save-codec.ts` | 0931 | 保留 | 无 | `src/arona-clicker/contracts/runtime/save-codec.ts` |
| `src/arona-clicker/contracts/runtime/save-data.ts` | 0931 | 保留 | 无 | `src/arona-clicker/contracts/runtime/save-data.ts` |
| `src/arona-clicker/contracts/runtime/step-retry.ts` | 0932 | 保留 | 无 | `src/arona-clicker/contracts/runtime/step-retry.ts` |
| `src/arona-clicker/contracts/runtime/story-authoring.ts` | 0946 | 修改 | G5, G6 | `src/arona-clicker/contracts/runtime/story-authoring.ts` |
| `src/arona-clicker/contracts/runtime/story-node-playback.ts` | 0943 | 保留 | 无 | `src/arona-clicker/contracts/runtime/story-node-playback.ts` |
| `src/arona-clicker/contracts/runtime/story-presentation.ts` | 0946 | 保留 | 无 | `src/arona-clicker/contracts/runtime/story-presentation.ts` |
| `src/arona-clicker/contracts/runtime/ui-read-model.ts` | 0927 | 拆分/迁入 | G5 | `src/arona-clicker/runtime/runtime-ui-read-model.ts` |
| `src/arona-clicker/contracts/runtime/value-query.ts` | 0927 | 保留 | 无 | `src/arona-clicker/contracts/runtime/value-query.ts` |
| `src/arona-clicker/contracts/runtime/view.ts` | 0927 | 保留 | 无 | `src/arona-clicker/contracts/runtime/view.ts` |
| `src/arona-clicker/contracts/story/story-directory-view.ts` | 0946 | 拆分/迁入 | G6 | `src/arona-clicker/content/story/story-directory.ts` |
| `src/arona-clicker/contracts/story/story-hierarchy.ts` | 0946 | 拆分/迁入 | G6 | `src/arona-clicker/content/story/story-hierarchy.ts` |
| `src/arona-clicker/contracts/story/story-query.ts` | 0946 | 修改 | G6 | `src/arona-clicker/contracts/story/story-query.ts` |
| `src/arona-clicker/contracts/world/area-map-query.ts` | 0936 | 保留 | 无 | `src/arona-clicker/contracts/world/area-map-query.ts` |
| `src/arona-clicker/contracts/world/init-purchase.ts` | 0936 | 拆分/迁入 | G5 | `src/arona-clicker/services/world/init-service.ts` |
| `src/arona-clicker/contracts/world/spot-query.ts` | 0936 | 保留 | 无 | `src/arona-clicker/contracts/world/spot-query.ts` |
| `src/arona-clicker/contracts/world/world-catalog.ts` | 0936 | 保留 | 无 | `src/arona-clicker/contracts/world/world-catalog.ts` |
| `src/arona-clicker/index.ts` | 0939 | 修改 | G6 | `src/arona-clicker/index.ts` |
| `src/arona-clicker/read-model/achievement-view.ts` | 0938 | 修改 | G5 | `src/arona-clicker/read-model/achievement-view.ts` |
| `src/arona-clicker/read-model/game-view-builder.ts` | 0927 | 保留 | 无 | `src/arona-clicker/read-model/game-view-builder.ts` |
| `src/arona-clicker/read-model/story-directory-view.ts` | 0946 | 修改 | G6 | `src/arona-clicker/read-model/story-directory-view.ts` |
| `src/arona-clicker/runtime/checkpoint-json.ts` | 0931 | 保留 | 无 | `src/arona-clicker/runtime/checkpoint-json.ts` |
| `src/arona-clicker/runtime/checkpoint-resource-wallets.ts` | 0931 | 保留 | 无 | `src/arona-clicker/runtime/checkpoint-resource-wallets.ts` |
| `src/arona-clicker/runtime/command-commit.ts` | 0932 | 修改 | G5 | `src/arona-clicker/runtime/command-commit.ts` |
| `src/arona-clicker/runtime/command-delivery.ts` | 0932 | 拆分/迁入 | G5 | `src/arona-clicker/runtime/command-commit.ts` |
| `src/arona-clicker/runtime/committed-progress.ts` | 0931 | 拆分/迁入 | G5 | `src/arona-clicker/runtime/runtime.ts` |
| `src/arona-clicker/runtime/current-save-codec.ts` | 0931 | 保留 | 无 | `src/arona-clicker/runtime/current-save-codec.ts` |
| `src/arona-clicker/runtime/game-write-gate.ts` | 0932 | 保留 | 无 | `src/arona-clicker/runtime/game-write-gate.ts` |
| `src/arona-clicker/runtime/owned-affector-sources.ts` | 0932 | 保留 | 无 | `src/arona-clicker/runtime/owned-affector-sources.ts` |
| `src/arona-clicker/runtime/player-checkpoint-facts.ts` | 0931 | 保留 | 无 | `src/arona-clicker/runtime/player-checkpoint-facts.ts` |
| `src/arona-clicker/runtime/prepare-adoption-working.ts` | 0930 | 拆分/迁入 | G5 | `src/arona-clicker/runtime/runtime.ts` |
| `src/arona-clicker/runtime/prepare-current-restore.ts` | 0931 | 拆分/迁入 | G5 | `src/arona-clicker/runtime/runtime-game-instance.ts` |
| `src/arona-clicker/runtime/publish-prepared-adoption.ts` | 0930 | 拆分/迁入 | G5 | `src/arona-clicker/runtime/runtime.ts` |
| `src/arona-clicker/runtime/restore-plan.ts` | 0931 | 保留 | 无 | `src/arona-clicker/runtime/restore-plan.ts` |
| `src/arona-clicker/runtime/runtime-adoption.ts` | 0930 | 修改 | G8 | `src/arona-clicker/runtime/runtime-adoption.ts` |
| `src/arona-clicker/runtime/runtime-author-candidate.ts` | 0930 | 保留 | 无 | `src/arona-clicker/runtime/runtime-author-candidate.ts` |
| `src/arona-clicker/runtime/runtime-checkpoint-domains.ts` | 0931 | 保留 | 无 | `src/arona-clicker/runtime/runtime-checkpoint-domains.ts` |
| `src/arona-clicker/runtime/runtime-checkpoint-state.ts` | 0931 | 保留 | 无 | `src/arona-clicker/runtime/runtime-checkpoint-state.ts` |
| `src/arona-clicker/runtime/runtime-commands.ts` | 0927 | 修改 | G5, G6 | `src/arona-clicker/runtime/runtime-commands.ts` |
| `src/arona-clicker/runtime/runtime-development-commands.ts` | 0927 | 修改 | G8 | `src/arona-clicker/runtime/runtime-development-commands.ts` |
| `src/arona-clicker/runtime/runtime-effect-binding.ts` | 0928 | 拆分/迁入 | G5 | `src/arona-clicker/runtime/runtime-game-instance.ts` |
| `src/arona-clicker/runtime/runtime-game-instance.ts` | 0928 | 修改 | G1, G5, G6, G7 | `src/arona-clicker/runtime/runtime-game-instance.ts` |
| `src/arona-clicker/runtime/runtime-game-surface.ts` | 0927 | 修改 | G8 | `src/arona-clicker/runtime/runtime-game-surface.ts` |
| `src/arona-clicker/runtime/runtime-installation.ts` | 0928 | 保留 | 无 | `src/arona-clicker/runtime/runtime-installation.ts` |
| `src/arona-clicker/runtime/runtime-options.ts` | 0928 | 保留 | 无 | `src/arona-clicker/runtime/runtime-options.ts` |
| `src/arona-clicker/runtime/runtime-ownership.ts` | 0929 | 拆分/迁入 | G5 | `src/arona-clicker/runtime/runtime.ts` |
| `src/arona-clicker/runtime/runtime-reset.ts` | 0929 | 保留 | 无 | `src/arona-clicker/runtime/runtime-reset.ts` |
| `src/arona-clicker/runtime/runtime-save-codec.ts` | 0931 | 保留 | 无 | `src/arona-clicker/runtime/runtime-save-codec.ts` |
| `src/arona-clicker/runtime/runtime-save.ts` | 0931 | 保留 | 无 | `src/arona-clicker/runtime/runtime-save.ts` |
| `src/arona-clicker/runtime/runtime-ui-host.ts` | 0927 | 修改 | G5 | `src/arona-clicker/runtime/runtime-ui-host.ts` |
| `src/arona-clicker/runtime/runtime-ui-read-model.ts` | 0927 | 修改 | G5 | `src/arona-clicker/runtime/runtime-ui-read-model.ts` |
| `src/arona-clicker/runtime/runtime-variant-binding.ts` | 0928 | 拆分/迁入 | G5 | `src/arona-clicker/runtime/runtime-game-instance.ts` |
| `src/arona-clicker/runtime/runtime-wiring.ts` | 0928 | 修改 | G1, G5 | `src/arona-clicker/runtime/runtime-wiring.ts` |
| `src/arona-clicker/runtime/runtime-world-preparation.ts` | 0929 | 拆分/迁入 | G5, G8 | `src/arona-clicker/runtime/runtime.ts` |
| `src/arona-clicker/runtime/runtime-world-transition.ts` | 0929 | 拆分/迁入 | G5, G8 | `src/arona-clicker/runtime/runtime.ts` |
| `src/arona-clicker/runtime/runtime.ts` | 0929 | 修改 | G2, G5, G6, G8 | `src/arona-clicker/runtime/runtime.ts` |
| `src/arona-clicker/runtime/saved-progress-summary.ts` | 0931 | 修改 | G5 | `src/arona-clicker/runtime/saved-progress-summary.ts` |
| `src/arona-clicker/runtime/session-restore-bindings.ts` | 0931 | 保留 | 无 | `src/arona-clicker/runtime/session-restore-bindings.ts` |
| `src/arona-clicker/runtime/working-story-preview-preparation.ts` | 0946 | 拆分/迁入 | G6 | `src/arona-clicker/runtime/runtime.ts` |
| `src/arona-clicker/services/character/affection-system.ts` | 0938 | 保留 | 无 | `src/arona-clicker/services/character/affection-system.ts` |
| `src/arona-clicker/services/character/chara-profile-resolver.ts` | 0938 | 修改 | G5 | `src/arona-clicker/services/character/chara-profile-resolver.ts` |
| `src/arona-clicker/services/character/chara-profile-service.ts` | 0938 | 修改 | G5 | `src/arona-clicker/services/character/chara-profile-service.ts` |
| `src/arona-clicker/services/character/character-availability.ts` | 0938 | 修改 | G5 | `src/arona-clicker/services/character/character-availability.ts` |
| `src/arona-clicker/services/character/character-system.ts` | 0938 | 保留 | 无 | `src/arona-clicker/services/character/character-system.ts` |
| `src/arona-clicker/services/character/roster-system.ts` | 0938 | 修改 | G5 | `src/arona-clicker/services/character/roster-system.ts` |
| `src/arona-clicker/services/character/star-settlement-plan.ts` | 0938 | 拆分/迁入 | G5 | `src/arona-clicker/services/character/star-settlement.ts` |
| `src/arona-clicker/services/character/star-settlement.ts` | 0938 | 修改 | G5 | `src/arona-clicker/services/character/star-settlement.ts` |
| `fd244af8:src/arona-clicker/services/character/variant-training-scenario.ts` | 0938 | 保留 | 无 | `fd244af8:src/arona-clicker/services/character/variant-training-scenario.ts` |
| `fd244af8:src/arona-clicker/services/character/variant-training-service.ts` | 0938 | 保留 | 无 | `fd244af8:src/arona-clicker/services/character/variant-training-service.ts` |
| `src/arona-clicker/services/character/variant-translation-rules.ts` | 0938 | 保留 | 无 | `src/arona-clicker/services/character/variant-translation-rules.ts` |
| `src/arona-clicker/services/character/variant-translation-service.ts` | 0938 | 保留 | 无 | `src/arona-clicker/services/character/variant-translation-service.ts` |
| `src/arona-clicker/services/economy/commerce-decision-window.ts` | 0937 | 保留 | 无 | `src/arona-clicker/services/economy/commerce-decision-window.ts` |
| `src/arona-clicker/services/economy/gacha-random.ts` | 0937 | 保留 | 无 | `src/arona-clicker/services/economy/gacha-random.ts` |
| `src/arona-clicker/services/economy/gacha-service.ts` | 0937 | 修改 | G5 | `src/arona-clicker/services/economy/gacha-service.ts` |
| `src/arona-clicker/services/economy/gacha-unit-plan.ts` | 0937 | 拆分/迁入 | G5 | `src/arona-clicker/services/economy/gacha-service.ts` |
| `src/arona-clicker/services/economy/init-purchase-service.ts` | 0936 | 拆分/迁入 | G5 | `src/arona-clicker/services/world/init-service.ts` |
| `src/arona-clicker/services/economy/item-service.ts` | 0937 | 保留 | 无 | `src/arona-clicker/services/economy/item-service.ts` |
| `src/arona-clicker/services/economy/loot-system.ts` | 0937 | 保留 | 无 | `src/arona-clicker/services/economy/loot-system.ts` |
| `src/arona-clicker/services/economy/passive-pool-system.ts` | 0937 | 保留 | 无 | `src/arona-clicker/services/economy/passive-pool-system.ts` |
| `src/arona-clicker/services/economy/payment-accounts.ts` | 0937 | 保留 | 无 | `src/arona-clicker/services/economy/payment-accounts.ts` |
| `src/arona-clicker/services/economy/payment-authorization.ts` | 0937 | 保留 | 无 | `src/arona-clicker/services/economy/payment-authorization.ts` |
| `src/arona-clicker/services/economy/payment-reaction-ledger.ts` | 0937 | 保留 | 无 | `src/arona-clicker/services/economy/payment-reaction-ledger.ts` |
| `src/arona-clicker/services/economy/payment-service.ts` | 0937 | 保留 | 无 | `src/arona-clicker/services/economy/payment-service.ts` |
| `src/arona-clicker/services/economy/production-credit.ts` | 0937 | 保留 | 无 | `src/arona-clicker/services/economy/production-credit.ts` |
| `src/arona-clicker/services/economy/shop-quote.ts` | 0937 | 拆分/迁入 | G5 | `src/arona-clicker/services/economy/shop-service.ts` |
| `src/arona-clicker/services/economy/shop-service.ts` | 0937 | 修改 | G5 | `src/arona-clicker/services/economy/shop-service.ts` |
| `src/arona-clicker/services/index.ts` | 0939 | 保留 | 无 | `src/arona-clicker/services/index.ts` |
| `fd244af8:src/arona-clicker/services/map/gameplay-b-action-preview-contract.ts` | 0948 | 拆分/迁入 | G7 | `fd244af8:src/arona-clicker/services/map/gameplay-b-action-preview-resolver.ts` |
| `fd244af8:src/arona-clicker/services/map/gameplay-b-action-preview-resolver.ts` | 0949 | 修改 | G7 | `fd244af8:src/arona-clicker/services/map/gameplay-b-action-preview-resolver.ts` |
| `fd244af8:src/arona-clicker/services/map/gameplay-b-ag1-scheduler.ts` | 0949 | 保留 | 无 | `fd244af8:src/arona-clicker/services/map/gameplay-b-ag1-scheduler.ts` |
| `fd244af8:src/arona-clicker/services/map/gameplay-b-ag1-source-adapter.ts` | 0949 | 修改 | G7 | `fd244af8:src/arona-clicker/services/map/gameplay-b-ag1-source-adapter.ts` |
| `fd244af8:src/arona-clicker/services/map/gameplay-b-effect-rng.ts` | 0949 | 保留 | 无 | `fd244af8:src/arona-clicker/services/map/gameplay-b-effect-rng.ts` |
| `fd244af8:src/arona-clicker/services/map/gameplay-b-hand-resolver.ts` | 0949 | 保留 | 无 | `fd244af8:src/arona-clicker/services/map/gameplay-b-hand-resolver.ts` |
| `fd244af8:src/arona-clicker/services/map/gameplay-b-preview-card-targets.ts` | 0948 | 拆分/迁入 | G7 | `fd244af8:src/arona-clicker/services/map/gameplay-b-action-preview-resolver.ts` |
| `fd244af8:src/arona-clicker/services/map/gameplay-b-preview-enemy-actions.ts` | 0948 | 拆分/迁入 | G7, G8 | `fd244af8:src/arona-clicker/services/map/gameplay-b-action-preview-resolver.ts` |
| `fd244af8:src/arona-clicker/services/map/gameplay-b-preview-input.ts` | 0948 | 拆分/迁入 | G7 | `fd244af8:src/arona-clicker/services/map/gameplay-b-action-preview-resolver.ts` |
| `fd244af8:src/arona-clicker/services/map/gameplay-b-preview-party-actions.ts` | 0948 | 拆分/迁入 | G7, G8 | `fd244af8:src/arona-clicker/services/map/gameplay-b-action-preview-resolver.ts` |
| `fd244af8:src/arona-clicker/services/map/gameplay-b-target-selection.ts` | 0949 | 修改 | G8 | `fd244af8:src/arona-clicker/services/map/gameplay-b-target-selection.ts` |
| `fd244af8:src/arona-clicker/services/map/map-ag1-effect-ledger.ts` | 0948 | 拆分/迁入 | G7 | `src/arona-clicker/services/map/map-run-service.ts` |
| `fd244af8:src/arona-clicker/services/map/map-ag1-encounter-plan.ts` | 0948 | 拆分/迁入 | G7 | `src/arona-clicker/services/map/map-run-service.ts` |
| `fd244af8:src/arona-clicker/services/map/map-ag1-round-preparation.ts` | 0948 | 拆分/迁入 | G7 | `src/arona-clicker/services/map/map-run-service.ts` |
| `fd244af8:src/arona-clicker/services/map/map-ag1-source-outcome.ts` | 0948 | 拆分/迁入 | G7 | `src/arona-clicker/services/map/map-run-service.ts` |
| `fd244af8:src/arona-clicker/services/map/map-ag1-source-schedule.ts` | 0948 | 拆分/迁入 | G7 | `src/arona-clicker/services/map/map-run-service.ts` |
| `fd244af8:src/arona-clicker/services/map/map-card-catalog.ts` | 0947 | 修改 | G7 | `fd244af8:src/arona-clicker/services/map/map-card-catalog.ts` |
| `fd244af8:src/arona-clicker/services/map/map-card-effects.ts` | 0949 | 保留 | 无 | `fd244af8:src/arona-clicker/services/map/map-card-effects.ts` |
| `fd244af8:src/arona-clicker/services/map/map-edge-conditions.ts` | 0952 | 保留 | 无 | `fd244af8:src/arona-clicker/services/map/map-edge-conditions.ts` |
| `fd244af8:src/arona-clicker/services/map/map-effect-hit-instruction.ts` | 0949 | 拆分/迁入 | G7 | `fd244af8:src/arona-clicker/services/map/map-effect-planner.ts` |
| `fd244af8:src/arona-clicker/services/map/map-effect-input.ts` | 0958 | 拆分/迁入 | G8 | `fd244af8:src/arona-clicker/services/map/map-effect-planner.ts` |
| `fd244af8:src/arona-clicker/services/map/map-effect-planner-shared.ts` | 0949 | 拆分/迁入 | G7 | `fd244af8:src/arona-clicker/services/map/map-effect-planner.ts` |
| `fd244af8:src/arona-clicker/services/map/map-effect-planner.ts` | 0949 | 修改 | G7, G8 | `fd244af8:src/arona-clicker/services/map/map-effect-planner.ts` |
| `fd244af8:src/arona-clicker/services/map/map-effect-receipt-common.ts` | 0951 | 拆分/迁入 | G7 | `fd244af8:src/arona-clicker/services/map/map-effect-receipt-validator.ts` |
| `fd244af8:src/arona-clicker/services/map/map-effect-receipt-e2.ts` | 0951 | 拆分/迁入 | G7 | `fd244af8:src/arona-clicker/services/map/map-effect-receipt-validator.ts` |
| `fd244af8:src/arona-clicker/services/map/map-effect-receipt-hp.ts` | 0951 | 拆分/迁入 | G7 | `fd244af8:src/arona-clicker/services/map/map-effect-receipt-validator.ts` |
| `fd244af8:src/arona-clicker/services/map/map-effect-receipt-resource.ts` | 0951 | 拆分/迁入 | G7 | `fd244af8:src/arona-clicker/services/map/map-effect-receipt-validator.ts` |
| `fd244af8:src/arona-clicker/services/map/map-effect-receipt-sources.ts` | 0951 | 拆分/迁入 | G7 | `fd244af8:src/arona-clicker/services/map/map-effect-receipt-validator.ts` |
| `fd244af8:src/arona-clicker/services/map/map-effect-receipt-state.ts` | 0951 | 拆分/迁入 | G7 | `fd244af8:src/arona-clicker/services/map/map-effect-receipt-validator.ts` |
| `fd244af8:src/arona-clicker/services/map/map-effect-receipt-validator.ts` | 0951 | 修改 | G7 | `fd244af8:src/arona-clicker/services/map/map-effect-receipt-validator.ts` |
| `fd244af8:src/arona-clicker/services/map/map-effect-status-instructions.ts` | 0949 | 拆分/迁入 | G7 | `fd244af8:src/arona-clicker/services/map/map-effect-planner.ts` |
| `fd244af8:src/arona-clicker/services/map/map-effect-summary.ts` | 0952 | 保留 | 无 | `fd244af8:src/arona-clicker/services/map/map-effect-summary.ts` |
| `fd244af8:src/arona-clicker/services/map/map-effect-target-set.ts` | 0949 | 拆分/迁入 | G7 | `fd244af8:src/arona-clicker/services/map/map-effect-planner.ts` |
| `fd244af8:src/arona-clicker/services/map/map-effect-trigger-planning.ts` | 0949 | 拆分/迁入 | G7 | `fd244af8:src/arona-clicker/services/map/map-effect-planner.ts` |
| `fd244af8:src/arona-clicker/services/map/map-encounter-commit-assembly.ts` | 0949 | 拆分/迁入 | G7 | `src/arona-clicker/services/map/map-run-service.ts` |
| `fd244af8:src/arona-clicker/services/map/map-encounter-confirmation.ts` | 0949 | 保留 | 无 | `fd244af8:src/arona-clicker/services/map/map-encounter-confirmation.ts` |
| `fd244af8:src/arona-clicker/services/map/map-encounter-draft-restore.ts` | 0950 | 拆分/迁入 | G7 | `src/arona-clicker/services/map/map-run-service.ts` |
| `fd244af8:src/arona-clicker/services/map/map-encounter-history-restore.ts` | 0950 | 拆分/迁入 | G7 | `src/arona-clicker/services/map/map-run-service.ts` |
| `fd244af8:src/arona-clicker/services/map/map-encounter-locals.ts` | 0949 | 保留 | 无 | `fd244af8:src/arona-clicker/services/map/map-encounter-locals.ts` |
| `fd244af8:src/arona-clicker/services/map/map-encounter-plan.ts` | 0948 | 拆分/迁入 | G7 | `src/arona-clicker/services/map/map-run-service.ts` |
| `fd244af8:src/arona-clicker/services/map/map-encounter-receipt-header.ts` | 0950 | 拆分/迁入 | G7 | `src/arona-clicker/services/map/map-run-service.ts` |
| `fd244af8:src/arona-clicker/services/map/map-encounter-receipt-settlements.ts` | 0950 | 拆分/迁入 | G7 | `src/arona-clicker/services/map/map-run-service.ts` |
| `fd244af8:src/arona-clicker/services/map/map-encounter-restore.ts` | 0950 | 拆分/迁入 | G7 | `src/arona-clicker/services/map/map-run-service.ts` |
| `fd244af8:src/arona-clicker/services/map/map-encounter-settlement.ts` | 0949 | 拆分/迁入 | G7 | `src/arona-clicker/services/map/map-run-service.ts` |
| `fd244af8:src/arona-clicker/services/map/map-encounter-statuses.ts` | 0949 | 保留 | 无 | `fd244af8:src/arona-clicker/services/map/map-encounter-statuses.ts` |
| `fd244af8:src/arona-clicker/services/map/map-grouped-encounter-actions.ts` | 0949 | 拆分/迁入 | G7 | `src/arona-clicker/services/map/map-run-service.ts` |
| `fd244af8:src/arona-clicker/services/map/map-grouped-encounter-ledger.ts` | 0949 | 拆分/迁入 | G7 | `src/arona-clicker/services/map/map-run-service.ts` |
| `fd244af8:src/arona-clicker/services/map/map-grouped-encounter-plan.ts` | 0948 | 拆分/迁入 | G7 | `src/arona-clicker/services/map/map-run-service.ts` |
| `fd244af8:src/arona-clicker/services/map/map-grouped-encounter-program.ts` | 0949 | 拆分/迁入 | G7 | `src/arona-clicker/services/map/map-run-service.ts` |
| `fd244af8:src/arona-clicker/services/map/map-grouped-encounter-trace.ts` | 0949 | 拆分/迁入 | G7 | `src/arona-clicker/services/map/map-run-service.ts` |
| `fd244af8:src/arona-clicker/services/map/map-relation-projector.ts` | 0949 | 保留 | 无 | `fd244af8:src/arona-clicker/services/map/map-relation-projector.ts` |
| `fd244af8:src/arona-clicker/services/map/map-restore-equality.ts` | 0950 | 拆分/迁入 | G7 | `src/arona-clicker/services/map/map-run-service.ts` |
| `fd244af8:src/arona-clicker/services/map/map-run-facts.ts` | 0947 | 拆分/迁入 | G7 | `src/arona-clicker/services/map/map-run-service.ts` |
| `fd244af8:src/arona-clicker/services/map/map-run-model.ts` | 0947 | 拆分/迁入 | G7 | `src/arona-clicker/services/map/map-run-service.ts` |
| `fd244af8:src/arona-clicker/services/map/map-run-node.ts` | 0947 | 拆分/迁入 | G7 | `src/arona-clicker/services/map/map-run-service.ts` |
| `fd244af8:src/arona-clicker/services/map/map-run-progression.ts` | 0952 | 拆分/迁入 | G7 | `src/arona-clicker/services/map/map-run-service.ts` |
| `fd244af8:src/arona-clicker/services/map/map-run-resources.ts` | 0947 | 拆分/迁入 | G7 | `src/arona-clicker/services/map/map-run-service.ts` |
| `fd244af8:src/arona-clicker/services/map/map-run-restore.ts` | 0950 | 拆分/迁入 | G7 | `src/arona-clicker/services/map/map-run-service.ts` |
| `src/arona-clicker/services/map/map-run-service.ts` | 0948 | 修改 | G7 | `src/arona-clicker/services/map/map-run-service.ts` |
| `fd244af8:src/arona-clicker/services/map/map-run-shop.ts` | 0952 | 拆分/迁入 | G7 | `src/arona-clicker/services/map/map-run-service.ts` |
| `fd244af8:src/arona-clicker/services/map/map-run-snapshot.ts` | 0947 | 拆分/迁入 | G7 | `src/arona-clicker/services/map/map-run-service.ts` |
| `fd244af8:src/arona-clicker/services/map/projection/activity-view.ts` | 0952 | 保留 | 无 | `fd244af8:src/arona-clicker/services/map/projection/activity-view.ts` |
| `fd244af8:src/arona-clicker/services/map/projection/encounter-view.ts` | 0952 | 修改 | G7 | `fd244af8:src/arona-clicker/services/map/projection/encounter-view.ts` |
| `fd244af8:src/arona-clicker/services/map/projection/map-entry.ts` | 0952 | 拆分/迁入 | G7 | `src/arona-clicker/runtime/runtime-game-instance.ts` |
| `fd244af8:src/arona-clicker/services/map/projection/receipt-view.ts` | 0952 | 保留 | 无 | `fd244af8:src/arona-clicker/services/map/projection/receipt-view.ts` |
| `fd244af8:src/arona-clicker/services/map/projection/result-view.ts` | 0952 | 修改 | G7 | `fd244af8:src/arona-clicker/services/map/projection/result-view.ts` |
| `fd244af8:src/arona-clicker/services/map/projection/source-view.ts` | 0952 | 修改 | G7 | `fd244af8:src/arona-clicker/services/map/projection/source-view.ts` |
| `fd244af8:src/arona-clicker/services/map/projection/view-helpers.ts` | 0952 | 修改 | G7 | `fd244af8:src/arona-clicker/services/map/projection/view-helpers.ts` |
| `fd244af8:src/arona-clicker/services/map/projection/workspace-query.ts` | 0952 | 修改 | G7 | `fd244af8:src/arona-clicker/services/map/projection/workspace-query.ts` |
| `src/arona-clicker/services/map/registry-map-content-resolver.ts` | 0947 | 保留 | 无 | `src/arona-clicker/services/map/registry-map-content-resolver.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-action-content-validation.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/operation-action-content-validation.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-card-candidate-resolver.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/operation-card-candidate-resolver.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-combination-resolver.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/operation-combination-resolver.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-definition-validation.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/operation-definition-validation.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-entry-service.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/operation-entry-service.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-intervention-preview.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/operation-intervention-preview.ts` |
| `src/arona-clicker/services/operation/operation-observation.ts` | 0955 | 保留 | 无 | `src/arona-clicker/services/operation/operation-observation.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-participant-admission.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/operation-participant-admission.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-plan-preparation.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/operation-plan-preparation.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-player-scene-deck.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/operation-player-scene-deck.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-progress-evaluator.ts` | 0954 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/operation-progress-evaluator.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-resolution-planner.ts` | 0954 | 修改 | G7 | `fd244af8:src/arona-clicker/services/operation/operation-resolution-planner.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-resolution-write.ts` | 0954 | 拆分/迁入 | G7 | `fd244af8:src/arona-clicker/services/operation/operation-runtime-service.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-reward-claim.ts` | 0954 | 拆分/迁入 | G7 | `fd244af8:src/arona-clicker/services/operation/operation-runtime-service.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-route-evaluator.ts` | 0954 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/operation-route-evaluator.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-run-admission.ts` | 0953 | 拆分/迁入 | G7 | `fd244af8:src/arona-clicker/services/operation/operation-runtime-service.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-run-checkpoint-validation.ts` | 0955 | 拆分/迁入 | G7 | `fd244af8:src/arona-clicker/services/operation/operation-runtime-service.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-run-construction.ts` | 0953 | 拆分/迁入 | G7 | `fd244af8:src/arona-clicker/services/operation/operation-runtime-service.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-run-intervention.ts` | 0953 | 拆分/迁入 | G7 | `fd244af8:src/arona-clicker/services/operation/operation-runtime-service.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-run-model.ts` | 0953 | 拆分/迁入 | G7 | `fd244af8:src/arona-clicker/services/operation/operation-runtime-service.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-run-progress.ts` | 0954 | 拆分/迁入 | G7 | `fd244af8:src/arona-clicker/services/operation/operation-runtime-service.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-run-restore.ts` | 0955 | 拆分/迁入 | G7 | `fd244af8:src/arona-clicker/services/operation/operation-runtime-service.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-run-scene.ts` | 0953 | 拆分/迁入 | G7 | `fd244af8:src/arona-clicker/services/operation/operation-runtime-service.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-run-tactical.ts` | 0953 | 拆分/迁入 | G7 | `fd244af8:src/arona-clicker/services/operation/operation-runtime-service.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-run-transitions.ts` | 0954 | 拆分/迁入 | G7 | `fd244af8:src/arona-clicker/services/operation/operation-runtime-service.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-runtime-service.ts` | 0954 | 修改 | G7 | `fd244af8:src/arona-clicker/services/operation/operation-runtime-service.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-scene-planning.ts` | 0954 | 拆分/迁入 | G7 | `fd244af8:src/arona-clicker/services/operation/operation-runtime-service.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-step-command.ts` | 0954 | 拆分/迁入 | G7 | `fd244af8:src/arona-clicker/services/operation/operation-runtime-service.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-tactical-definition-validation.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/operation-tactical-definition-validation.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-tactical-rng.ts` | 0954 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/operation-tactical-rng.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-target-selection.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/operation-target-selection.ts` |
| `fd244af8:src/arona-clicker/services/operation/operation-view-projector.ts` | 0955 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/operation-view-projector.ts` |
| `fd244af8:src/arona-clicker/services/operation/registry-operation-content-resolver.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/registry-operation-content-resolver.ts` |
| `fd244af8:src/arona-clicker/services/operation/student-operation-profile-resolver.ts` | 0953 | 保留 | 无 | `fd244af8:src/arona-clicker/services/operation/student-operation-profile-resolver.ts` |
| `src/arona-clicker/services/presentation/entity-presentation-service.ts` | 0939 | 修改 | G5 | `src/arona-clicker/services/presentation/entity-presentation-service.ts` |
| `src/arona-clicker/services/presentation/legacy-theme-rules.ts` | 0939 | 拆分/迁入 | G5 | `src/arona-clicker/services/progression/color-system.ts` |
| `src/arona-clicker/services/presentation/next-theme-content.ts` | 0939 | 修改 | G5 | `src/arona-clicker/services/presentation/next-theme-content.ts` |
| `src/arona-clicker/services/presentation/next-theme-input.ts` | 0939 | 修改 | G5 | `src/arona-clicker/services/presentation/next-theme-input.ts` |
| `src/arona-clicker/services/presentation/stored-theme-materialization.ts` | 0939 | 拆分/迁入 | G5 | `src/arona-clicker/services/progression/color-system.ts` |
| `src/arona-clicker/services/presentation/theme-content-editor-service.ts` | 0939 | 修改 | G5 | `src/arona-clicker/services/presentation/theme-content-editor-service.ts` |
| `src/arona-clicker/services/presentation/user-theme-layer-service.ts` | 0939 | 保留 | 无 | `src/arona-clicker/services/presentation/user-theme-layer-service.ts` |
| `src/arona-clicker/services/presentation/user-theme-service.ts` | 0939 | 保留 | 无 | `src/arona-clicker/services/presentation/user-theme-service.ts` |
| `src/arona-clicker/services/progression/color-equipment-system.ts` | 0938 | 修改 | G5 | `src/arona-clicker/services/progression/color-equipment-system.ts` |
| `src/arona-clicker/services/progression/color-system.ts` | 0938 | 修改 | G2, G5 | `src/arona-clicker/services/progression/color-system.ts` |
| `src/arona-clicker/services/progression/color-unlock-reactor.ts` | 0938 | 保留 | 无 | `src/arona-clicker/services/progression/color-unlock-reactor.ts` |
| `src/arona-clicker/services/progression/cultivate-system.ts` | 0938 | 保留 | 无 | `src/arona-clicker/services/progression/cultivate-system.ts` |
| `src/arona-clicker/services/progression/enhancement-service.ts` | 0938 | 保留 | 无 | `src/arona-clicker/services/progression/enhancement-service.ts` |
| `src/arona-clicker/services/progression/gear-rules.ts` | 0938 | 拆分/迁入 | G5 | `src/arona-clicker/state/state-mutation-service.ts` |
| `src/arona-clicker/services/progression/gear-system.ts` | 0938 | 修改 | G5 | `src/arona-clicker/services/progression/gear-system.ts` |
| `src/arona-clicker/services/runtime/datapack-workspace-view.ts` | 0930 | 保留 | 无 | `src/arona-clicker/services/runtime/datapack-workspace-view.ts` |
| `src/arona-clicker/services/runtime/debug-labels.ts` | 0927 | 保留 | 无 | `src/arona-clicker/services/runtime/debug-labels.ts` |
| `src/arona-clicker/services/runtime/pack-configuration-session.ts` | 0930 | 保留 | 无 | `src/arona-clicker/services/runtime/pack-configuration-session.ts` |
| `src/arona-clicker/services/runtime/runtime-content-coordinator.ts` | 0930 | 保留 | 无 | `src/arona-clicker/services/runtime/runtime-content-coordinator.ts` |
| `src/arona-clicker/services/runtime/runtime-effect-reactor.ts` | 0932 | 保留 | 无 | `src/arona-clicker/services/runtime/runtime-effect-reactor.ts` |
| `src/arona-clicker/services/runtime/step-retry.ts` | 0932 | 保留 | 无 | `src/arona-clicker/services/runtime/step-retry.ts` |
| `src/arona-clicker/services/story/chat-flow-service.ts` | 0943 | 保留 | 无 | `src/arona-clicker/services/story/chat-flow-service.ts` |
| `src/arona-clicker/services/story/completion-effect-plan.ts` | 0944 | 修改 | G6 | `src/arona-clicker/services/story/completion-effect-plan.ts` |
| `src/arona-clicker/services/story/isolated-story-preview.ts` | 0946 | 拆分/迁入 | G6 | `src/arona-clicker/runtime/runtime-game-instance.ts` |
| `src/arona-clicker/services/story/story-availability-delivery-mount.ts` | 0940 | 修改 | G6 | `src/arona-clicker/services/story/story-availability-delivery-mount.ts` |
| `src/arona-clicker/services/story/story-completion.ts` | 0944 | 拆分/迁入 | G6 | `src/arona-clicker/services/story/story-service.ts` |
| `src/arona-clicker/services/story/story-cursor-recovery.ts` | 0945 | 拆分/迁入 | G6 | `src/arona-clicker/services/story/story-entry-selection.ts`；`src/arona-clicker/services/story/story-service.ts` |
| `src/arona-clicker/services/story/story-effect-binding.ts` | 0941 | 保留 | 无 | `src/arona-clicker/services/story/story-effect-binding.ts` |
| `src/arona-clicker/services/story/story-effect-handoff.ts` | 0941 | 拆分/迁入 | G6 | `src/arona-clicker/services/story/story-service.ts` |
| `src/arona-clicker/services/story/story-effect-queue.ts` | 0941 | 拆分/迁入 | G6 | `src/arona-clicker/services/story/story-service.ts` |
| `src/arona-clicker/services/story/story-effect-request.ts` | 0941 | 拆分/迁入 | G6 | `src/arona-clicker/services/story/story-service.ts` |
| `src/arona-clicker/services/story/story-entry-eligibility.ts` | 0940 | 拆分/迁入 | G6 | `src/arona-clicker/services/story/story-entry-selection.ts`；`src/arona-clicker/services/story/story-service.ts` |
| `src/arona-clicker/services/story/story-entry-facts.ts` | 0940 | 拆分/迁入 | G6 | `src/arona-clicker/services/story/story-entry-selection.ts`；`src/arona-clicker/services/story/story-service.ts` |
| `src/arona-clicker/services/story/story-entry-reaction-mount.ts` | 0940 | 修改 | G6 | `src/arona-clicker/services/story/story-entry-reaction-mount.ts` |
| `src/arona-clicker/services/story/story-entry-selection.ts` | 0940 | 修改 | G6 | `src/arona-clicker/services/story/story-entry-selection.ts` |
| `src/arona-clicker/services/story/story-follow-up-mount.ts` | 0941 | 修改 | G6 | `src/arona-clicker/services/story/story-follow-up-mount.ts` |
| `src/arona-clicker/services/story/story-input-receipts.ts` | 0943 | 拆分/迁入 | G6 | `src/arona-clicker/services/story/story-service.ts` |
| `src/arona-clicker/services/story/story-node-action-host.ts` | 0943 | 修改 | G6 | `src/arona-clicker/services/story/story-node-action-host.ts` |
| `src/arona-clicker/services/story/story-node-input.ts` | 0943 | 拆分/迁入 | G6 | `src/arona-clicker/services/story/story-service.ts` |
| `src/arona-clicker/services/story/story-node-player.ts` | 0943 | 保留 | 无 | `src/arona-clicker/services/story/story-node-player.ts` |
| `src/arona-clicker/services/story/story-node-presentation-host.ts` | 0943 | 保留 | 无 | `src/arona-clicker/services/story/story-node-presentation-host.ts` |
| `src/arona-clicker/services/story/story-node-session.ts` | 0942 | 保留 | 无 | `src/arona-clicker/services/story/story-node-session.ts` |
| `src/arona-clicker/services/story/story-playback-coordinator.ts` | 0942 | 保留 | 无 | `src/arona-clicker/services/story/story-playback-coordinator.ts` |
| `src/arona-clicker/services/story/story-playback-snapshot.ts` | 0945 | 修改 | G6 | `src/arona-clicker/services/story/story-playback-snapshot.ts` |
| `src/arona-clicker/services/story/story-presentation-effect-policy.ts` | 0943 | 拆分/迁入 | G6 | `src/arona-clicker/services/story/story-node-action-host.ts` |
| `src/arona-clicker/services/story/story-press-random.ts` | 0943 | 保留 | 无 | `src/arona-clicker/services/story/story-press-random.ts` |
| `src/arona-clicker/services/story/story-preview-conditions.ts` | 0940 | 修改 | G6 | `src/arona-clicker/services/story/story-preview-conditions.ts` |
| `src/arona-clicker/services/story/story-rewards.ts` | 0944 | 修改 | G6 | `src/arona-clicker/services/story/story-rewards.ts` |
| `src/arona-clicker/services/story/story-service.ts` | 0942 | 修改 | G6, G8 | `src/arona-clicker/services/story/story-service.ts` |
| `src/arona-clicker/services/story/story-session-lifecycle.ts` | 0942 | 拆分/迁入 | G6 | `src/arona-clicker/services/story/story-service.ts` |
| `src/arona-clicker/services/world/area-map-commands.ts` | 0936 | 保留 | 无 | `src/arona-clicker/services/world/area-map-commands.ts` |
| `src/arona-clicker/services/world/area-map-query.ts` | 0936 | 保留 | 无 | `src/arona-clicker/services/world/area-map-query.ts` |
| `src/arona-clicker/services/world/area-travel-routes.ts` | 0936 | 修改 | G5 | `src/arona-clicker/services/world/area-travel-routes.ts` |
| `src/arona-clicker/services/world/area-travel-service.ts` | 0936 | 拆分/迁入 | G5 | `src/arona-clicker/services/world/init-service.ts` |
| `src/arona-clicker/services/world/entry-effects.ts` | 0936 | 拆分/迁入 | G5 | `src/arona-clicker/services/world/init-service.ts` |
| `src/arona-clicker/services/world/information-reveal-adapter.ts` | 0936 | 保留 | 无 | `src/arona-clicker/services/world/information-reveal-adapter.ts` |
| `src/arona-clicker/services/world/information-reveal-domain.ts` | 0936 | 保留 | 无 | `src/arona-clicker/services/world/information-reveal-domain.ts` |
| `src/arona-clicker/services/world/init-mount.ts` | 0936 | 保留 | 无 | `src/arona-clicker/services/world/init-mount.ts` |
| `src/arona-clicker/services/world/init-service.ts` | 0936 | 修改 | G5 | `src/arona-clicker/services/world/init-service.ts` |
| `src/arona-clicker/services/world/milestone-adapter.ts` | 0936 | 保留 | 无 | `src/arona-clicker/services/world/milestone-adapter.ts` |
| `src/arona-clicker/services/world/milestone-domain.ts` | 0936 | 保留 | 无 | `src/arona-clicker/services/world/milestone-domain.ts` |
| `src/arona-clicker/services/world/offline-production.ts` | 0937 | 保留 | 无 | `src/arona-clicker/services/world/offline-production.ts` |
| `src/arona-clicker/services/world/offline-window.ts` | 0937 | 保留 | 无 | `src/arona-clicker/services/world/offline-window.ts` |
| `src/arona-clicker/services/world/runtime-world-content-coordinator.ts` | 0936 | 保留 | 无 | `src/arona-clicker/services/world/runtime-world-content-coordinator.ts` |
| `src/arona-clicker/services/world/spot-click-plan.ts` | 0937 | 拆分/迁入 | G5 | `src/arona-clicker/services/world/spot-service.ts` |
| `src/arona-clicker/services/world/spot-content-service.ts` | 0936 | 保留 | 无 | `src/arona-clicker/services/world/spot-content-service.ts` |
| `src/arona-clicker/services/world/spot-functionality.ts` | 0936 | 保留 | 无 | `src/arona-clicker/services/world/spot-functionality.ts` |
| `src/arona-clicker/services/world/spot-growth-preview.ts` | 0937 | 修改 | G1 | `src/arona-clicker/services/world/spot-growth-preview.ts` |
| `src/arona-clicker/services/world/spot-service.ts` | 0937 | 修改 | G5 | `src/arona-clicker/services/world/spot-service.ts` |
| `src/arona-clicker/services/world/spot-yield-expression.ts` | 0937 | 保留 | 无 | `src/arona-clicker/services/world/spot-yield-expression.ts` |
| `src/arona-clicker/services/world/watch-registrations.ts` | 0936 | 保留 | 无 | `src/arona-clicker/services/world/watch-registrations.ts` |
| `src/arona-clicker/state/character-history.ts` | 0932 | 保留 | 无 | `src/arona-clicker/state/character-history.ts` |
| `src/arona-clicker/state/command-state-draft.ts` | 0932 | 修改 | G5 | `src/arona-clicker/state/command-state-draft.ts` |
| `src/arona-clicker/state/effect-ops.ts` | 0932 | 保留 | 无 | `src/arona-clicker/state/effect-ops.ts` |
| `src/arona-clicker/state/init-savepoint.ts` | 0932 | 保留 | 无 | `src/arona-clicker/state/init-savepoint.ts` |
| `src/arona-clicker/state/per-init-fields.ts` | 0932 | 保留 | 无 | `src/arona-clicker/state/per-init-fields.ts` |
| `src/arona-clicker/state/progress-owner.ts` | 0932 | 保留 | 无 | `src/arona-clicker/state/progress-owner.ts` |
| `src/arona-clicker/state/resource-balances.ts` | 0932 | 保留 | 无 | `src/arona-clicker/state/resource-balances.ts` |
| `src/arona-clicker/state/snapshot.ts` | 0932 | 保留 | 无 | `src/arona-clicker/state/snapshot.ts` |
| `src/arona-clicker/state/state-factory.ts` | 0932 | 保留 | 无 | `src/arona-clicker/state/state-factory.ts` |
| `src/arona-clicker/state/state-mutation-service.ts` | 0932 | 修改 | G5 | `src/arona-clicker/state/state-mutation-service.ts` |
| `src/arona-clicker/state/tag-residue.ts` | 0932 | 保留 | 无 | `src/arona-clicker/state/tag-residue.ts` |
| `src/arona-clicker/types/chara-profile.ts` | 0938 | 保留 | 无 | `src/arona-clicker/types/chara-profile.ts` |
| `src/arona-clicker/types/character.ts` | 0938 | 保留 | 无 | `src/arona-clicker/types/character.ts` |
| `src/arona-clicker/types/ids.ts` | 0927 | 保留 | 无 | `src/arona-clicker/types/ids.ts` |
| `src/arona-clicker/types/state.ts` | 0927 | 保留 | 无 | `src/arona-clicker/types/state.ts` |
| `src/arona-clicker/types/story-state.ts` | 0945 | 保留 | 无 | `src/arona-clicker/types/story-state.ts` |
| `src/arona-clicker/types/user-theme.ts` | 0927 | 保留 | 无 | `src/arona-clicker/types/user-theme.ts` |
| `src/data-services/archive/archive-writer.ts` | 0933 | 保留 | 无 | `src/data-services/archive/archive-writer.ts` |
| `src/data-services/assets/image-store.ts` | 0933 | 保留 | 无 | `src/data-services/assets/image-store.ts` |
| `src/data-services/assets/pic-resolver.ts` | 0933 | 保留 | 无 | `src/data-services/assets/pic-resolver.ts` |
| `src/data-services/assets/pic-service.ts` | 0933 | 保留 | 无 | `src/data-services/assets/pic-service.ts` |
| `src/data-services/authoring/author-content-session.ts` | 0935 | 修改 | G5 | `src/data-services/authoring/author-content-session.ts` |
| `src/data-services/authoring/author-content-sources.ts` | 0935 | 修改 | G5 | `src/data-services/authoring/author-content-sources.ts` |
| `src/data-services/authoring/author-declaration-restore.ts` | 0935 | 修改 | G5 | `src/data-services/authoring/author-declaration-restore.ts` |
| `src/data-services/authoring/authoring-project-index.ts` | 0935 | 修改 | G5 | `src/data-services/authoring/authoring-project-index.ts` |
| `src/data-services/authoring/authoring-project-source.ts` | 0935 | 拆分/迁入 | G5 | `src/data-services/authoring/authoring-project-index.ts` |
| `src/data-services/authoring/content-change-plan.ts` | 0935 | 修改 | G5 | `src/data-services/authoring/content-change-plan.ts` |
| `src/data-services/authoring/content-id.ts` | 0935 | 修改 | G5 | `src/data-services/authoring/content-id.ts` |
| `src/data-services/authoring/content-link.ts` | 0935 | 修改 | G5 | `src/data-services/authoring/content-link.ts` |
| `src/data-services/authoring/content-policies.ts` | 0935 | 保留 | 无 | `src/data-services/authoring/content-policies.ts` |
| `src/data-services/authoring/content-policy-dsl.ts` | 0935 | 修改 | G1 | `src/data-services/authoring/content-policy-dsl.ts` |
| `src/data-services/authoring/content-policy-types.ts` | 0935 | 保留 | 无 | `src/data-services/authoring/content-policy-types.ts` |
| `src/data-services/authoring/content-policy.ts` | 0935 | 保留 | 无 | `src/data-services/authoring/content-policy.ts` |
| `src/data-services/authoring/content-query.ts` | 0935 | 修改 | G5 | `src/data-services/authoring/content-query.ts` |
| `src/data-services/authoring/definition-catalog.ts` | 0935 | 修改 | G5 | `src/data-services/authoring/definition-catalog.ts` |
| `src/data-services/authoring/json-source.ts` | 0935 | 保留 | 无 | `src/data-services/authoring/json-source.ts` |
| `src/data-services/authoring/policies/world.ts` | 0935 | 保留 | 无 | `src/data-services/authoring/policies/world.ts` |
| `src/data-services/authoring/project-content-query.ts` | 0935 | 修改 | G5 | `src/data-services/authoring/project-content-query.ts` |
| `src/data-services/authoring/reference-index.ts` | 0935 | 修改 | G5 | `src/data-services/authoring/reference-index.ts` |
| `src/data-services/authoring/schema/protocol.ts` | 0935 | 保留 | 无 | `src/data-services/authoring/schema/protocol.ts` |
| `src/data-services/authoring/schema/read.ts` | 0935 | 保留 | 无 | `src/data-services/authoring/schema/read.ts` |
| `src/data-services/authoring/story-authoring.ts` | 0935 | 修改 | G1 | `src/data-services/authoring/story-authoring.ts` |
| `src/data-services/authoring/story-content-display.ts` | 0935 | 保留 | 无 | `src/data-services/authoring/story-content-display.ts` |
| `src/data-services/authoring/story-definition-projection.ts` | 0935 | 修改 | G8 | `src/data-services/authoring/story-definition-projection.ts` |
| `src/data-services/authoring/story-directory-references.ts` | 0935 | 保留 | 无 | `src/data-services/authoring/story-directory-references.ts` |
| `src/data-services/authoring/story-identity.ts` | 0935 | 保留 | 无 | `src/data-services/authoring/story-identity.ts` |
| `src/data-services/authoring/story-projection-action.ts` | 0958 | 拆分/迁入 | G8 | `src/data-services/authoring/story-definition-projection.ts` |
| `src/data-services/authoring/story-projection-contract.ts` | 0958 | 拆分/迁入 | G8 | `src/data-services/authoring/story-definition-projection.ts` |
| `src/data-services/authoring/story-projection-expression.ts` | 0958 | 拆分/迁入 | G8 | `src/data-services/authoring/story-definition-projection.ts` |
| `src/data-services/authoring/story-projection-reader.ts` | 0958 | 拆分/迁入 | G8 | `src/data-services/authoring/story-definition-projection.ts` |
| `src/data-services/authoring/story-projection-state-action.ts` | 0958 | 拆分/迁入 | G8 | `src/data-services/authoring/story-definition-projection.ts` |
| `src/data-services/authoring/story-projection-visual.ts` | 0958 | 拆分/迁入 | G8 | `src/data-services/authoring/story-definition-projection.ts` |
| `src/data-services/authoring/working-content-query.ts` | 0935 | 修改 | G5 | `src/data-services/authoring/working-content-query.ts` |
| `src/data-services/contracts/affection-config.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/affection-config.ts` |
| `src/data-services/contracts/area-map.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/area-map.ts` |
| `src/data-services/contracts/chara-profile.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/chara-profile.ts` |
| `src/data-services/contracts/character-data.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/character-data.ts` |
| `src/data-services/contracts/character-persist.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/character-persist.ts` |
| `src/data-services/contracts/character-progression-def.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/character-progression-def.ts` |
| `src/data-services/contracts/character-variant.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/character-variant.ts` |
| `src/data-services/contracts/click-yield.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/click-yield.ts` |
| `src/data-services/contracts/color.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/color.ts` |
| `src/data-services/contracts/common.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/common.ts` |
| `src/data-services/contracts/cost.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/cost.ts` |
| `src/data-services/contracts/cultivate-curve.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/cultivate-curve.ts` |
| `src/data-services/contracts/datapack.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/datapack.ts` |
| `src/data-services/contracts/drop-table.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/drop-table.ts` |
| `src/data-services/contracts/enhancement.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/enhancement.ts` |
| `src/data-services/contracts/entity-presentation.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/entity-presentation.ts` |
| `src/data-services/contracts/gacha-pool.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/gacha-pool.ts` |
| `fd244af8:src/data-services/contracts/gameplay-map-effects.ts` | 0896 | 保留 | 无 | `fd244af8:src/data-services/contracts/gameplay-map-effects.ts` |
| `fd244af8:src/data-services/contracts/gameplay-map.ts` | 0896 | 保留 | 无 | `fd244af8:src/data-services/contracts/gameplay-map.ts` |
| `src/data-services/contracts/item.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/item.ts` |
| `fd244af8:src/data-services/contracts/operation.ts` | 0896 | 保留 | 无 | `fd244af8:src/data-services/contracts/operation.ts` |
| `src/data-services/contracts/passive-pool.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/passive-pool.ts` |
| `src/data-services/contracts/pic.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/pic.ts` |
| `src/data-services/contracts/runtime-content-browser.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/runtime-content-browser.ts` |
| `src/data-services/contracts/shop.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/shop.ts` |
| `src/data-services/contracts/story-card-gradient.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/story-card-gradient.ts` |
| `src/data-services/contracts/story-content.ts` | 0896 | 拆分/迁入 | G1 | `src/data-services/contracts/story-node.ts` |
| `src/data-services/contracts/story-directory.ts` | 0896 | 修改 | G6 | `src/data-services/contracts/story-directory.ts` |
| `src/data-services/contracts/story-entry.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/story-entry.ts` |
| `src/data-services/contracts/story-node-actions.ts` | 0896 | 修改 | G1 | `src/data-services/contracts/story-node-actions.ts` |
| `src/data-services/contracts/story-node.ts` | 0896 | 修改 | G1 | `src/data-services/contracts/story-node.ts` |
| `src/data-services/contracts/story.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/story.ts` |
| `src/data-services/contracts/world-reveal.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/world-reveal.ts` |
| `src/data-services/contracts/world.ts` | 0896 | 保留 | 无 | `src/data-services/contracts/world.ts` |
| `src/data-services/datapack/adoption-digest.ts` | 0933 | 保留 | 无 | `src/data-services/datapack/adoption-digest.ts` |
| `src/data-services/datapack/adoption-store.ts` | 0933 | 修改 | G5 | `src/data-services/datapack/adoption-store.ts` |
| `src/data-services/datapack/author-last-runnable.ts` | 0933 | 保留 | 无 | `src/data-services/datapack/author-last-runnable.ts` |
| `src/data-services/datapack/author-leaf-replay.ts` | 0933 | 修改 | G5 | `src/data-services/datapack/author-leaf-replay.ts` |
| `src/data-services/datapack/author-organization.ts` | 0933 | 修改 | G5 | `src/data-services/datapack/author-organization.ts` |
| `src/data-services/datapack/author-pack-preview.ts` | 0933 | 拆分/迁入 | G5 | `src/data-services/datapack/pack-authoring-source.ts` |
| `src/data-services/datapack/author-save-contract.ts` | 0933 | 保留 | 无 | `src/data-services/datapack/author-save-contract.ts` |
| `src/data-services/datapack/author-save-queue.ts` | 0933 | 保留 | 无 | `src/data-services/datapack/author-save-queue.ts` |
| `src/data-services/datapack/author-source-proof.ts` | 0933 | 修改 | G5 | `src/data-services/datapack/author-source-proof.ts` |
| `src/data-services/datapack/author-switch-draft.ts` | 0933 | 修改 | G5 | `src/data-services/datapack/author-switch-draft.ts` |
| `src/data-services/datapack/compiled-project.ts` | 0934 | 拆分/迁入 | G5 | `src/data-services/datapack/content-build.ts` |
| `src/data-services/datapack/content-build-lane.ts` | 0934 | 保留 | 无 | `src/data-services/datapack/content-build-lane.ts` |
| `src/data-services/datapack/content-build.ts` | 0934 | 修改 | G5 | `src/data-services/datapack/content-build.ts` |
| `src/data-services/datapack/content-input.ts` | 0934 | 拆分/迁入 | G5 | `src/data-services/datapack/content-build.ts` |
| `src/data-services/datapack/content-project-input.ts` | 0934 | 修改 | G5 | `src/data-services/datapack/content-project-input.ts` |
| `src/data-services/datapack/datapack-services.ts` | 0934 | 保留 | 无 | `src/data-services/datapack/datapack-services.ts` |
| `src/data-services/datapack/declarations.ts` | 0934 | 修改 | G5 | `src/data-services/datapack/declarations.ts` |
| `src/data-services/datapack/declared-document.ts` | 0934 | 保留 | 无 | `src/data-services/datapack/declared-document.ts` |
| `src/data-services/datapack/declared-project.ts` | 0934 | 修改 | G5 | `src/data-services/datapack/declared-project.ts` |
| `src/data-services/datapack/dependency-order.ts` | 0934 | 保留 | 无 | `src/data-services/datapack/dependency-order.ts` |
| `src/data-services/datapack/entity-file-layout.ts` | 0934 | 保留 | 无 | `src/data-services/datapack/entity-file-layout.ts` |
| `src/data-services/datapack/entity-setting-working.ts` | 0934 | 修改 | G5 | `src/data-services/datapack/entity-setting-working.ts` |
| `src/data-services/datapack/fragment-parser.ts` | 0934 | 保留 | 无 | `src/data-services/datapack/fragment-parser.ts` |
| `src/data-services/datapack/manifest-scope.ts` | 0934 | 修改 | G5 | `src/data-services/datapack/manifest-scope.ts` |
| `src/data-services/datapack/manifest.ts` | 0934 | 保留 | 无 | `src/data-services/datapack/manifest.ts` |
| `src/data-services/datapack/pack-authoring-source.ts` | 0934 | 修改 | G5 | `src/data-services/datapack/pack-authoring-source.ts` |
| `src/data-services/datapack/pack-editable-archive.ts` | 0933 | 修改 | G5 | `src/data-services/datapack/pack-editable-archive.ts` |
| `src/data-services/datapack/pack-file-storage.ts` | 0933 | 保留 | 无 | `src/data-services/datapack/pack-file-storage.ts` |
| `src/data-services/datapack/pack-manager.ts` | 0933 | 修改 | G5 | `src/data-services/datapack/pack-manager.ts` |
| `src/data-services/datapack/pack-parser.ts` | 0934 | 修改 | G5 | `src/data-services/datapack/pack-parser.ts` |
| `src/data-services/datapack/pack-record.ts` | 0933 | 拆分/迁入 | G5 | `src/data-services/datapack/pack-manager.ts` |
| `src/data-services/datapack/pack-release.ts` | 0933 | 修改 | G5 | `src/data-services/datapack/pack-release.ts` |
| `src/data-services/datapack/pack-storage-contract.ts` | 0933 | 拆分/迁入 | G5 | `src/data-services/datapack/pack-storage.ts` |
| `src/data-services/datapack/pack-storage.ts` | 0933 | 修改 | G5 | `src/data-services/datapack/pack-storage.ts` |
| `src/data-services/datapack/package-library.ts` | 0933 | 修改 | G5 | `src/data-services/datapack/package-library.ts` |
| `src/data-services/datapack/project-contract.ts` | 0935 | 拆分/迁入 | G5 | `src/data-services/datapack/project-source.ts` |
| `src/data-services/datapack/project-layout.ts` | 0934 | 修改 | G5 | `src/data-services/datapack/project-layout.ts` |
| `src/data-services/datapack/project-source.ts` | 0934 | 修改 | G5 | `src/data-services/datapack/project-source.ts` |
| `src/data-services/datapack/project-value.ts` | 0935 | 拆分/迁入 | G5 | `src/data-services/datapack/project-source.ts` |
| `src/data-services/datapack/resource-definition-working.ts` | 0934 | 修改 | G5 | `src/data-services/datapack/resource-definition-working.ts` |
| `src/data-services/datapack/runtime-author-files.ts` | 0934 | 拆分/迁入 | G5 | `src/data-services/datapack/pack-release.ts` |
| `src/data-services/datapack/source-snapshot.ts` | 0933 | 保留 | 无 | `src/data-services/datapack/source-snapshot.ts` |
| `src/data-services/datapack/source.ts` | 0933 | 保留 | 无 | `src/data-services/datapack/source.ts` |
| `src/data-services/datapack/working-copy-contract.ts` | 0933 | 拆分/迁入 | G5 | `src/data-services/datapack/working-copy.ts` |
| `src/data-services/datapack/working-copy.ts` | 0933 | 修改 | G5 | `src/data-services/datapack/working-copy.ts` |
| `src/data-services/datapack/working-definitions.ts` | 0933 | 修改 | G5 | `src/data-services/datapack/working-definitions.ts` |
| `src/data-services/datapack/working-pack-build.ts` | 0934 | 拆分/迁入 | G5 | `src/data-services/datapack/working-copy.ts` |
| `src/data-services/datapack/working-source.ts` | 0933 | 拆分/迁入 | G5 | `src/data-services/datapack/working-copy.ts` |
| `src/data-services/datapack/zip-loader.ts` | 0933 | 保留 | 无 | `src/data-services/datapack/zip-loader.ts` |
| `src/data-services/definition/definition-diagnostics.ts` | 0896 | 保留 | 无 | `src/data-services/definition/definition-diagnostics.ts` |
| `src/data-services/definition/definition-reference-resolution.ts` | 0896 | 保留 | 无 | `src/data-services/definition/definition-reference-resolution.ts` |
| `src/data-services/definition/definition-resolution.ts` | 0896 | 保留 | 无 | `src/data-services/definition/definition-resolution.ts` |
| `src/data-services/definition/definition-types.ts` | 0896 | 保留 | 无 | `src/data-services/definition/definition-types.ts` |
| `src/data-services/index.ts` | 0896 | 保留 | 无 | `src/data-services/index.ts` |
| `fd244af8:src/data-services/normalization/gameplay-map-effect-program.ts` | 0896 | 保留 | 无 | `fd244af8:src/data-services/normalization/gameplay-map-effect-program.ts` |
| `src/data-services/persistence/storage-adapter.ts` | 0933 | 保留 | 无 | `src/data-services/persistence/storage-adapter.ts` |
| `src/data-services/registry/area-map-validation.ts` | 0896 | 保留 | 无 | `src/data-services/registry/area-map-validation.ts` |
| `fd244af8:src/data-services/registry/operation-content-validation.ts` | 0896 | 保留 | 无 | `fd244af8:src/data-services/registry/operation-content-validation.ts` |
| `src/data-services/registry/registry-spot-mutation.ts` | 0896 | 保留 | 无 | `src/data-services/registry/registry-spot-mutation.ts` |
| `src/data-services/registry/registry-story-mutation.ts` | 0896 | 保留 | 无 | `src/data-services/registry/registry-story-mutation.ts` |
| `src/data-services/registry/registry-table-steps.ts` | 0896 | 拆分/迁入 | G1 | `src/data-services/registry/registry.ts` |
| `src/data-services/registry/registry-tables.ts` | 0896 | 拆分/迁入 | G1, G6 | `src/data-services/registry/registry.ts` |
| `src/data-services/registry/registry-validate.ts` | 0896 | 修改 | G1 | `src/data-services/registry/registry-validate.ts` |
| `src/data-services/registry/registry-world-mutation.ts` | 0896 | 保留 | 无 | `src/data-services/registry/registry-world-mutation.ts` |
| `src/data-services/registry/registry.ts` | 0896 | 修改 | G1, G6 | `src/data-services/registry/registry.ts` |
| `src/data-services/registry/runtime-content-browser.ts` | 0896 | 保留 | 无 | `src/data-services/registry/runtime-content-browser.ts` |
| `fd244af8:src/data-services/registry/runtime-content-operation-context.ts` | 0896 | 保留 | 无 | `fd244af8:src/data-services/registry/runtime-content-operation-context.ts` |
| `fd244af8:src/data-services/registry/runtime-content-operation-references.ts` | 0896 | 保留 | 无 | `fd244af8:src/data-services/registry/runtime-content-operation-references.ts` |
| `src/data-services/registry/runtime-content-reference-rules.ts` | 0896 | 保留 | 无 | `src/data-services/registry/runtime-content-reference-rules.ts` |
| `src/data-services/registry/runtime-content-reference-types.ts` | 0896 | 保留 | 无 | `src/data-services/registry/runtime-content-reference-types.ts` |
| `src/data-services/registry/story-directory-validation.ts` | 0896 | 修改 | G6 | `src/data-services/registry/story-directory-validation.ts` |
| `src/data-services/registry/world-reveal-validation.ts` | 0896 | 保留 | 无 | `src/data-services/registry/world-reveal-validation.ts` |
| `src/data-services/validation/datapack-effect-declarations.ts` | 0896 | 拆分/迁入 | G1 | `src/data-services/registry/registry-validate.ts` |
| `fd244af8:src/data-services/validation/gameplay-map-action-catalog.ts` | 0947 | 拆分/迁入 | G7 | `src/data-services/registry/registry-validate.ts` |
| `fd244af8:src/data-services/validation/gameplay-map-action-definition.ts` | 0896 | 拆分/迁入 | G1, G7 | `src/data-services/registry/registry-validate.ts` |
| `fd244af8:src/data-services/validation/gameplay-map-candidate-pools.ts` | 0896 | 保留 | 无 | `fd244af8:src/data-services/validation/gameplay-map-candidate-pools.ts` |
| `fd244af8:src/data-services/validation/gameplay-map-definition.ts` | 0896 | 拆分/迁入 | G1 | `src/data-services/registry/registry-validate.ts` |
| `fd244af8:src/data-services/validation/gameplay-map-effect-context.ts` | 0896 | 保留 | 无 | `fd244af8:src/data-services/validation/gameplay-map-effect-context.ts` |
| `fd244af8:src/data-services/validation/gameplay-map-effect-syntax.ts` | 0896 | 保留 | 无 | `fd244af8:src/data-services/validation/gameplay-map-effect-syntax.ts` |
| `fd244af8:src/data-services/validation/gameplay-map-node-validation.ts` | 0947 | 拆分/迁入 | G7 | `src/data-services/registry/registry-validate.ts` |
| `src/data-services/validation/plain-record.ts` | 0896 | 拆分/迁入 | G1, G7 | `src/data-services/registry/registry-validate.ts` |
| `src/data-services/validation/registry-error.ts` | 0896 | 拆分/迁入 | G1, G7 | `src/data-services/registry/registry-validate.ts` |
| `src/data-services/validation/story-card-gradient.ts` | 0896 | 保留 | 无 | `src/data-services/validation/story-card-gradient.ts` |
| `src/data-services/validation/story-continuations.ts` | 0896 | 保留 | 无 | `src/data-services/validation/story-continuations.ts` |
| `src/data-services/validation/story-declarations.ts` | 0896 | 拆分/迁入 | G1 | `src/data-services/registry/registry-validate.ts` |
| `src/data-services/validation/story-entry.ts` | 0896 | 保留 | 无 | `src/data-services/validation/story-entry.ts` |
| `src/data-services/validation/story-node-structure.ts` | 0896 | 保留 | 无 | `src/data-services/validation/story-node-structure.ts` |
| `src/data-services/validation/story-performance.ts` | 0896 | 保留 | 无 | `src/data-services/validation/story-performance.ts` |
| `src/data-services/validation/story-run-flags.ts` | 0896 | 保留 | 无 | `src/data-services/validation/story-run-flags.ts` |
| `src/data-services/validation/theme-scopes.ts` | 0896 | 保留 | 无 | `src/data-services/validation/theme-scopes.ts` |
| `src/data/base/datapack.ts` | 0939 | 修改 | G5 | `src/data/base/datapack.ts` |
| `src/data/test-datapack.ts` | 0939 | 保留 | 无 | `src/data/test-datapack.ts` |
| `src/engine/contracts/affector-address.ts` | 0892 | 拆分/迁入 | G1 | `src/engine/contracts/affector.ts` |
| `src/engine/contracts/affector.ts` | 0892 | 修改 | G1 | `src/engine/contracts/affector.ts` |
| `src/engine/contracts/chat-flow.ts` | 0892 | 保留 | 无 | `src/engine/contracts/chat-flow.ts` |
| `src/engine/contracts/chat-presentation.ts` | 0892 | 保留 | 无 | `src/engine/contracts/chat-presentation.ts` |
| `src/engine/contracts/color-runtime.ts` | 0895 | 修改 | G1 | `src/engine/contracts/color-runtime.ts` |
| `src/engine/contracts/color-unlock.ts` | 0895 | 保留 | 无 | `src/engine/contracts/color-unlock.ts` |
| `src/engine/contracts/effect-receipt.ts` | 0892 | 保留 | 无 | `src/engine/contracts/effect-receipt.ts` |
| `src/engine/contracts/effect-runtime.ts` | 0892 | 修改 | G1 | `src/engine/contracts/effect-runtime.ts` |
| `src/engine/contracts/effect.ts` | 0892 | 拆分/迁入 | G1 | `src/engine/types/expression.ts` |
| `src/engine/contracts/evaluation-context.ts` | 0892 | 修改 | G1 | `src/engine/contracts/evaluation-context.ts` |
| `src/engine/contracts/event.ts` | 0892 | 保留 | 无 | `src/engine/contracts/event.ts` |
| `src/engine/contracts/expression.ts` | 0892 | 修改 | G1 | `src/engine/contracts/expression.ts` |
| `src/engine/contracts/extra.ts` | 0892 | 保留 | 无 | `src/engine/contracts/extra.ts` |
| `src/engine/contracts/game-num-node.ts` | 0892 | 拆分/迁入 | G1 | `src/engine/expression/game-num-eval.ts`；`src/engine/expression/tag-effect.ts` |
| `src/engine/contracts/game-num-query.ts` | 0892 | 修改 | G1 | `src/engine/contracts/game-num-query.ts` |
| `src/engine/contracts/index.ts` | 0892 | 保留 | 无 | `src/engine/contracts/index.ts` |
| `src/engine/contracts/mutation.ts` | 0892 | 修改 | G1 | `src/engine/contracts/mutation.ts` |
| `src/engine/contracts/resource-input.ts` | 0892 | 拆分/迁入 | G1 | `src/engine/expression/resource-readers.ts` |
| `src/engine/contracts/resource.ts` | 0892 | 保留 | 无 | `src/engine/contracts/resource.ts` |
| `src/engine/contracts/reveal.ts` | 0892 | 修改 | G1 | `src/engine/contracts/reveal.ts` |
| `src/engine/contracts/save-version.ts` | 0892 | 保留 | 无 | `src/engine/contracts/save-version.ts` |
| `src/engine/contracts/spot-functionality-query.ts` | 0892 | 修改 | G1 | `src/engine/contracts/spot-functionality-query.ts` |
| `src/engine/contracts/state-query.ts` | 0892 | 修改 | G1 | `src/engine/contracts/state-query.ts` |
| `src/engine/contracts/stats.ts` | 0895 | 保留 | 无 | `src/engine/contracts/stats.ts` |
| `src/engine/contracts/story-cursor.ts` | 0892 | 保留 | 无 | `src/engine/contracts/story-cursor.ts` |
| `src/engine/contracts/story-effect.ts` | 0892 | 保留 | 无 | `src/engine/contracts/story-effect.ts` |
| `src/engine/contracts/story-node-snapshot.ts` | 0892 | 修改 | G1 | `src/engine/contracts/story-node-snapshot.ts` |
| `src/engine/contracts/story-playback-state.ts` | 0892 | 修改 | G1 | `src/engine/contracts/story-playback-state.ts` |
| `src/engine/contracts/story-presentation-snapshot.ts` | 0892 | 修改 | G1 | `src/engine/contracts/story-presentation-snapshot.ts` |
| `src/engine/contracts/story-run-flags.ts` | 0892 | 保留 | 无 | `src/engine/contracts/story-run-flags.ts` |
| `src/engine/contracts/talklet.ts` | 0892 | 保留 | 无 | `src/engine/contracts/talklet.ts` |
| `src/engine/contracts/theme-palette.ts` | 0895 | 拆分/迁入 | G1 | `src/engine/theme-next/types.ts`；`src/engine/types/theme.ts` |
| `src/engine/contracts/tick.ts` | 0892 | 修改 | G1 | `src/engine/contracts/tick.ts` |
| `src/engine/contracts/timed-affector.ts` | 0892 | 修改 | G1 | `src/engine/contracts/timed-affector.ts` |
| `src/engine/contracts/witness.ts` | 0892 | 修改 | G1 | `src/engine/contracts/witness.ts` |
| `src/engine/contracts/world-information.ts` | 0892 | 保留 | 无 | `src/engine/contracts/world-information.ts` |
| `src/engine/contracts/zone.ts` | 0892 | 拆分/迁入 | G1 | `src/engine/expression/tag-effect.ts` |
| `src/engine/core/anonymous-id.ts` | 0892 | 保留 | 无 | `src/engine/core/anonymous-id.ts` |
| `src/engine/core/color.ts` | 0895 | 保留 | 无 | `src/engine/core/color.ts` |
| `src/engine/core/dev-log.ts` | 0892 | 修改 | G1 | `src/engine/core/dev-log.ts` |
| `src/engine/core/display-name.ts` | 0892 | 保留 | 无 | `src/engine/core/display-name.ts` |
| `src/engine/core/engine-witness.ts` | 0892 | 保留 | 无 | `src/engine/core/engine-witness.ts` |
| `src/engine/core/entity-id.ts` | 0892 | 保留 | 无 | `src/engine/core/entity-id.ts` |
| `src/engine/core/event-bus.ts` | 0894 | 修改 | G1 | `src/engine/core/event-bus.ts` |
| `src/engine/core/resource.ts` | 0892 | 保留 | 无 | `src/engine/core/resource.ts` |
| `src/engine/core/seeded-random.ts` | 0892 | 保留 | 无 | `src/engine/core/seeded-random.ts` |
| `src/engine/core/tag.ts` | 0892 | 保留 | 无 | `src/engine/core/tag.ts` |
| `src/engine/core/theme-defaults.ts` | 0895 | 保留 | 无 | `src/engine/core/theme-defaults.ts` |
| `src/engine/core/theme-next.ts` | 0895 | 保留 | 无 | `src/engine/core/theme-next.ts` |
| `src/engine/core/theme-runtime.ts` | 0895 | 保留 | 无 | `src/engine/core/theme-runtime.ts` |
| `src/engine/def-factory/affector-pack.ts` | 0892 | 修改 | G1 | `src/engine/def-factory/affector-pack.ts` |
| `src/engine/def-factory/condition.ts` | 0892 | 修改 | G1 | `src/engine/def-factory/condition.ts` |
| `src/engine/def-factory/expr.ts` | 0892 | 修改 | G1 | `src/engine/def-factory/expr.ts` |
| `src/engine/def-factory/extra.ts` | 0892 | 修改 | G1 | `src/engine/def-factory/extra.ts` |
| `src/engine/def-factory/index.ts` | 0892 | 保留 | 无 | `src/engine/def-factory/index.ts` |
| `src/engine/def-factory/resource.ts` | 0892 | 保留 | 无 | `src/engine/def-factory/resource.ts` |
| `src/engine/def-factory/reveal.ts` | 0892 | 修改 | G1 | `src/engine/def-factory/reveal.ts` |
| `src/engine/def-factory/trigger.ts` | 0892 | 修改 | G1 | `src/engine/def-factory/trigger.ts` |
| `src/engine/effect/affector-engine.ts` | 0894 | 保留 | 无 | `src/engine/effect/affector-engine.ts` |
| `src/engine/effect/affector-text.ts` | 0894 | 保留 | 无 | `src/engine/effect/affector-text.ts` |
| `src/engine/effect/effect-engine.ts` | 0894 | 保留 | 无 | `src/engine/effect/effect-engine.ts` |
| `src/engine/effect/event-driven-reactor.ts` | 0894 | 修改 | G1 | `src/engine/effect/event-driven-reactor.ts` |
| `src/engine/effect/timed-affector.ts` | 0894 | 保留 | 无 | `src/engine/effect/timed-affector.ts` |
| `src/engine/effect/trigger-system.ts` | 0894 | 修改 | G1 | `src/engine/effect/trigger-system.ts` |
| `src/engine/expression/condition-deps.ts` | 0893 | 修改 | G1 | `src/engine/expression/condition-deps.ts` |
| `src/engine/expression/condition-system.ts` | 0893 | 修改 | G1 | `src/engine/expression/condition-system.ts` |
| `src/engine/expression/expression-resource-deps.ts` | 0891 | 拆分/迁入 | G1 | `src/engine/expression/game-num-build.ts` |
| `src/engine/expression/funclet-executor.ts` | 0893 | 修改 | G1 | `src/engine/expression/funclet-executor.ts` |
| `src/engine/expression/game-num-build.ts` | 0891 | 修改 | G1 | `src/engine/expression/game-num-build.ts` |
| `src/engine/expression/game-num-eval.ts` | 0893 | 修改 | G1 | `src/engine/expression/game-num-eval.ts` |
| `src/engine/expression/game-num-internal.ts` | 0891 | 修改 | G1 | `src/engine/expression/game-num-internal.ts` |
| `src/engine/expression/game-num-invalidation.ts` | 0891 | 拆分/迁入 | G1 | `src/engine/expression/game-num-tag.ts` |
| `src/engine/expression/game-num-tag.ts` | 0891 | 修改 | G1 | `src/engine/expression/game-num-tag.ts` |
| `src/engine/expression/game-num.ts` | 0891 | 修改 | G1 | `src/engine/expression/game-num.ts` |
| `src/engine/expression/resource-readers.ts` | 0893 | 修改 | G1 | `src/engine/expression/resource-readers.ts` |
| `src/engine/expression/stat-dsl.ts` | 0893 | 保留 | 无 | `src/engine/expression/stat-dsl.ts` |
| `src/engine/expression/tag-effect.ts` | 0893 | 修改 | G1 | `src/engine/expression/tag-effect.ts` |
| `src/engine/expression/value-system.ts` | 0893 | 修改 | G1 | `src/engine/expression/value-system.ts` |
| `src/engine/extra/extra-construct.ts` | 0893 | 修改 | G1 | `src/engine/extra/extra-construct.ts` |
| `src/engine/extra/extra-core.ts` | 0893 | 修改 | G1 | `src/engine/extra/extra-core.ts` |
| `src/engine/extra/extra-merge.ts` | 0893 | 修改 | G1 | `src/engine/extra/extra-merge.ts` |
| `src/engine/extra/extra-navigation.ts` | 0893 | 拆分/迁入 | G1 | `src/engine/extra/extra-path.ts` |
| `src/engine/extra/extra-path.ts` | 0893 | 修改 | G1 | `src/engine/extra/extra-path.ts` |
| `src/engine/extra/extra-read.ts` | 0893 | 修改 | G1 | `src/engine/extra/extra-read.ts` |
| `src/engine/extra/extra-validate.ts` | 0893 | 修改 | G1 | `src/engine/extra/extra-validate.ts` |
| `src/engine/extra/index.ts` | 0893 | 保留 | 无 | `src/engine/extra/index.ts` |
| `src/engine/index.ts` | 0892 | 保留 | 无 | `src/engine/index.ts` |
| `src/engine/runtime/session-service.ts` | 0894 | 修改 | G1 | `src/engine/runtime/session-service.ts` |
| `src/engine/stats/stats-counters.ts` | 0895 | 保留 | 无 | `src/engine/stats/stats-counters.ts` |
| `src/engine/stats/stats.ts` | 0895 | 保留 | 无 | `src/engine/stats/stats.ts` |
| `src/engine/stats/tag-stats.ts` | 0895 | 保留 | 无 | `src/engine/stats/tag-stats.ts` |
| `src/engine/stats/world-tilt.ts` | 0895 | 保留 | 无 | `src/engine/stats/world-tilt.ts` |
| `src/engine/system/tick-system.ts` | 0894 | 修改 | G1 | `src/engine/system/tick-system.ts` |
| `src/engine/theme-next/color.ts` | 0895 | 保留 | 无 | `src/engine/theme-next/color.ts` |
| `src/engine/theme-next/foreground.ts` | 0895 | 保留 | 无 | `src/engine/theme-next/foreground.ts` |
| `src/engine/theme-next/index.ts` | 0895 | 保留 | 无 | `src/engine/theme-next/index.ts` |
| `src/engine/theme-next/palette-document.ts` | 0895 | 保留 | 无 | `src/engine/theme-next/palette-document.ts` |
| `src/engine/theme-next/recipe-params.ts` | 0895 | 修改 | G1 | `src/engine/theme-next/recipe-params.ts` |
| `src/engine/theme-next/recipe.ts` | 0895 | 修改 | G1 | `src/engine/theme-next/recipe.ts` |
| `src/engine/theme-next/scheme.ts` | 0895 | 修改 | G1 | `src/engine/theme-next/scheme.ts` |
| `src/engine/theme-next/scope-document.ts` | 0895 | 保留 | 无 | `src/engine/theme-next/scope-document.ts` |
| `src/engine/theme-next/slots.ts` | 0895 | 修改 | G1 | `src/engine/theme-next/slots.ts` |
| `src/engine/theme-next/surface-contract.ts` | 0895 | 保留 | 无 | `src/engine/theme-next/surface-contract.ts` |
| `src/engine/theme-next/types.ts` | 0895 | 修改 | G1 | `src/engine/theme-next/types.ts` |
| `src/engine/types/character.ts` | 0892 | 保留 | 无 | `src/engine/types/character.ts` |
| `src/engine/types/events.ts` | 0892 | 修改 | G1 | `src/engine/types/events.ts` |
| `src/engine/types/expression.ts` | 0892 | 修改 | G1 | `src/engine/types/expression.ts` |
| `src/engine/types/extra.ts` | 0892 | 保留 | 无 | `src/engine/types/extra.ts` |
| `src/engine/types/ids.ts` | 0892 | 保留 | 无 | `src/engine/types/ids.ts` |
| `src/engine/types/index.ts` | 0892 | 保留 | 无 | `src/engine/types/index.ts` |
| `src/engine/types/reveal.ts` | 0892 | 保留 | 无 | `src/engine/types/reveal.ts` |
| `src/engine/types/theme.ts` | 0895 | 修改 | G1 | `src/engine/types/theme.ts` |
| `src/engine/types/trigger.ts` | 0892 | 修改 | G1 | `src/engine/types/trigger.ts` |
| `src/engine/visibility/reveal.ts` | 0894 | 修改 | G1 | `src/engine/visibility/reveal.ts` |
| `src/engine/visibility/visibility-engine.ts` | 0894 | 修改 | G1 | `src/engine/visibility/visibility-engine.ts` |
| `src/engine/visibility/visibility-eval.ts` | 0894 | 保留 | 无 | `src/engine/visibility/visibility-eval.ts` |
| `src/engine/visibility/visibility-index.ts` | 0894 | 修改 | G1 | `src/engine/visibility/visibility-index.ts` |
| `src/main.ts` | 0906 | 保留 | 无 | `src/main.ts` |
| `fd244af8:src/ui/cards/action-card.ts` | 0957 | 保留 | 无 | `fd244af8:src/ui/cards/action-card.ts` |
| `fd244af8:src/ui/cards/card-face.ts` | 0957 | 保留 | 无 | `fd244af8:src/ui/cards/card-face.ts` |
| `fd244af8:src/ui/cards/card-host.ts` | 0957 | 保留 | 无 | `fd244af8:src/ui/cards/card-host.ts` |
| `0e666f00:src/ui/columns/area-navigation.ts` | 0914 | 修改 | G2 | `0e666f00:src/ui/columns/area-navigation.ts` |
| `src/ui/columns/chat-content.ts` | 0911 | 修改 | G2 | `src/ui/columns/chat-content.ts` |
| `01c39b68:src/ui/columns/column-scroll.ts` | 0911 | 保留 | 无 | `01c39b68:src/ui/columns/column-scroll.ts` |
| `0e666f00:src/ui/columns/content-columns.ts` | 0908 | 修改 | G2 | `0e666f00:src/ui/columns/content-columns.ts` |
| `0e666f00:src/ui/columns/index.ts` | 0914 | 修改 | G2 | `0e666f00:src/ui/columns/index.ts` |
| `0e666f00:src/ui/columns/inventory-effects.ts` | 0915 | 保留 | 无 | `0e666f00:src/ui/columns/inventory-effects.ts` |
| `0e666f00:src/ui/columns/semantic-column.ts` | 0908 | 修改 | G2 | `0e666f00:src/ui/columns/semantic-column.ts` |
| `src/ui/columns/story-navigation.ts` | 0915 | 修改 | G6 | `src/ui/columns/story-navigation.ts` |
| `src/ui/components/character/character-cultivation.ts` | 0914 | 保留 | 无 | `src/ui/components/character/character-cultivation.ts` |
| `src/ui/components/character/character-history.ts` | 0914 | 保留 | 无 | `src/ui/components/character/character-history.ts` |
| `0e666f00:src/ui/components/character/character-workspace.ts` | 0914 | 修改 | G2 | `0e666f00:src/ui/components/character/character-workspace.ts` |
| `0e666f00:src/ui/components/character/contacts-workspace.ts` | 0914 | 修改 | G2 | `0e666f00:src/ui/components/character/contacts-workspace.ts` |
| `src/ui/components/character/contacts.ts` | 0914 | 修改 | G2 | `src/ui/components/character/contacts.ts` |
| `src/ui/components/character/next-contact-region-refresh.ts` | 0914 | 修改 | G2 | `src/ui/components/character/next-contact-region-refresh.ts` |
| `src/ui/components/character/next-contacts-page.ts` | 0914 | 修改 | G2 | `src/ui/components/character/next-contacts-page.ts` |
| `src/ui/components/character/next-gacha-page.ts` | 0915 | 修改 | G2 | `src/ui/components/character/next-gacha-page.ts` |
| `fd244af8:src/ui/components/character/variant-training-panel.ts` | 0914 | 保留 | 无 | `fd244af8:src/ui/components/character/variant-training-panel.ts` |
| `0e666f00:src/ui/components/inventory/collection-modal.ts` | 0915 | 保留 | 无 | `0e666f00:src/ui/components/inventory/collection-modal.ts` |
| `src/ui/components/inventory/collection.ts` | 0915 | 保留 | 无 | `src/ui/components/inventory/collection.ts` |
| `src/ui/components/inventory/enhancements.ts` | 0915 | 保留 | 无 | `src/ui/components/inventory/enhancements.ts` |
| `src/ui/components/inventory/global-enhancement-select.ts` | 0909 | 保留 | 无 | `src/ui/components/inventory/global-enhancement-select.ts` |
| `0e666f00:src/ui/components/inventory/inventory-workspace.ts` | 0915 | 修改 | G2 | `0e666f00:src/ui/components/inventory/inventory-workspace.ts` |
| `src/ui/components/inventory/next-inventory-page.ts` | 0915 | 修改 | G2 | `src/ui/components/inventory/next-inventory-page.ts` |
| `src/ui/components/inventory/next-item-grid.ts` | 0915 | 保留 | 无 | `src/ui/components/inventory/next-item-grid.ts` |
| `src/ui/components/inventory/next-shop-page.ts` | 0915 | 修改 | G2 | `src/ui/components/inventory/next-shop-page.ts` |
| `src/ui/components/inventory/shop.ts` | 0915 | 修改 | G2 | `src/ui/components/inventory/shop.ts` |
| `src/ui/components/inventory/wearable-benefits.ts` | 0915 | 保留 | 无 | `src/ui/components/inventory/wearable-benefits.ts` |
| `src/ui/components/map/area-map-workspace.ts` | 0957 | 修改 | G2 | `src/ui/components/map/area-map-workspace.ts` |
| `fd244af8:src/ui/components/map/map-entry-workspace.ts` | 0957 | 修改 | G2 | `fd244af8:src/ui/components/map/map-entry-workspace.ts` |
| `src/ui/components/map/map-entry.ts` | 0957 | 保留 | 无 | `src/ui/components/map/map-entry.ts` |
| `fd244af8:src/ui/components/map/map-workspace.ts` | 0957 | 修改 | G2 | `fd244af8:src/ui/components/map/map-workspace.ts` |
| `src/ui/components/map/next-area-map-detail.ts` | 0914 | 保留 | 无 | `src/ui/components/map/next-area-map-detail.ts` |
| `src/ui/components/map/next-area-map-page.ts` | 0914 | 修改 | G2 | `src/ui/components/map/next-area-map-page.ts` |
| `src/ui/components/navigation/selector-graph.ts` | 0909 | 修改 | G2 | `src/ui/components/navigation/selector-graph.ts` |
| `src/ui/components/navigation/selector-page.ts` | 0909 | 修改 | G2 | `src/ui/components/navigation/selector-page.ts` |
| `fd244af8:src/ui/components/operation/operation-entry.ts` | 0957 | 保留 | 无 | `fd244af8:src/ui/components/operation/operation-entry.ts` |
| `fd244af8:src/ui/components/operation/operation-workspace.ts` | 0957 | 修改 | G2 | `fd244af8:src/ui/components/operation/operation-workspace.ts` |
| `src/ui/components/presentation/card-picture.ts` | 0905 | 修改 | G2 | `src/ui/components/presentation/card-picture.ts` |
| `src/ui/components/presentation/entity-presentation.ts` | 0905 | 修改 | G2 | `src/ui/components/presentation/entity-presentation.ts` |
| `src/ui/components/presentation/entity-theme-options.ts` | 0905 | 修改 | G2 | `src/ui/components/presentation/entity-theme-options.ts` |
| `src/ui/components/settings/next-settings-page.ts` | 0915 | 修改 | G2, G3, G5 | `src/ui/components/settings/next-settings-page.ts` |
| `0e666f00:src/ui/components/settings/settings-workspace.ts` | 0915 | 修改 | G2 | `0e666f00:src/ui/components/settings/settings-workspace.ts` |
| `src/ui/components/settings/user-theme-editor.ts` | 0912 | 保留 | 无 | `src/ui/components/settings/user-theme-editor.ts` |
| `src/ui/components/settings/user-theme-layer-manager.ts` | 0912 | 保留 | 无 | `src/ui/components/settings/user-theme-layer-manager.ts` |
| `src/ui/components/shared/active-editing-pack-picker.ts` | 0916 | 保留 | 无 | `src/ui/components/shared/active-editing-pack-picker.ts` |
| `src/ui/components/shared/app-shell.ts` | 0890 | 修改 | G1, G2 | `src/ui/components/shared/app-shell.ts` |
| `src/ui/components/shared/condition-reference-picker.ts` | 0921 | 保留 | 无 | `src/ui/components/shared/condition-reference-picker.ts` |
| `0e666f00:src/ui/components/shared/content-columns.ts` | 0908 | 保留 | 无 | `0e666f00:src/ui/components/shared/content-columns.ts` |
| `src/ui/components/shared/editor-entity-icon.ts` | 0926 | 保留 | 无 | `src/ui/components/shared/editor-entity-icon.ts` |
| `src/ui/components/shared/errors.ts` | 0913 | 保留 | 无 | `src/ui/components/shared/errors.ts` |
| `src/ui/components/shared/header.ts` | 0913 | 保留 | 无 | `src/ui/components/shared/header.ts` |
| `src/ui/components/shared/next-datapack-page.ts` | 0915 | 修改 | G2 | `src/ui/components/shared/next-datapack-page.ts` |
| `src/ui/components/shared/next-game-hud.ts` | 0913 | 修改 | G3 | `src/ui/components/shared/next-game-hud.ts` |
| `src/ui/components/shared/next-records-page.ts` | 0915 | 修改 | G2 | `src/ui/components/shared/next-records-page.ts` |
| `src/ui/components/shared/next-saves-page.ts` | 0915 | 修改 | G2, G5 | `src/ui/components/shared/next-saves-page.ts` |
| `src/ui/components/shared/pack-entry-color.ts` | 0915 | 保留 | 无 | `src/ui/components/shared/pack-entry-color.ts` |
| `src/ui/components/shared/production.ts` | 0915 | 保留 | 无 | `src/ui/components/shared/production.ts` |
| `0e666f00:src/ui/components/shared/rail.ts` | 0913 | 保留 | 无 | `0e666f00:src/ui/components/shared/rail.ts` |
| `src/ui/components/shared/service-workspace.ts` | 0915 | 修改 | G2 | `src/ui/components/shared/service-workspace.ts` |
| `src/ui/components/shared/tabs.ts` | 0913 | 保留 | 无 | `src/ui/components/shared/tabs.ts` |
| `src/ui/components/shared/toast.ts` | 0913 | 保留 | 无 | `src/ui/components/shared/toast.ts` |
| `src/ui/components/shared/workspace-frame.ts` | 0910 | 修改 | G2 | `src/ui/components/shared/workspace-frame.ts` |
| `src/ui/components/shared/workspace-titlebar.ts` | 0913 | 保留 | 无 | `src/ui/components/shared/workspace-titlebar.ts` |
| `src/ui/components/story/next-story-workspace.ts` | 0915 | 修改 | G2, G6 | `src/ui/components/story/next-story-workspace.ts` |
| `src/ui/components/story/story-directory-details.ts` | 0915 | 保留 | 无 | `src/ui/components/story/story-directory-details.ts` |
| `src/ui/components/story/story-gate.ts` | 0915 | 修改 | G2 | `src/ui/components/story/story-gate.ts` |
| `src/ui/components/story/story-identity.ts` | 0915 | 保留 | 无 | `src/ui/components/story/story-identity.ts` |
| `0e666f00:src/ui/components/story/story-workspace.ts` | 0915 | 修改 | G2 | `0e666f00:src/ui/components/story/story-workspace.ts` |
| `src/ui/components/story/story.ts` | 0915 | 修改 | G2 | `src/ui/components/story/story.ts` |
| `src/ui/components/tooltip/economy-format.ts` | 0905 | 保留 | 无 | `src/ui/components/tooltip/economy-format.ts` |
| `src/ui/components/tooltip/spot-growth-detail.ts` | 0905 | 修改 | G2 | `src/ui/components/tooltip/spot-growth-detail.ts` |
| `src/ui/components/tooltip/tooltip-detail-area.ts` | 0905 | 修改 | G2 | `src/ui/components/tooltip/tooltip-detail-area.ts` |
| `src/ui/components/tooltip/tooltip-detail-codex.ts` | 0905 | 修改 | G2 | `src/ui/components/tooltip/tooltip-detail-codex.ts` |
| `src/ui/components/tooltip/tooltip-detail-enh.ts` | 0905 | 修改 | G2 | `src/ui/components/tooltip/tooltip-detail-enh.ts` |
| `src/ui/components/tooltip/tooltip-detail-init.ts` | 0905 | 修改 | G2 | `src/ui/components/tooltip/tooltip-detail-init.ts` |
| `src/ui/components/tooltip/tooltip-detail-item.ts` | 0905 | 修改 | G2 | `src/ui/components/tooltip/tooltip-detail-item.ts` |
| `fd244af8:src/ui/components/tooltip/tooltip-detail-map-run.ts` | 0905 | 修改 | G2 | `fd244af8:src/ui/components/tooltip/tooltip-detail-map-run.ts` |
| `src/ui/components/tooltip/tooltip-detail-resource.ts` | 0905 | 修改 | G2 | `src/ui/components/tooltip/tooltip-detail-resource.ts` |
| `src/ui/components/tooltip/tooltip-detail-spot.ts` | 0905 | 修改 | G2 | `src/ui/components/tooltip/tooltip-detail-spot.ts` |
| `src/ui/components/tooltip/tooltip-enhancement.ts` | 0905 | 修改 | G2 | `src/ui/components/tooltip/tooltip-enhancement.ts` |
| `src/ui/components/tooltip/tooltip-read-context.ts` | 0900 | 拆分/迁入 | G2 | `src/ui/runtime/context.ts` |
| `src/ui/components/tooltip/tooltip-reveal.ts` | 0905 | 修改 | G2 | `src/ui/components/tooltip/tooltip-reveal.ts` |
| `src/ui/components/tooltip/tooltip.ts` | 0905 | 修改 | G2 | `src/ui/components/tooltip/tooltip.ts` |
| `0e666f00:src/ui/components/world/area-workspace.ts` | 0914 | 修改 | G2 | `0e666f00:src/ui/components/world/area-workspace.ts` |
| `src/ui/components/world/init-select.ts` | 0909 | 保留 | 无 | `src/ui/components/world/init-select.ts` |
| `src/ui/components/world/next-area-enhancements.ts` | 0914 | 修改 | G2 | `src/ui/components/world/next-area-enhancements.ts` |
| `src/ui/components/world/next-area-model.ts` | 0914 | 修改 | G2 | `src/ui/components/world/next-area-model.ts` |
| `src/ui/components/world/next-area-page.ts` | 0914 | 修改 | G2 | `src/ui/components/world/next-area-page.ts` |
| `src/ui/components/world/next-area-region-refresh.ts` | 0914 | 修改 | G2 | `src/ui/components/world/next-area-region-refresh.ts` |
| `src/ui/components/world/next-visual-image.ts` | 0912 | 保留 | 无 | `src/ui/components/world/next-visual-image.ts` |
| `src/ui/components/world/next-visual-layers.ts` | 0912 | 修改 | G2 | `src/ui/components/world/next-visual-layers.ts` |
| `src/ui/components/world/offline-report.ts` | 0914 | 保留 | 无 | `src/ui/components/world/offline-report.ts` |
| `src/ui/controller/commerce-feedback.ts` | 0902 | 修改 | G2 | `src/ui/controller/commerce-feedback.ts` |
| `b037535d:src/ui/controller/controller-actions-area.ts` | 0902 | 拆分/迁入 | G2 | `0e666f00:src/ui/controller/controller-actions-inventory.ts` |
| `0e666f00:src/ui/controller/controller-actions-contacts.ts` | 0903 | 修改 | G2 | `0e666f00:src/ui/controller/controller-actions-contacts.ts` |
| `src/ui/controller/controller-actions-datapack.ts` | 0904 | 修改 | G2 | `src/ui/controller/controller-actions-datapack.ts` |
| `b037535d:src/ui/controller/controller-actions-gacha.ts` | 0902 | 修改 | G2 | `b037535d:src/ui/controller/controller-actions-gacha.ts` |
| `b037535d:src/ui/controller/controller-actions-growth.ts` | 0902 | 拆分/迁入 | G2 | `0e666f00:src/ui/controller/controller-actions-contacts.ts` |
| `0e666f00:src/ui/controller/controller-actions-inventory.ts` | 0902 | 修改 | G2 | `0e666f00:src/ui/controller/controller-actions-inventory.ts` |
| `b037535d:src/ui/controller/controller-actions-map.ts` | 0956 | 拆分/迁入 | G7 | `0e666f00:src/ui/controller/controller-actions-operation.ts` |
| `b037535d:src/ui/controller/controller-actions-next-area.ts` | 0890 | 修改 | G1, G8 | `b037535d:src/ui/controller/controller-actions-next-area.ts` |
| `0e666f00:src/ui/controller/controller-actions-operation.ts` | 0956 | 修改 | G2, G7 | `0e666f00:src/ui/controller/controller-actions-operation.ts` |
| `src/ui/controller/controller-actions-presentation.ts` | 0905 | 修改 | G2 | `src/ui/controller/controller-actions-presentation.ts` |
| `b037535d:src/ui/controller/controller-actions-shop.ts` | 0902 | 修改 | G2 | `b037535d:src/ui/controller/controller-actions-shop.ts` |
| `b037535d:src/ui/controller/controller-actions-spot.ts` | 0902 | 拆分/迁入 | G2 | `0e666f00:src/ui/controller/controller-actions-inventory.ts` |
| `0e666f00:src/ui/controller/controller-actions-story.ts` | 0903 | 修改 | G2 | `0e666f00:src/ui/controller/controller-actions-story.ts` |
| `src/ui/controller/controller-actions-theme.ts` | 0905 | 修改 | G2 | `src/ui/controller/controller-actions-theme.ts` |
| `src/ui/controller/controller-actions-topbar.ts` | 0913 | 修改 | G2, G3 | `src/ui/controller/controller-actions-topbar.ts` |
| `fd244af8:src/ui/controller/controller-actions-variant-training.ts` | 0902 | 修改 | G2 | `fd244af8:src/ui/controller/controller-actions-variant-training.ts` |
| `src/ui/controller/controller-author-adoption.ts` | 0918 | 修改 | G4 | `src/ui/controller/controller-author-adoption.ts` |
| `src/ui/controller/controller-core.ts` | 0907 | 修改 | G2, G8 | `src/ui/controller/controller-core.ts` |
| `src/ui/controller/controller-events.ts` | 0907 | 修改 | G2, G3, G8 | `src/ui/controller/controller-events.ts` |
| `b037535d:src/ui/controller/controller-gacha-feedback.ts` | 0902 | 修改 | G2 | `b037535d:src/ui/controller/controller-gacha-feedback.ts` |
| `src/ui/controller/controller-modals.ts` | 0913 | 修改 | G2, G3 | `src/ui/controller/controller-modals.ts` |
| `0e666f00:src/ui/controller/controller-panels.ts` | 0909 | 修改 | G2, G3, G8 | `0e666f00:src/ui/controller/controller-panels.ts` |
| `src/ui/controller/controller-save.ts` | 0904 | 修改 | G2, G5 | `src/ui/controller/controller-save.ts` |
| `src/ui/controller/controller-theme.ts` | 0912 | 修改 | G2, G3, G5 | `src/ui/controller/controller-theme.ts` |
| `src/ui/controller/controller.ts` | 0901 | 修改 | G1, G2, G3, G4, G7, G8 | `src/ui/controller/controller.ts` |
| `src/ui/controller/editor-theme-controls.ts` | 0916 | 修改 | G2 | `src/ui/controller/editor-theme-controls.ts` |
| `b037535d:src/ui/controller/gameplay-b-action-port.ts` | 0956 | 拆分/迁入 | G7 | `0e666f00:src/ui/controller/controller-actions-operation.ts` |
| `src/ui/controller/next-pipeline.ts` | 0910 | 保留 | 无 | `src/ui/controller/next-pipeline.ts` |
| `src/ui/controller/next-saves-actions.ts` | 0904 | 修改 | G2, G5 | `src/ui/controller/next-saves-actions.ts` |
| `src/ui/controller/next-spot-portal-origin.ts` | 0914 | 保留 | 无 | `src/ui/controller/next-spot-portal-origin.ts` |
| `src/ui/controller/next-theme-session.ts` | 0912 | 修改 | G2, G3, G5 | `src/ui/controller/next-theme-session.ts` |
| `b037535d:src/ui/controller/operation-card-gestures.ts` | 0957 | 拆分/迁入 | G7 | `0e666f00:src/ui/controller/controller-actions-operation.ts` |
| `src/ui/controller/operation-card-layout-plan.ts` | 0957 | 拆分/迁入 | G7 | `0e666f00:src/ui/controller/controller-actions-operation.ts` |
| `b037535d:src/ui/controller/operation-card-layout.ts` | 0957 | 拆分/迁入 | G7 | `0e666f00:src/ui/controller/controller-actions-operation.ts` |
| `b037535d:src/ui/controller/operation-click-actions.ts` | 0956 | 拆分/迁入 | G7 | `0e666f00:src/ui/controller/controller-actions-operation.ts` |
| `b037535d:src/ui/controller/operation-draft-actions.ts` | 0956 | 拆分/迁入 | G7 | `0e666f00:src/ui/controller/controller-actions-operation.ts` |
| `b037535d:src/ui/controller/shop-session.ts` | 0902 | 保留 | 无 | `b037535d:src/ui/controller/shop-session.ts` |
| `b037535d:src/ui/controller/story-replay-delivery.ts` | 0903 | 拆分/迁入 | G2 | `src/ui/controller/controller-events.ts` |
| `src/ui/controller/theme-lab-draft.ts` | 0912 | 保留 | 无 | `src/ui/controller/theme-lab-draft.ts` |
| `src/ui/controller/theme-lab.ts` | 0912 | 修改 | G3, G5 | `src/ui/controller/theme-lab.ts` |
| `src/ui/controller/ui-event-subscriptions.ts` | 0907 | 拆分/迁入 | G3 | `src/ui/controller/controller-events.ts`；`src/ui/controller/controller.ts` |
| `src/ui/controller/ui-session-lifetime.ts` | 0907 | 拆分/迁入 | G3 | `src/ui/controller/controller-events.ts`；`src/ui/controller/controller.ts` |
| `src/ui/controller/user-theme-dialog.ts` | 0913 | 拆分/迁入 | G3 | `src/ui/controller/controller-modals.ts` |
| `b037535d:src/ui/controller/workbench-documents.ts` | 0916 | 修改 | G8 | `b037535d:src/ui/controller/workbench-documents.ts` |
| `src/ui/development/area-map-demo-pack.ts` | 0914 | 保留 | 无 | `src/ui/development/area-map-demo-pack.ts` |
| `src/ui/development/area-map-demo.ts` | 0914 | 修改 | G3 | `src/ui/development/area-map-demo.ts` |
| `src/ui/development/dev-navigation.ts` | 0906 | 修改 | G8 | `src/ui/development/dev-navigation.ts` |
| `src/ui/development/development-datapack-loader.ts` | 0906 | 保留 | 无 | `src/ui/development/development-datapack-loader.ts` |
| `src/ui/development/editor-overlay-host.ts` | 0916 | 保留 | 无 | `src/ui/development/editor-overlay-host.ts` |
| `src/ui/development/frame-inspector.ts` | 0913 | 保留 | 无 | `src/ui/development/frame-inspector.ts` |
| `src/ui/development/gameplay-b-quick-test-console.ts` | 0957 | 修改 | G3 | `src/ui/development/gameplay-b-quick-test-console.ts` |
| `src/ui/development/runtime-frame-inspector.ts` | 0913 | 修改 | G3 | `src/ui/development/runtime-frame-inspector.ts` |
| `fd244af8:src/ui/development/variant-training-panel.ts` | 0914 | 保留 | 无 | `fd244af8:src/ui/development/variant-training-panel.ts` |
| `src/ui/flow/flow-entry.ts` | 0911 | 修改 | G2 | `src/ui/flow/flow-entry.ts` |
| `src/ui/flow/flow-render.ts` | 0911 | 保留 | 无 | `src/ui/flow/flow-render.ts` |
| `src/ui/flow/flow-scroll.ts` | 0911 | 保留 | 无 | `src/ui/flow/flow-scroll.ts` |
| `fd244af8:src/ui/flow/map-flow-model.ts` | 0957 | 保留 | 无 | `fd244af8:src/ui/flow/map-flow-model.ts` |
| `src/ui/interaction/focus.ts` | 0913 | 保留 | 无 | `src/ui/interaction/focus.ts` |
| `src/ui/interaction/modal.ts` | 0913 | 修改 | G3 | `src/ui/interaction/modal.ts` |
| `src/ui/interaction/overlay-drag.ts` | 0913 | 保留 | 无 | `src/ui/interaction/overlay-drag.ts` |
| `src/ui/interaction/overlay-scrollbar.ts` | 0913 | 保留 | 无 | `src/ui/interaction/overlay-scrollbar.ts` |
| `src/ui/interaction/popovers.ts` | 0913 | 保留 | 无 | `src/ui/interaction/popovers.ts` |
| `src/ui/interaction/scroll.ts` | 0911 | 保留 | 无 | `src/ui/interaction/scroll.ts` |
| `src/ui/interaction/workspace-scroll.ts` | 0911 | 保留 | 无 | `src/ui/interaction/workspace-scroll.ts` |
| `src/ui/main.ts` | 0906 | 修改 | G3, G4, G8 | `src/ui/main.ts` |
| `src/ui/navigation/next-selector-paint.ts` | 0909 | 修改 | G2 | `src/ui/navigation/next-selector-paint.ts` |
| `src/ui/navigation/selector-contracts.ts` | 0899 | 拆分/迁入 | G2 | `src/ui/navigation/selector-page.ts`；`src/ui/presentation/selector-theme.ts` |
| `src/ui/navigation/selector-graph-transition.ts` | 0909 | 保留 | 无 | `src/ui/navigation/selector-graph-transition.ts` |
| `src/ui/navigation/selector-page.ts` | 0909 | 修改 | G2, G5 | `src/ui/navigation/selector-page.ts` |
| `src/ui/presentation/avatar-renderer.ts` | 0900 | 保留 | 无 | `src/ui/presentation/avatar-renderer.ts` |
| `src/ui/presentation/background-color.ts` | 0912 | 修改 | G2 | `src/ui/presentation/background-color.ts` |
| `src/ui/presentation/background-service.ts` | 0912 | 修改 | G2 | `src/ui/presentation/background-service.ts` |
| `src/ui/presentation/character-facts.ts` | 0900 | 修改 | G2 | `src/ui/presentation/character-facts.ts` |
| `src/ui/presentation/chat-stream.ts` | 0911 | 修改 | G2, G3 | `src/ui/presentation/chat-stream.ts` |
| `src/ui/presentation/chat-surface-coordinator.ts` | 0911 | 拆分/迁入 | G3 | `src/ui/controller/controller-events.ts`；`src/ui/controller/controller.ts` |
| `src/ui/presentation/color-scheme.ts` | 0912 | 保留 | 无 | `src/ui/presentation/color-scheme.ts` |
| `src/ui/presentation/condition-presentation.ts` | 0900 | 修改 | G2 | `src/ui/presentation/condition-presentation.ts` |
| `src/ui/presentation/host-visual-intent.ts` | 0912 | 保留 | 无 | `src/ui/presentation/host-visual-intent.ts` |
| `src/ui/presentation/next-consumer-bindings.ts` | 0912 | 修改 | G1, G2 | `src/ui/presentation/next-consumer-bindings.ts` |
| `src/ui/presentation/next-control-forest.ts` | 0912 | 保留 | 无 | `src/ui/presentation/next-control-forest.ts` |
| `src/ui/presentation/next-control-index.ts` | 0912 | 保留 | 无 | `src/ui/presentation/next-control-index.ts` |
| `src/ui/presentation/next-control-refresh.ts` | 0912 | 保留 | 无 | `src/ui/presentation/next-control-refresh.ts` |
| `src/ui/presentation/next-control-relations.ts` | 0912 | 保留 | 无 | `src/ui/presentation/next-control-relations.ts` |
| `src/ui/presentation/next-native-follow.ts` | 0912 | 保留 | 无 | `src/ui/presentation/next-native-follow.ts` |
| `src/ui/presentation/next-render-plan.ts` | 0912 | 保留 | 无 | `src/ui/presentation/next-render-plan.ts` |
| `src/ui/presentation/next-selector-plan.ts` | 0909 | 保留 | 无 | `src/ui/presentation/next-selector-plan.ts` |
| `src/ui/presentation/next-surfaces.ts` | 0912 | 修改 | G2 | `src/ui/presentation/next-surfaces.ts` |
| `src/ui/presentation/next-theme-sheet.ts` | 0912 | 保留 | 无 | `src/ui/presentation/next-theme-sheet.ts` |
| `src/ui/presentation/next-theme-vars.ts` | 0912 | 保留 | 无 | `src/ui/presentation/next-theme-vars.ts` |
| `src/ui/presentation/next-visual-contracts.ts` | 0905 | 拆分/迁入 | G2 | `src/ui/components/world/next-visual-layers.ts` |
| `fd244af8:src/ui/presentation/operation-card-hover-overlay.ts` | 0957 | 保留 | 无 | `fd244af8:src/ui/presentation/operation-card-hover-overlay.ts` |
| `src/ui/presentation/operation-card-relation.ts` | 0957 | 保留 | 无 | `src/ui/presentation/operation-card-relation.ts` |
| `src/ui/presentation/outer-background.ts` | 0912 | 保留 | 无 | `src/ui/presentation/outer-background.ts` |
| `src/ui/presentation/presentation-config.ts` | 0912 | 保留 | 无 | `src/ui/presentation/presentation-config.ts` |
| `src/ui/presentation/presentation-service.ts` | 0912 | 修改 | G2 | `src/ui/presentation/presentation-service.ts` |
| `src/ui/presentation/presentation-targets.ts` | 0912 | 保留 | 无 | `src/ui/presentation/presentation-targets.ts` |
| `0e666f00:src/ui/presentation/selector-scene-background.ts` | 0909 | 保留 | 无 | `0e666f00:src/ui/presentation/selector-scene-background.ts` |
| `src/ui/presentation/selector-theme.ts` | 0909 | 修改 | G2, G5 | `src/ui/presentation/selector-theme.ts` |
| `src/ui/presentation/theme-cascade-service.ts` | 0912 | 保留 | 无 | `src/ui/presentation/theme-cascade-service.ts` |
| `src/ui/presentation/theme-layer-value.ts` | 0912 | 保留 | 无 | `src/ui/presentation/theme-layer-value.ts` |
| `src/ui/presentation/theme-palette.ts` | 0912 | 保留 | 无 | `src/ui/presentation/theme-palette.ts` |
| `src/ui/presentation/theme-tree.ts` | 0912 | 修改 | G5 | `src/ui/presentation/theme-tree.ts` |
| `src/ui/presentation/view-contracts.ts` | 0900 | 拆分/迁入 | G2 | `src/ui/presentation/background-service.ts`；`src/ui/presentation/presentation-service.ts` |
| `src/ui/presentation/view-format.ts` | 0900 | 拆分/迁入 | G2 | `src/ui/runtime/context.ts` |
| `src/ui/runtime-editor/action-bindings.ts` | 0925 | 拆分/迁入 | G4 | `src/ui/runtime-editor/actions.ts` |
| `src/ui/runtime-editor/actions.ts` | 0925 | 修改 | G3, G4, G8 | `src/ui/runtime-editor/actions.ts` |
| `src/ui/runtime-editor/codex-details/field-tree.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/codex-details/field-tree.ts` |
| `src/ui/runtime-editor/codex-details/index.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/codex-details/index.ts` |
| `src/ui/runtime-editor/codex-details/profiles.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/codex-details/profiles.ts` |
| `src/ui/runtime-editor/codex-details/render.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/codex-details/render.ts` |
| `src/ui/runtime-editor/codex-details/semantic.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/codex-details/semantic.ts` |
| `src/ui/runtime-editor/codex-details/types.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/codex-details/types.ts` |
| `src/ui/runtime-editor/codex/content-labels.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/codex/content-labels.ts` |
| `src/ui/runtime-editor/codex/dom-updates.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/codex/dom-updates.ts` |
| `src/ui/runtime-editor/codex/helpers.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/codex/helpers.ts` |
| `src/ui/runtime-editor/codex/index.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/codex/index.ts` |
| `src/ui/runtime-editor/codex/model.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/codex/model.ts` |
| `src/ui/runtime-editor/codex/reading-session.ts` | 0926 | 拆分/迁入 | G4 | `src/ui/runtime-editor/actions.ts` |
| `src/ui/runtime-editor/codex/state.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/codex/state.ts` |
| `src/ui/runtime-editor/codex/view.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/codex/view.ts` |
| `src/ui/runtime-editor/codex/workspace.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/codex/workspace.ts` |
| `src/ui/runtime-editor/collection-prototypes.ts` | 0925 | 保留 | 无 | `src/ui/runtime-editor/collection-prototypes.ts` |
| `src/ui/runtime-editor/collections.ts` | 0925 | 保留 | 无 | `src/ui/runtime-editor/collections.ts` |
| `src/ui/runtime-editor/condition-target-editors.ts` | 0925 | 保留 | 无 | `src/ui/runtime-editor/condition-target-editors.ts` |
| `src/ui/runtime-editor/create-world-area-edits.ts` | 0958 | 拆分/迁入 | G8 | `src/ui/runtime-editor/world-browser.ts` |
| `src/ui/runtime-editor/create-world-common-edits.ts` | 0958 | 拆分/迁入 | G8 | `src/ui/runtime-editor/world-browser.ts` |
| `src/ui/runtime-editor/create-world-definition-edits.ts` | 0958 | 拆分/迁入 | G8 | `src/ui/runtime-editor/world-browser.ts` |
| `src/ui/runtime-editor/create-world-spot-edits.ts` | 0958 | 拆分/迁入 | G8 | `src/ui/runtime-editor/world-browser.ts` |
| `src/ui/runtime-editor/debug.ts` | 0925 | 修改 | G2 | `src/ui/runtime-editor/debug.ts` |
| `src/ui/runtime-editor/definition-descriptor.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/definition-descriptor.ts` |
| `src/ui/runtime-editor/definition-diagnostics.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/definition-diagnostics.ts` |
| `src/ui/runtime-editor/dsl-editors.ts` | 0925 | 保留 | 无 | `src/ui/runtime-editor/dsl-editors.ts` |
| `src/ui/runtime-editor/form.ts` | 0925 | 保留 | 无 | `src/ui/runtime-editor/form.ts` |
| `src/ui/runtime-editor/index.ts` | 0925 | 保留 | 无 | `src/ui/runtime-editor/index.ts` |
| `src/ui/runtime-editor/launcher.ts` | 0925 | 修改 | G8 | `src/ui/runtime-editor/launcher.ts` |
| `src/ui/runtime-editor/pack-export.ts` | 0925 | 保留 | 无 | `src/ui/runtime-editor/pack-export.ts` |
| `src/ui/runtime-editor/persistence.ts` | 0925 | 保留 | 无 | `src/ui/runtime-editor/persistence.ts` |
| `src/ui/runtime-editor/recovery-tree.ts` | 0925 | 保留 | 无 | `src/ui/runtime-editor/recovery-tree.ts` |
| `src/ui/runtime-editor/reference-options.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/reference-options.ts` |
| `src/ui/runtime-editor/sections.ts` | 0925 | 保留 | 无 | `src/ui/runtime-editor/sections.ts` |
| `src/ui/runtime-editor/state.ts` | 0925 | 保留 | 无 | `src/ui/runtime-editor/state.ts` |
| `src/ui/runtime-editor/subdialog.ts` | 0925 | 保留 | 无 | `src/ui/runtime-editor/subdialog.ts` |
| `src/ui/runtime-editor/view.ts` | 0925 | 修改 | G2, G4 | `src/ui/runtime-editor/view.ts` |
| `src/ui/runtime-editor/working-area.ts` | 0926 | 修改 | G4 | `src/ui/runtime-editor/working-area.ts` |
| `src/ui/runtime-editor/working-spot-functions.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/working-spot-functions.ts` |
| `src/ui/runtime-editor/working-spot-payments.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/working-spot-payments.ts` |
| `src/ui/runtime-editor/working-world-reveal.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/working-world-reveal.ts` |
| `src/ui/runtime-editor/world-authoring-source.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/world-authoring-source.ts` |
| `src/ui/runtime-editor/world-browser-bindings.ts` | 0958 | 拆分/迁入 | G8 | `src/ui/runtime-editor/world-browser.ts` |
| `src/ui/runtime-editor/world-browser-provider.ts` | 0926 | 保留 | 无 | `src/ui/runtime-editor/world-browser-provider.ts` |
| `src/ui/runtime-editor/world-browser.ts` | 0926 | 修改 | G2, G4, G8 | `src/ui/runtime-editor/world-browser.ts` |
| `src/ui/runtime-editor/world-edit-model.ts` | 0958 | 拆分/迁入 | G8 | `src/ui/runtime-editor/world-browser.ts` |
| `src/ui/runtime-editor/world-edit-ports.ts` | 0958 | 拆分/迁入 | G8 | `src/ui/runtime-editor/world-browser.ts` |
| `src/ui/runtime-editor/world-form-bindings.ts` | 0925 | 拆分/迁入 | G4 | `src/ui/runtime-editor/actions.ts` |
| `src/ui/runtime/context-contracts.ts` | 0900 | 拆分/迁入 | G2 | `src/ui/runtime/context.ts` |
| `src/ui/runtime/context.ts` | 0900 | 修改 | G1, G2 | `src/ui/runtime/context.ts` |
| `src/ui/runtime/service-definitions.ts` | 0900 | 保留 | 无 | `src/ui/runtime/service-definitions.ts` |
| `src/ui/runtime/ui-host-registry.ts` | 0901 | 保留 | 无 | `src/ui/runtime/ui-host-registry.ts` |
| `src/ui/startup/player-startup.ts` | 0906 | 拆分/迁入 | G3 | `src/ui/main.ts` |
| `src/ui/startup/startup-content.ts` | 0906 | 保留 | 无 | `src/ui/startup/startup-content.ts` |
| `src/ui/startup/startup-phase.ts` | 0906 | 保留 | 无 | `src/ui/startup/startup-phase.ts` |
| `src/ui/story-editor/author-story-analysis-session.ts` | 0921 | 拆分/迁入 | G4 | `src/ui/story-editor/controller.ts` |
| `src/ui/story-editor/author-story-analysis.ts` | 0922 | 保留 | 无 | `src/ui/story-editor/author-story-analysis.ts` |
| `src/ui/story-editor/authoring-model.ts` | 0922 | 保留 | 无 | `src/ui/story-editor/authoring-model.ts` |
| `src/ui/story-editor/authoring-view.ts` | 0922 | 修改 | G4 | `src/ui/story-editor/authoring-view.ts` |
| `src/ui/story-editor/binding-contracts.ts` | 0920 | 拆分/迁入 | G4 | `src/ui/story-editor/controller.ts` |
| `src/ui/story-editor/binding-document.ts` | 0920 | 拆分/迁入 | G4 | `src/ui/story-editor/controller.ts` |
| `src/ui/story-editor/binding-inspector.ts` | 0920 | 拆分/迁入 | G4 | `src/ui/story-editor/controller.ts` |
| `src/ui/story-editor/binding-node-interactions.ts` | 0920 | 拆分/迁入 | G4 | `src/ui/story-editor/controller.ts` |
| `src/ui/story-editor/binding-preview-reference.ts` | 0920 | 拆分/迁入 | G4 | `src/ui/story-editor/controller.ts` |
| `src/ui/story-editor/card-gradient-dialog.ts` | 0920 | 保留 | 无 | `src/ui/story-editor/card-gradient-dialog.ts` |
| `src/ui/story-editor/catalog-dialog.ts` | 0920 | 修改 | G3, G6 | `src/ui/story-editor/catalog-dialog.ts` |
| `src/ui/story-editor/condition-fields.ts` | 0923 | 保留 | 无 | `src/ui/story-editor/condition-fields.ts` |
| `b6c1c13c:src/ui/story-editor/condition-leaf-editors.ts` | 0923 | 1056 清退 | 共享条件 | `src/ui/components/shared/conditions/tools.ts` |
| `b6c1c13c:src/ui/story-editor/condition-reference-navi.ts` | 0921 | 1056 清退 | 共享条件 | `src/ui/components/shared/conditions/reference.ts` |
| `b6c1c13c:src/ui/story-editor/condition-tree-dialog.ts` | 0920 | 1056 清退 | 共享条件 | `src/ui/components/shared/conditions/dialog.ts` |
| `b6c1c13c:src/ui/story-editor/condition-tree-model.ts` | 0923 | 1056 清退 | 共享条件 | `src/ui/components/shared/conditions/model.ts` |
| `src/ui/story-editor/controller.ts` | 0919 | 修改 | G2, G3, G4, G6, G8 | `src/ui/story-editor/controller.ts` |
| `src/ui/story-editor/directory-catalog-session.ts` | 0958 | 拆分/迁入 | G8 | `src/ui/story-editor/directory-management.ts` |
| `src/ui/story-editor/directory-design-draft.ts` | 0958 | 拆分/迁入 | G8 | `src/ui/story-editor/directory-management.ts` |
| `src/ui/story-editor/directory-explorer-rows.ts` | 0958 | 拆分/迁入 | G8 | `src/ui/story-editor/directory-management.ts` |
| `src/ui/story-editor/directory-instance.ts` | 0921 | 保留 | 无 | `src/ui/story-editor/directory-instance.ts` |
| `src/ui/story-editor/directory-management-state.ts` | 0921 | 保留 | 无 | `src/ui/story-editor/directory-management-state.ts` |
| `src/ui/story-editor/directory-management.ts` | 0921 | 修改 | G6, G8 | `src/ui/story-editor/directory-management.ts` |
| `src/ui/story-editor/directory-mount.ts` | 0921 | 拆分/迁入 | G4 | `src/ui/story-editor/controller.ts` |
| `src/ui/story-editor/directory-reference-projection.ts` | 0921 | 拆分/迁入 | G4 | `src/ui/story-editor/controller.ts` |
| `src/ui/story-editor/directory-status.ts` | 0921 | 修改 | G6 | `src/ui/story-editor/directory-status.ts` |
| `src/ui/story-editor/document-actions.ts` | 0920 | 保留 | 无 | `src/ui/story-editor/document-actions.ts` |
| `src/ui/story-editor/editor-dialog.ts` | 0920 | 保留 | 无 | `src/ui/story-editor/editor-dialog.ts` |
| `src/ui/story-editor/entry-activation.ts` | 0922 | 保留 | 无 | `src/ui/story-editor/entry-activation.ts` |
| `src/ui/story-editor/entry-field-seeds.ts` | 0922 | 拆分/迁入 | G4 | `src/ui/story-editor/authoring-view.ts`；`src/ui/story-editor/working-entry-outcomes.ts` |
| `src/ui/story-editor/flag-catalog-view.ts` | 0923 | 保留 | 无 | `src/ui/story-editor/flag-catalog-view.ts` |
| `src/ui/story-editor/flag-catalog.ts` | 0923 | 保留 | 无 | `src/ui/story-editor/flag-catalog.ts` |
| `src/ui/story-editor/flag-fields.ts` | 0923 | 保留 | 无 | `src/ui/story-editor/flag-fields.ts` |
| `src/ui/story-editor/flag-inspector.ts` | 0923 | 拆分/迁入 | G4 | `src/ui/story-editor/controller.ts` |
| `src/ui/story-editor/flag-table-binding.ts` | 0923 | 保留 | 无 | `src/ui/story-editor/flag-table-binding.ts` |
| `src/ui/story-editor/identity.ts` | 0921 | 保留 | 无 | `src/ui/story-editor/identity.ts` |
| `src/ui/story-editor/inline-text.ts` | 0922 | 保留 | 无 | `src/ui/story-editor/inline-text.ts` |
| `src/ui/story-editor/linked-story-attachment.ts` | 0921 | 保留 | 无 | `src/ui/story-editor/linked-story-attachment.ts` |
| `src/ui/story-editor/linked-story-combobox.ts` | 0921 | 保留 | 无 | `src/ui/story-editor/linked-story-combobox.ts` |
| `src/ui/story-editor/linked-story-navi.ts` | 0921 | 保留 | 无 | `src/ui/story-editor/linked-story-navi.ts` |
| `src/ui/story-editor/local-flag-navi.ts` | 0921 | 修改 | G4 | `src/ui/story-editor/local-flag-navi.ts` |
| `src/ui/story-editor/model.ts` | 0922 | 修改 | G6 | `src/ui/story-editor/model.ts` |
| `src/ui/story-editor/node-clipboard.ts` | 0922 | 保留 | 无 | `src/ui/story-editor/node-clipboard.ts` |
| `src/ui/story-editor/node-context-menu.ts` | 0920 | 保留 | 无 | `src/ui/story-editor/node-context-menu.ts` |
| `src/ui/story-editor/pack-source.ts` | 0919 | 保留 | 无 | `src/ui/story-editor/pack-source.ts` |
| `src/ui/story-editor/persistence.ts` | 0919 | 保留 | 无 | `src/ui/story-editor/persistence.ts` |
| `src/ui/story-editor/preview-session.ts` | 0923 | 拆分/迁入 | G4, G6 | `src/ui/story-editor/controller.ts` |
| `src/ui/story-editor/preview-view.ts` | 0924 | 修改 | G2 | `src/ui/story-editor/preview-view.ts` |
| `src/ui/story-editor/property-fields.ts` | 0923 | 修改 | G2 | `src/ui/story-editor/property-fields.ts` |
| `src/ui/story-editor/property-inspector.ts` | 0923 | 拆分/迁入 | G4 | `src/ui/story-editor/controller.ts` |
| `src/ui/story-editor/property-model.ts` | 0923 | 保留 | 无 | `src/ui/story-editor/property-model.ts` |
| `src/ui/story-editor/property-options.ts` | 0923 | 保留 | 无 | `src/ui/story-editor/property-options.ts` |
| `src/ui/story-editor/recovery-tree.ts` | 0922 | 保留 | 无 | `src/ui/story-editor/recovery-tree.ts` |
| `src/ui/story-editor/reference-navi.ts` | 0921 | 保留 | 无 | `src/ui/story-editor/reference-navi.ts` |
| `src/ui/story-editor/region-binding.ts` | 0920 | 拆分/迁入 | G4 | `src/ui/story-editor/controller.ts` |
| `src/ui/story-editor/relations-model.ts` | 0921 | 保留 | 无 | `src/ui/story-editor/relations-model.ts` |
| `src/ui/story-editor/relations-view.ts` | 0921 | 保留 | 无 | `src/ui/story-editor/relations-view.ts` |
| `src/ui/story-editor/required-flag-dropdown.ts` | 0923 | 保留 | 无 | `src/ui/story-editor/required-flag-dropdown.ts` |
| `src/ui/story-editor/scene-view.ts` | 0924 | 保留 | 无 | `src/ui/story-editor/scene-view.ts` |
| `src/ui/story-editor/sidebar-tree.ts` | 0921 | 修改 | G6 | `src/ui/story-editor/sidebar-tree.ts` |
| `src/ui/story-editor/source-session.ts` | 0919 | 拆分/迁入 | G4, G6 | `src/ui/story-editor/controller.ts` |
| `src/ui/story-editor/structured-value.ts` | 0923 | 保留 | 无 | `src/ui/story-editor/structured-value.ts` |
| `src/ui/story-editor/target-view.ts` | 0923 | 保留 | 无 | `src/ui/story-editor/target-view.ts` |
| `src/ui/story-editor/transfer-view.ts` | 0924 | 保留 | 无 | `src/ui/story-editor/transfer-view.ts` |
| `src/ui/story-editor/view.ts` | 0924 | 修改 | G2 | `src/ui/story-editor/view.ts` |
| `src/ui/story-editor/working-document-save-session.ts` | 0919 | 拆分/迁入 | G4 | `src/ui/story-editor/controller.ts` |
| `src/ui/story-editor/working-entry-commands.ts` | 0922 | 修改 | G4 | `src/ui/story-editor/working-entry-commands.ts` |
| `src/ui/story-editor/working-entry-fields.ts` | 0922 | 修改 | G4 | `src/ui/story-editor/working-entry-fields.ts` |
| `src/ui/story-editor/working-entry-outcomes.ts` | 0922 | 修改 | G4 | `src/ui/story-editor/working-entry-outcomes.ts` |
| `src/ui/story-editor/working-node-commands.ts` | 0922 | 拆分/迁入 | G4 | `src/ui/story-editor/controller.ts` |
| `src/ui/story-editor/working-pool-editor.ts` | 0922 | 修改 | G4 | `src/ui/story-editor/working-pool-editor.ts` |
| `src/ui/story-editor/workspace-session.ts` | 0919 | 保留 | 无 | `src/ui/story-editor/workspace-session.ts` |
| `fd244af8:src/ui/update/map-region-updates.ts` | 0908 | 拆分/迁入 | G3 | `src/ui/controller/controller.ts` |
| `src/ui/update/ui-behaviors.ts` | 0908 | 修改 | G3, G5 | `src/ui/update/ui-behaviors.ts` |
| `src/ui/update/ui-surface.ts` | 0908 | 修改 | G2 | `src/ui/update/ui-surface.ts` |
| `src/ui/update/ui-update-dispatcher.ts` | 0908 | 保留 | 无 | `src/ui/update/ui-update-dispatcher.ts` |
| `src/ui/update/ui-update-executor.ts` | 0908 | 拆分/迁入 | G3 | `src/ui/controller/controller.ts` |
| `src/ui/update/ui-update-types.ts` | 0908 | 保留 | 无 | `src/ui/update/ui-update-types.ts` |
| `src/ui/utilities/file-download.ts` | 0900 | 保留 | 无 | `src/ui/utilities/file-download.ts` |
| `src/ui/utilities/import-export.ts` | 0900 | 修改 | G2 | `src/ui/utilities/import-export.ts` |
| `src/ui/utilities/inventory-view.ts` | 0900 | 保留 | 无 | `src/ui/utilities/inventory-view.ts` |
| `src/ui/utilities/layer-css-safety.ts` | 0900 | 保留 | 无 | `src/ui/utilities/layer-css-safety.ts` |
| `src/ui/utilities/legacy-authoring.ts` | 0900 | 保留 | 无 | `src/ui/utilities/legacy-authoring.ts` |
| `src/ui/utilities/surface-styles.ts` | 0900 | 修改 | G2 | `src/ui/utilities/surface-styles.ts` |
| `src/ui/workspace/app-route.ts` | 0890 | 拆分/迁入 | G1 | `src/ui/components/shared/app-shell.ts` |
| `src/ui/workspace/area-map-camera.ts` | 0914 | 保留 | 无 | `src/ui/workspace/area-map-camera.ts` |
| `src/ui/workspace/area-map-controller.ts` | 0914 | 修改 | G2, G3 | `src/ui/workspace/area-map-controller.ts` |
| `src/ui/workspace/area-map-dom.ts` | 0914 | 修改 | G2 | `src/ui/workspace/area-map-dom.ts` |
| `src/ui/workspace/area-map-session.ts` | 0914 | 保留 | 无 | `src/ui/workspace/area-map-session.ts` |
| `src/ui/workspace/author-bookmarks.ts` | 0917 | 保留 | 无 | `src/ui/workspace/author-bookmarks.ts` |
| `src/ui/workspace/author-declaration-controls.ts` | 0918 | 修改 | G2 | `src/ui/workspace/author-declaration-controls.ts` |
| `src/ui/workspace/author-diagnostic-review.ts` | 0918 | 修改 | G2, G4, G8 | `src/ui/workspace/author-diagnostic-review.ts` |
| `src/ui/workspace/author-editor-history.ts` | 0918 | 保留 | 无 | `src/ui/workspace/author-editor-history.ts` |
| `src/ui/workspace/author-file-actions.ts` | 0918 | 拆分/迁入 | G4 | `src/ui/controller/controller.ts`；`src/ui/workspace/pack-working-definitions.ts`；`src/ui/workspace/pack-working-files.ts` |
| `src/ui/workspace/author-file-versions.ts` | 0918 | 修改 | G2 | `src/ui/workspace/author-file-versions.ts` |
| `src/ui/workspace/author-maintenance-tool.ts` | 0916 | 修改 | G4 | `src/ui/workspace/author-maintenance-tool.ts` |
| `src/ui/workspace/author-markdown-workbench.ts` | 0918 | 保留 | 无 | `src/ui/workspace/author-markdown-workbench.ts` |
| `src/ui/workspace/author-navi.ts` | 0917 | 保留 | 无 | `src/ui/workspace/author-navi.ts` |
| `src/ui/workspace/author-organization-controls.ts` | 0918 | 保留 | 无 | `src/ui/workspace/author-organization-controls.ts` |
| `src/ui/workspace/author-reference.ts` | 0917 | 保留 | 无 | `src/ui/workspace/author-reference.ts` |
| `src/ui/workspace/author-save-conflicts.ts` | 0918 | 保留 | 无 | `src/ui/workspace/author-save-conflicts.ts` |
| `src/ui/workspace/author-semantic-reference.ts` | 0917 | 修改 | G2 | `src/ui/workspace/author-semantic-reference.ts` |
| `src/ui/workspace/author-view-contracts.ts` | 0904 | 拆分/迁入 | G2 | `src/ui/workspace/author-declaration-controls.ts`；`src/ui/workspace/author-file-versions.ts` |
| `src/ui/workspace/author-view-save.ts` | 0918 | 保留 | 无 | `src/ui/workspace/author-view-save.ts` |
| `src/ui/workspace/author-workbench-close.ts` | 0918 | 保留 | 无 | `src/ui/workspace/author-workbench-close.ts` |
| `src/ui/workspace/browse-instance-manager.ts` | 0917 | 保留 | 无 | `src/ui/workspace/browse-instance-manager.ts` |
| `src/ui/workspace/column-actions.ts` | 0908 | 保留 | 无 | `src/ui/workspace/column-actions.ts` |
| `src/ui/workspace/datapack-actions.ts` | 0904 | 修改 | G2 | `src/ui/workspace/datapack-actions.ts` |
| `src/ui/workspace/datapack-explorer.ts` | 0904 | 保留 | 无 | `src/ui/workspace/datapack-explorer.ts` |
| `src/ui/workspace/datapack-management-view.ts` | 0904 | 修改 | G5 | `src/ui/workspace/datapack-management-view.ts` |
| `src/ui/workspace/datapack-workspace-state.ts` | 0904 | 保留 | 无 | `src/ui/workspace/datapack-workspace-state.ts` |
| `src/ui/workspace/definition-creation-feedback.ts` | 0918 | 保留 | 无 | `src/ui/workspace/definition-creation-feedback.ts` |
| `src/ui/workspace/editor-browse-instances.ts` | 0917 | 保留 | 无 | `src/ui/workspace/editor-browse-instances.ts` |
| `src/ui/workspace/editor-datapack-management.ts` | 0918 | 修改 | G2 | `src/ui/workspace/editor-datapack-management.ts` |
| `src/ui/workspace/editor-directory-scroll.ts` | 0917 | 保留 | 无 | `src/ui/workspace/editor-directory-scroll.ts` |
| `src/ui/workspace/editor-directory.ts` | 0917 | 保留 | 无 | `src/ui/workspace/editor-directory.ts` |
| `src/ui/workspace/editor-dom.ts` | 0916 | 保留 | 无 | `src/ui/workspace/editor-dom.ts` |
| `src/ui/workspace/editor-explorer-column.ts` | 0917 | 保留 | 无 | `src/ui/workspace/editor-explorer-column.ts` |
| `src/ui/workspace/editor-explorer-nodes.ts` | 0917 | 保留 | 无 | `src/ui/workspace/editor-explorer-nodes.ts` |
| `src/ui/workspace/editor-explorer-service.ts` | 0917 | 保留 | 无 | `src/ui/workspace/editor-explorer-service.ts` |
| `src/ui/workspace/editor-location-history.ts` | 0917 | 修改 | G4 | `src/ui/workspace/editor-location-history.ts` |
| `src/ui/workspace/editor-recovery-tree.ts` | 0918 | 保留 | 无 | `src/ui/workspace/editor-recovery-tree.ts` |
| `src/ui/workspace/editor-resource-request.ts` | 0918 | 保留 | 无 | `src/ui/workspace/editor-resource-request.ts` |
| `src/ui/workspace/editor-return.ts` | 0917 | 修改 | G2, G4 | `src/ui/workspace/editor-return.ts` |
| `src/ui/workspace/editor-review.ts` | 0918 | 保留 | 无 | `src/ui/workspace/editor-review.ts` |
| `src/ui/workspace/editor-ribbon.ts` | 0916 | 保留 | 无 | `src/ui/workspace/editor-ribbon.ts` |
| `src/ui/workspace/editor-static-directory.ts` | 0917 | 保留 | 无 | `src/ui/workspace/editor-static-directory.ts` |
| `src/ui/workspace/editor-workbench-host.ts` | 0916 | 拆分/迁入 | G4 | `src/ui/controller/controller.ts`；`src/ui/workspace/editor-workbench.ts` |
| `src/ui/workspace/editor-workbench.ts` | 0916 | 修改 | G2 | `src/ui/workspace/editor-workbench.ts` |
| `src/ui/workspace/editor-workspace-appearance.ts` | 0916 | 修改 | G2, G5 | `src/ui/workspace/editor-workspace-appearance.ts` |
| `src/ui/workspace/editor-workspace-frame.ts` | 0916 | 修改 | G2 | `src/ui/workspace/editor-workspace-frame.ts` |
| `src/ui/workspace/editor-workspace.ts` | 0916 | 修改 | G2 | `src/ui/workspace/editor-workspace.ts` |
| `src/ui/workspace/entity-document.ts` | 0926 | 修改 | G4 | `src/ui/workspace/entity-document.ts` |
| `src/ui/workspace/entity-routes.ts` | 0926 | 保留 | 无 | `src/ui/workspace/entity-routes.ts` |
| `src/ui/workspace/entity-settings.ts` | 0926 | 修改 | G4 | `src/ui/workspace/entity-settings.ts` |
| `src/ui/workspace/entity-sources.ts` | 0918 | 拆分/迁入 | G4, G8 | `src/ui/controller/controller.ts`；`src/ui/runtime-editor/actions.ts` |
| `src/ui/workspace/entity-workbench.ts` | 0926 | 修改 | G4 | `src/ui/workspace/entity-workbench.ts` |
| `src/ui/workspace/foreground-interaction.ts` | 0911 | 修改 | G2 | `src/ui/workspace/foreground-interaction.ts` |
| `src/ui/workspace/game-page-contracts.ts` | 0899 | 拆分/迁入 | G2 | `src/ui/workspace/game-page-renderers.ts` |
| `src/ui/workspace/game-page-policy.ts` | 0899 | 拆分/迁入 | G2 | `src/ui/workspace/game-page-renderers.ts` |
| `01c39b68:src/ui/workspace/game-page-preference.ts` | 0899 | 拆分/迁入 | G2 | `src/ui/workspace/game-page-renderers.ts` |
| `src/ui/workspace/game-page-renderers.ts` | 0899 | 修改 | G2 | `src/ui/workspace/game-page-renderers.ts` |
| `src/ui/workspace/game-page-theme.ts` | 0912 | 修改 | G5 | `src/ui/workspace/game-page-theme.ts` |
| `src/ui/workspace/map-dom-updates.ts` | 0957 | 保留 | 无 | `src/ui/workspace/map-dom-updates.ts` |
| `fd244af8:src/ui/workspace/map-relation-interaction.ts` | 0957 | 修改 | G7 | `fd244af8:src/ui/workspace/map-relation-interaction.ts` |
| `fd244af8:src/ui/workspace/map-relation-presentation.ts` | 0957 | 保留 | 无 | `fd244af8:src/ui/workspace/map-relation-presentation.ts` |
| `src/ui/workspace/next-area-refresh.ts` | 0914 | 修改 | G2 | `src/ui/workspace/next-area-refresh.ts` |
| `src/ui/workspace/next-area-visual.ts` | 0914 | 保留 | 无 | `src/ui/workspace/next-area-visual.ts` |
| `src/ui/workspace/next-page-appearance.ts` | 0912 | 拆分/迁入 | G3 | `src/ui/controller/controller-theme.ts`；`src/ui/controller/controller.ts` |
| `src/ui/workspace/next-page-host.ts` | 0910 | 修改 | G2, G3 | `src/ui/workspace/next-page-host.ts` |
| `src/ui/workspace/next-play-motion.ts` | 0910 | 保留 | 无 | `src/ui/workspace/next-play-motion.ts` |
| `src/ui/workspace/next-play-scene-contract.ts` | 0899 | 拆分/迁入 | G2 | `src/ui/workspace/next-play-scene.ts` |
| `src/ui/workspace/next-play-scene.ts` | 0910 | 修改 | G2 | `src/ui/workspace/next-play-scene.ts` |
| `src/ui/workspace/next-region-patch.ts` | 0910 | 修改 | G2 | `src/ui/workspace/next-region-patch.ts` |
| `src/ui/workspace/next-scroll.ts` | 0911 | 修改 | G5 | `src/ui/workspace/next-scroll.ts` |
| `src/ui/workspace/next-visual-layer-paint.ts` | 0912 | 保留 | 无 | `src/ui/workspace/next-visual-layer-paint.ts` |
| `src/ui/workspace/pack-work-state.ts` | 0918 | 保留 | 无 | `src/ui/workspace/pack-work-state.ts` |
| `src/ui/workspace/pack-working-definitions.ts` | 0918 | 修改 | G4, G8 | `src/ui/workspace/pack-working-definitions.ts` |
| `src/ui/workspace/pack-working-files.ts` | 0918 | 修改 | G2, G4, G8 | `src/ui/workspace/pack-working-files.ts` |
| `src/ui/workspace/page-local-state.ts` | 0898 | 拆分/迁入 | G2 | `src/ui/components/character/next-gacha-page.ts`；`src/ui/components/settings/next-settings-page.ts`；`src/ui/components/shared/app-shell.ts` |
| `src/ui/workspace/page-mount-transaction.ts` | 0910 | 拆分/迁入 | G3 | `src/ui/controller/controller.ts` |
| `src/ui/workspace/panel-state.ts` | 0898 | 拆分/迁入 | G2 | `src/ui/components/shared/app-shell.ts` |
| `src/ui/workspace/player-region-refresh.ts` | 0914 | 拆分/迁入 | G3 | `src/ui/controller/controller.ts` |
| `src/ui/workspace/retained-page-projection.ts` | 0910 | 拆分/迁入 | G3 | `src/ui/controller/controller.ts` |
| `src/ui/workspace/runtime-pack-source.ts` | 0918 | 保留 | 无 | `src/ui/workspace/runtime-pack-source.ts` |
| `src/ui/workspace/single-tree.ts` | 0917 | 保留 | 无 | `src/ui/workspace/single-tree.ts` |
| `src/ui/workspace/story-presentation-session.ts` | 0903 | 修改 | G2 | `src/ui/workspace/story-presentation-session.ts` |
| `src/ui/workspace/story-search.ts` | 0917 | 保留 | 无 | `src/ui/workspace/story-search.ts` |
| `src/ui/workspace/system-page-state.ts` | 0915 | 拆分/迁入 | G3 | `src/ui/controller/controller.ts` |
| `src/ui/workspace/working-list-controls.ts` | 0918 | 保留 | 无 | `src/ui/workspace/working-list-controls.ts` |
| `src/ui/workspace/workspace-columns.ts` | 0908 | 修改 | G2 | `src/ui/workspace/workspace-columns.ts` |
| `src/ui/workspace/workspace-frame-contracts.ts` | 0899 | 拆分/迁入 | G2 | `src/ui/components/shared/workspace-frame.ts` |
| `src/ui/workspace/workspace-navigation.ts` | 0909 | 拆分/迁入 | G3 | `src/ui/controller/controller.ts` |
| `src/ui/workspace/workspace-renderer.ts` | 0910 | 修改 | G2 | `src/ui/workspace/workspace-renderer.ts` |
| `src/ui/workspace/workspace-router.ts` | 0909 | 保留 | 无 | `src/ui/workspace/workspace-router.ts` |
| `src/ui/workspace/workspace-state.ts` | 0898 | 拆分/迁入 | G2 | `src/ui/components/shared/app-shell.ts` |
| `src/vite-env.d.ts` | 0959 | 保留 | 无 | `src/vite-env.d.ts` |
| `tests/data/area-map/area-map-pack.test.ts` | 0936 | 保留 | 无 | `tests/data/area-map/area-map-pack.test.ts` |
| `tests/data/datapack/pack-parser.test.ts` | 0934 | 保留 | 无 | `tests/data/datapack/pack-parser.test.ts` |
| `tests/data/datapack/registry-validation-order.test.ts` | 0896 | 新增验证 | G1 | 新验证，无旧实现 |
| `tests/engine/effects/engine-witness.test.ts` | 0894 | 保留 | 无 | `tests/engine/effects/engine-witness.test.ts` |
| `tests/engine/effects/frame-yields.test.ts` | 0894 | 新增验证 | G1 | 新验证，无旧实现 |
| `tests/engine/effects/frames-runtime.test.ts` | 0894 | 保留 | 无 | `tests/engine/effects/frames-runtime.test.ts` |
| `tests/engine/effects/hosted-frame.test.ts` | 0894 | 保留 | 无 | `tests/engine/effects/hosted-frame.test.ts` |
| `tests/engine/effects/owned-affectors-runtime.test.ts` | 0894 | 保留 | 无 | `tests/engine/effects/owned-affectors-runtime.test.ts` |
| `tests/engine/effects/source-contributions.test.ts` | 0894 | 保留 | 无 | `tests/engine/effects/source-contributions.test.ts` |
| `tests/engine/effects/spot-timed-command.test.ts` | 0937 | 保留 | 无 | `tests/engine/effects/spot-timed-command.test.ts` |
| `tests/engine/effects/timed-affectors.test.ts` | 0894 | 保留 | 无 | `tests/engine/effects/timed-affectors.test.ts` |
| `tests/engine/effects/timed-grant-binding.test.ts` | 0894 | 保留 | 无 | `tests/engine/effects/timed-grant-binding.test.ts` |
| `tests/engine/effects/trigger-snapshots.test.ts` | 0894 | 保留 | 无 | `tests/engine/effects/trigger-snapshots.test.ts` |
| `tests/engine/effects/watch-rollback.test.ts` | 0894 | 保留 | 无 | `tests/engine/effects/watch-rollback.test.ts` |
| `tests/engine/expression/read-evaluation.test.ts` | 0893 | 新增验证 | G1 | 新验证，无旧实现 |
| `tests/engine/progression/global-enhancement.test.ts` | 0938 | 保留 | 无 | `tests/engine/progression/global-enhancement.test.ts` |
| `tests/engine/story/story-test-fixtures.ts` | 0961 | 保留 | 无 | `tests/engine/story/story-test-fixtures.ts` |
| `tests/engine/theme-next/color.test.ts` | 0895 | 保留 | 无 | `tests/engine/theme-next/color.test.ts` |
| `tests/engine/theme-next/foreground.test.ts` | 0895 | 保留 | 无 | `tests/engine/theme-next/foreground.test.ts` |
| `tests/engine/theme-next/palette-document.test.ts` | 0895 | 保留 | 无 | `tests/engine/theme-next/palette-document.test.ts` |
| `tests/engine/theme-next/scheme.test.ts` | 0895 | 保留 | 无 | `tests/engine/theme-next/scheme.test.ts` |
| `tests/engine/theme-next/scope-document.test.ts` | 0895 | 保留 | 无 | `tests/engine/theme-next/scope-document.test.ts` |
| `tests/engine/theme/next-source.test.ts` | 0895 | 修改 | G5 | `tests/engine/theme/next-source.test.ts` |
| `tests/engine/theme/next.test.ts` | 0895 | 保留 | 无 | `tests/engine/theme/next.test.ts` |
| `tests/engine/theme/user-theme-service.test.ts` | 0895 | 保留 | 无 | `tests/engine/theme/user-theme-service.test.ts` |
| `tests/engine/world/init-global-lifecycle.test.ts` | 0936 | 保留 | 无 | `tests/engine/world/init-global-lifecycle.test.ts` |
| `tests/engineering-modularization/adoption-atomicity.test.ts` | 0930 | 修改 | G6 | `tests/engineering-modularization/adoption-atomicity.test.ts` |
| `tests/engineering-modularization/adoption-indexeddb.test.ts` | 0930 | 保留 | 无 | `tests/engineering-modularization/adoption-indexeddb.test.ts` |
| `tests/engineering-modularization/area-travel-commit.test.ts` | 0936 | 修改 | G5 | `tests/engineering-modularization/area-travel-commit.test.ts` |
| `tests/engineering-modularization/author-action-receipt.test.ts` | 0918 | 保留 | 无 | `tests/engineering-modularization/author-action-receipt.test.ts` |
| `tests/engineering-modularization/author-bookmarks.test.ts` | 0917 | 保留 | 无 | `tests/engineering-modularization/author-bookmarks.test.ts` |
| `tests/engineering-modularization/author-content-session.test.ts` | 0935 | 保留 | 无 | `tests/engineering-modularization/author-content-session.test.ts` |
| `tests/engineering-modularization/author-content-sources.test.ts` | 0935 | 保留 | 无 | `tests/engineering-modularization/author-content-sources.test.ts` |
| `tests/engineering-modularization/author-device-preset.test.ts` | 0961 | 保留 | 无 | `tests/engineering-modularization/author-device-preset.test.ts` |
| `tests/engineering-modularization/author-editor-history.test.ts` | 0918 | 保留 | 无 | `tests/engineering-modularization/author-editor-history.test.ts` |
| `tests/engineering-modularization/author-integrated-buttons.test.ts` | 0916 | 修改 | G4, G8 | `tests/engineering-modularization/author-integrated-buttons.test.ts` |
| `tests/engineering-modularization/author-linked-story-navi.test.ts` | 0921 | 保留 | 无 | `tests/engineering-modularization/author-linked-story-navi.test.ts` |
| `tests/engineering-modularization/author-navi.test.ts` | 0917 | 保留 | 无 | `tests/engineering-modularization/author-navi.test.ts` |
| `tests/engineering-modularization/author-pack-indexeddb.test.ts` | 0933 | 修改 | G2, G4, G8 | `tests/engineering-modularization/author-pack-indexeddb.test.ts` |
| `tests/engineering-modularization/author-preview-run-storage.test.ts` | 0924 | 保留 | 无 | `tests/engineering-modularization/author-preview-run-storage.test.ts` |
| `tests/engineering-modularization/author-receipt-native.test.ts` | 0918 | 保留 | 无 | `tests/engineering-modularization/author-receipt-native.test.ts` |
| `tests/engineering-modularization/author-required-creation.test.ts` | 0923 | 保留 | 无 | `tests/engineering-modularization/author-required-creation.test.ts` |
| `tests/engineering-modularization/author-roundtrip.test.ts` | 0935 | 保留 | 无 | `tests/engineering-modularization/author-roundtrip.test.ts` |
| `tests/engineering-modularization/author-story-effective-relations-ui.test.ts` | 0941 | 保留 | 无 | `tests/engineering-modularization/author-story-effective-relations-ui.test.ts` |
| `tests/engineering-modularization/author-story-effective-relations.test.ts` | 0941 | 保留 | 无 | `tests/engineering-modularization/author-story-effective-relations.test.ts` |
| `tests/engineering-modularization/author-story-view-save.test.ts` | 0919 | 保留 | 无 | `tests/engineering-modularization/author-story-view-save.test.ts` |
| `tests/engineering-modularization/author-version-provider-targets.test.ts` | 0918 | 保留 | 无 | `tests/engineering-modularization/author-version-provider-targets.test.ts` |
| `tests/engineering-modularization/author-version-readiness-probe.test.ts` | 0918 | 保留 | 无 | `tests/engineering-modularization/author-version-readiness-probe.test.ts` |
| `tests/engineering-modularization/author-view-save.test.ts` | 0918 | 保留 | 无 | `tests/engineering-modularization/author-view-save.test.ts` |
| `tests/engineering-modularization/author-world-entity-sources.test.ts` | 0926 | 修改 | G4, G8 | `tests/engineering-modularization/author-world-entity-sources.test.ts` |
| `tests/engineering-modularization/authoring-current-format.test.ts` | 0935 | 保留 | 无 | `tests/engineering-modularization/authoring-current-format.test.ts` |
| `tests/engineering-modularization/authoring-legacy-writes.test.ts` | 0935 | 保留 | 无 | `tests/engineering-modularization/authoring-legacy-writes.test.ts` |
| `tests/engineering-modularization/authoring-project-index.test.ts` | 0935 | 保留 | 无 | `tests/engineering-modularization/authoring-project-index.test.ts` |
| `tests/engineering-modularization/boot-v4-recovery.test.ts` | 0931 | 保留 | 无 | `tests/engineering-modularization/boot-v4-recovery.test.ts` |
| `tests/engineering-modularization/character-global-statistics.test.ts` | 0938 | 修改 | G5 | `tests/engineering-modularization/character-global-statistics.test.ts` |
| `tests/engineering-modularization/chat-surface-owner.test.ts` | 0911 | 新增验证 | G3 | 新验证，无旧实现 |
| `tests/engineering-modularization/command-affector-integration.test.ts` | 0932 | 保留 | 无 | `tests/engineering-modularization/command-affector-integration.test.ts` |
| `tests/engineering-modularization/command-commit.test.ts` | 0932 | 保留 | 无 | `tests/engineering-modularization/command-commit.test.ts` |
| `tests/engineering-modularization/command-notifications.test.ts` | 0932 | 保留 | 无 | `tests/engineering-modularization/command-notifications.test.ts` |
| `tests/engineering-modularization/commerce-action-ports.test.ts` | 0902 | 新增验证 | G2 | 新验证，无旧实现 |
| `tests/engineering-modularization/commerce-receipt-feedback.test.ts` | 0937 | 保留 | 无 | `tests/engineering-modularization/commerce-receipt-feedback.test.ts` |
| `tests/engineering-modularization/content-incremental.test.ts` | 0934 | 保留 | 无 | `tests/engineering-modularization/content-incremental.test.ts` |
| `tests/engineering-modularization/content-link.test.ts` | 0935 | 保留 | 无 | `tests/engineering-modularization/content-link.test.ts` |
| `tests/engineering-modularization/content-project-input.test.ts` | 0934 | 保留 | 无 | `tests/engineering-modularization/content-project-input.test.ts` |
| `tests/engineering-modularization/content-query.test.ts` | 0935 | 保留 | 无 | `tests/engineering-modularization/content-query.test.ts` |
| `tests/engineering-modularization/content-source.test.ts` | 0935 | 保留 | 无 | `tests/engineering-modularization/content-source.test.ts` |
| `tests/engineering-modularization/current-base-export.test.ts` | 0934 | 保留 | 无 | `tests/engineering-modularization/current-base-export.test.ts` |
| `fd244af8:tests/engineering-modularization/current-operation-authoring.test.ts` | 0925 | 保留 | 无 | `fd244af8:tests/engineering-modularization/current-operation-authoring.test.ts` |
| `tests/engineering-modularization/current-project-layout.test.ts` | 0934 | 保留 | 无 | `tests/engineering-modularization/current-project-layout.test.ts` |
| `tests/engineering-modularization/current-schema.test.ts` | 0934 | 保留 | 无 | `tests/engineering-modularization/current-schema.test.ts` |
| `tests/engineering-modularization/declared-project.test.ts` | 0934 | 保留 | 无 | `tests/engineering-modularization/declared-project.test.ts` |
| `tests/engineering-modularization/economy-unit-planners.test.ts` | 0937 | 新增验证 | G5 | 新验证，无旧实现 |
| `tests/engineering-modularization/engine-0567-checkpoint.test.ts` | 0931 | 保留 | 无 | `tests/engineering-modularization/engine-0567-checkpoint.test.ts` |
| `tests/engineering-modularization/engine-0567-domain-restore.test.ts` | 0931 | 保留 | 无 | `tests/engineering-modularization/engine-0567-domain-restore.test.ts` |
| `tests/engineering-modularization/engine-0567-player-facts.test.ts` | 0931 | 保留 | 无 | `tests/engineering-modularization/engine-0567-player-facts.test.ts` |
| `tests/engineering-modularization/engine-0567-product-checkpoint.test.ts` | 0931 | 保留 | 无 | `tests/engineering-modularization/engine-0567-product-checkpoint.test.ts` |
| `tests/engineering-modularization/engine-0567-session-bindings.test.ts` | 0931 | 保留 | 无 | `tests/engineering-modularization/engine-0567-session-bindings.test.ts` |
| `tests/engineering-modularization/engine-profile-fixture.ts` | 0961 | 保留 | 无 | `tests/engineering-modularization/engine-profile-fixture.ts` |
| `tests/engineering-modularization/engine-profile-meter.ts` | 0961 | 保留 | 无 | `tests/engineering-modularization/engine-profile-meter.ts` |
| `tests/engineering-modularization/engine-profile.test.ts` | 0961 | 保留 | 无 | `tests/engineering-modularization/engine-profile.test.ts` |
| `tests/engineering-modularization/engine-vertical/fixture.test.ts` | 0961 | 保留 | 无 | `tests/engineering-modularization/engine-vertical/fixture.test.ts` |
| `tests/engineering-modularization/engine-vertical/fixture.ts` | 0961 | 保留 | 无 | `tests/engineering-modularization/engine-vertical/fixture.ts` |
| `tests/engineering-modularization/engine-vertical/ownership.test.ts` | 0961 | 修改 | G1 | `tests/engineering-modularization/engine-vertical/ownership.test.ts` |
| `tests/engineering-modularization/engine-vertical/product.test.ts` | 0961 | 保留 | 无 | `tests/engineering-modularization/engine-vertical/product.test.ts` |
| `tests/engineering-modularization/entity-document.test.ts` | 0926 | 保留 | 无 | `tests/engineering-modularization/entity-document.test.ts` |
| `tests/engineering-modularization/entity-files.test.ts` | 0926 | 保留 | 无 | `tests/engineering-modularization/entity-files.test.ts` |
| `tests/engineering-modularization/entity-panel.test.ts` | 0926 | 保留 | 无 | `tests/engineering-modularization/entity-panel.test.ts` |
| `tests/engineering-modularization/entity-routes.test.ts` | 0926 | 保留 | 无 | `tests/engineering-modularization/entity-routes.test.ts` |
| `tests/engineering-modularization/entity-settings.test.ts` | 0926 | 保留 | 无 | `tests/engineering-modularization/entity-settings.test.ts` |
| `tests/engineering-modularization/formal-init-transaction.test.ts` | 0936 | 保留 | 无 | `tests/engineering-modularization/formal-init-transaction.test.ts` |
| `tests/engineering-modularization/gacha-settlement.test.ts` | 0937 | 修改 | G5 | `tests/engineering-modularization/gacha-settlement.test.ts` |
| `tests/engineering-modularization/game-instance-composition.test.ts` | 0928 | 新增验证 | G5 | 新验证，无旧实现 |
| `tests/engineering-modularization/game-num-invalidation.test.ts` | 0891 | 修改 | G1 | `tests/engineering-modularization/game-num-invalidation.test.ts` |
| `tests/engineering-modularization/gameplay-b-ui-plans.test.ts` | 0957 | 新增验证 | G7 | 新验证，无旧实现 |
| `tests/engineering-modularization/incremental-assertions.ts` | 0934 | 保留 | 无 | `tests/engineering-modularization/incremental-assertions.ts` |
| `tests/engineering-modularization/init-run-offline-window.test.ts` | 0937 | 保留 | 无 | `tests/engineering-modularization/init-run-offline-window.test.ts` |
| `tests/engineering-modularization/instance-handover.test.ts` | 0930 | 保留 | 无 | `tests/engineering-modularization/instance-handover.test.ts` |
| `fd244af8:tests/engineering-modularization/map-ag1-phase-golden.test.ts` | 0948 | 新增验证 | G7 | 新验证，无旧实现 |
| `fd244af8:tests/engineering-modularization/map-author-validation.test.ts` | 0947 | 新增验证 | G7 | 新验证，无旧实现 |
| `fd244af8:tests/engineering-modularization/map-effect-phases-golden.test.ts` | 0949 | 新增验证 | G7 | 新验证，无旧实现 |
| `fd244af8:tests/engineering-modularization/map-grouped-phase.test.ts` | 0949 | 新增验证 | G7 | 新验证，无旧实现 |
| `fd244af8:tests/engineering-modularization/map-restore-receipt-golden.test.ts` | 0950 | 新增验证 | G7 | 新验证，无旧实现 |
| `fd244af8:tests/engineering-modularization/map-step.test.ts` | 0952 | 修改 | G7 | `fd244af8:tests/engineering-modularization/map-step.test.ts` |
| `tests/engineering-modularization/next-records-browser-state.test.ts` | 0915 | 修改 | G2 | `tests/engineering-modularization/next-records-browser-state.test.ts` |
| `tests/engineering-modularization/next-story-workspace-directory.test.ts` | 0915 | 保留 | 无 | `tests/engineering-modularization/next-story-workspace-directory.test.ts` |
| `tests/engineering-modularization/offline-compression.test.ts` | 0937 | 保留 | 无 | `tests/engineering-modularization/offline-compression.test.ts` |
| `tests/engineering-modularization/offline-feedback.test.ts` | 0937 | 保留 | 无 | `tests/engineering-modularization/offline-feedback.test.ts` |
| `tests/engineering-modularization/offline-settlement.test.ts` | 0937 | 保留 | 无 | `tests/engineering-modularization/offline-settlement.test.ts` |
| `fd244af8:tests/engineering-modularization/operation-boundary.test.ts` | 0953 | 新增验证 | G7 | 新验证，无旧实现 |
| `fd244af8:tests/engineering-modularization/operation-step.test.ts` | 0955 | 修改 | G7 | `fd244af8:tests/engineering-modularization/operation-step.test.ts` |
| `tests/engineering-modularization/pack-maintenance-entry.test.ts` | 0916 | 保留 | 无 | `tests/engineering-modularization/pack-maintenance-entry.test.ts` |
| `tests/engineering-modularization/package-storage-capability.test.ts` | 0933 | 新增验证 | G5 | 新验证，无旧实现 |
| `tests/engineering-modularization/passive-story-rng.test.ts` | 0940 | 保留 | 无 | `tests/engineering-modularization/passive-story-rng.test.ts` |
| `tests/engineering-modularization/payment-authorization.test.ts` | 0937 | 保留 | 无 | `tests/engineering-modularization/payment-authorization.test.ts` |
| `tests/engineering-modularization/prepared-content.test.ts` | 0934 | 保留 | 无 | `tests/engineering-modularization/prepared-content.test.ts` |
| `tests/engineering-modularization/r1-regressions-adoption-failures.test.ts` | 0930 | 保留 | 无 | `tests/engineering-modularization/r1-regressions-adoption-failures.test.ts` |
| `tests/engineering-modularization/r1-regressions-document-lifecycle.test.ts` | 0918 | 保留 | 无 | `tests/engineering-modularization/r1-regressions-document-lifecycle.test.ts` |
| `tests/engineering-modularization/r1-regressions-entry-pool.test.ts` | 0940 | 保留 | 无 | `tests/engineering-modularization/r1-regressions-entry-pool.test.ts` |
| `tests/engineering-modularization/r1-regressions-file-persistence.test.ts` | 0933 | 修改 | G4, G8 | `tests/engineering-modularization/r1-regressions-file-persistence.test.ts` |
| `tests/engineering-modularization/r1-regressions-fixture.ts` | 0961 | 保留 | 无 | `tests/engineering-modularization/r1-regressions-fixture.ts` |
| `tests/engineering-modularization/r1-regressions-layout-recovery.test.ts` | 0917 | 保留 | 无 | `tests/engineering-modularization/r1-regressions-layout-recovery.test.ts` |
| `tests/engineering-modularization/r1-regressions-pack-recovery.test.ts` | 0933 | 保留 | 无 | `tests/engineering-modularization/r1-regressions-pack-recovery.test.ts` |
| `tests/engineering-modularization/r1-regressions-story-forms.test.ts` | 0919 | 保留 | 无 | `tests/engineering-modularization/r1-regressions-story-forms.test.ts` |
| `tests/engineering-modularization/r1-regressions-working-declarations.test.ts` | 0961 | 修改 | G4, G8 | `tests/engineering-modularization/r1-regressions-working-declarations.test.ts` |
| `tests/engineering-modularization/r1-regressions-world-forms.test.ts` | 0926 | 保留 | 无 | `tests/engineering-modularization/r1-regressions-world-forms.test.ts` |
| `tests/engineering-modularization/records-update-wave.test.ts` | 0908 | 修改 | G2 | `tests/engineering-modularization/records-update-wave.test.ts` |
| `tests/engineering-modularization/resource-wallet-settlement.test.ts` | 0937 | 保留 | 无 | `tests/engineering-modularization/resource-wallet-settlement.test.ts` |
| `tests/engineering-modularization/retired-facility-manager.test.ts` | 0937 | 修改 | G6 | `tests/engineering-modularization/retired-facility-manager.test.ts` |
| `tests/engineering-modularization/review-area-arrival.test.ts` | 0936 | 保留 | 无 | `tests/engineering-modularization/review-area-arrival.test.ts` |
| `tests/engineering-modularization/review-direct-effects.test.ts` | 0894 | 保留 | 无 | `tests/engineering-modularization/review-direct-effects.test.ts` |
| `tests/engineering-modularization/runtime-commit-observation.test.ts` | 0932 | 保留 | 无 | `tests/engineering-modularization/runtime-commit-observation.test.ts` |
| `tests/engineering-modularization/runtime-ownership-cleanup.test.ts` | 0929 | 新增验证 | G5 | 新验证，无旧实现 |
| `tests/engineering-modularization/runtime-ui-ports.test.ts` | 0927 | 保留 | 无 | `tests/engineering-modularization/runtime-ui-ports.test.ts` |
| `tests/engineering-modularization/shop-init-settlement.test.ts` | 0937 | 保留 | 无 | `tests/engineering-modularization/shop-init-settlement.test.ts` |
| `tests/engineering-modularization/spot-growth-fixture.ts` | 0937 | 保留 | 无 | `tests/engineering-modularization/spot-growth-fixture.ts` |
| `tests/engineering-modularization/spot-growth-preview.test.ts` | 0937 | 保留 | 无 | `tests/engineering-modularization/spot-growth-preview.test.ts` |
| `tests/engineering-modularization/spot-growth.test.ts` | 0937 | 保留 | 无 | `tests/engineering-modularization/spot-growth.test.ts` |
| `tests/engineering-modularization/spot-payment-intent.test.ts` | 0937 | 保留 | 无 | `tests/engineering-modularization/spot-payment-intent.test.ts` |
| `tests/engineering-modularization/spot-tag-authority.test.ts` | 0937 | 保留 | 无 | `tests/engineering-modularization/spot-tag-authority.test.ts` |
| `tests/engineering-modularization/star-settlement.test.ts` | 0938 | 保留 | 无 | `tests/engineering-modularization/star-settlement.test.ts` |
| `tests/engineering-modularization/step-retry.test.ts` | 0932 | 保留 | 无 | `tests/engineering-modularization/step-retry.test.ts` |
| `tests/engineering-modularization/story-arrival-follow-up.test.ts` | 0941 | 保留 | 无 | `tests/engineering-modularization/story-arrival-follow-up.test.ts` |
| `tests/engineering-modularization/story-completion.test.ts` | 0944 | 修改 | G6 | `tests/engineering-modularization/story-completion.test.ts` |
| `tests/engineering-modularization/story-directory-mount.test.ts` | 0921 | 新增验证 | G4 | 新验证，无旧实现 |
| `tests/engineering-modularization/story-editor-command-plans.test.ts` | 0922 | 新增验证 | G4 | 新验证，无旧实现 |
| `tests/engineering-modularization/story-effect-handoff.test.ts` | 0941 | 修改 | G6 | `tests/engineering-modularization/story-effect-handoff.test.ts` |
| `tests/engineering-modularization/story-effect-pump.test.ts` | 0941 | 修改 | G6 | `tests/engineering-modularization/story-effect-pump.test.ts` |
| `tests/engineering-modularization/story-entry-eligibility.test.ts` | 0940 | 新增验证 | G6 | 新验证，无旧实现 |
| `tests/engineering-modularization/story-isolated-preview.test.ts` | 0946 | 新增验证 | G6 | 新验证，无旧实现 |
| `tests/engineering-modularization/story-lifecycle-identity.test.ts` | 0942 | 新增验证 | G6 | 新验证，无旧实现 |
| `tests/engineering-modularization/story-presentation-session.test.ts` | 0903 | 修改 | G2 | `tests/engineering-modularization/story-presentation-session.test.ts` |
| `tests/engineering-modularization/story-press-resume.test.ts` | 0945 | 修改 | G6 | `tests/engineering-modularization/story-press-resume.test.ts` |
| `tests/engineering-modularization/story-preview-inspector-ownership.test.ts` | 0923 | 新增验证 | G4 | 新验证，无旧实现 |
| `tests/engineering-modularization/story-projection-golden.test.ts` | 0958 | 新增验证 | G8 | 新验证，无旧实现 |
| `tests/engineering-modularization/story-recovery-golden.test.ts` | 0945 | 新增验证 | G6 | 新验证，无旧实现 |
| `tests/engineering-modularization/story-source-session.test.ts` | 0919 | 新增验证 | G4 | 新验证，无旧实现 |
| `tests/engineering-modularization/theme-author-working-file.test.ts` | 0912 | 保留 | 无 | `tests/engineering-modularization/theme-author-working-file.test.ts` |
| `tests/engineering-modularization/workbench-registration.test.ts` | 0916 | 保留 | 无 | `tests/engineering-modularization/workbench-registration.test.ts` |
| `tests/engineering-modularization/working-content-query.test.ts` | 0935 | 保留 | 无 | `tests/engineering-modularization/working-content-query.test.ts` |
| `tests/setup.ts` | 0961 | 保留 | 无 | `tests/setup.ts` |
| `tests/tooling/architecture-atlas.test.ts` | 0889 | 新增验证 | G1 | 新验证，无旧实现 |
| `tests/tooling/archive-docs.test.ts` | 0959 | 保留 | 无 | `tests/tooling/archive-docs.test.ts` |
| `tests/tooling/engine-repairs.test.ts` | 0959 | 修改 | G8 | `tests/tooling/engine-repairs.test.ts` |
| `tests/tooling/regression-assets.test.ts` | 0959 | 保留 | 无 | `tests/tooling/regression-assets.test.ts` |
| `tests/tooling/startup-assets.test.ts` | 0959 | 修改 | G8 | `tests/tooling/startup-assets.test.ts` |
| `tests/tooling/task-manager.test.ts` | 0959 | 保留 | 无 | `tests/tooling/task-manager.test.ts` |
| `tests/ui/character/player-character-collection.test.ts` | 0938 | 保留 | 无 | `tests/ui/character/player-character-collection.test.ts` |
| `tests/ui/character/player-character-facts.test.ts` | 0938 | 保留 | 无 | `tests/ui/character/player-character-facts.test.ts` |
| `tests/ui/components/global-enhancement-select.test.ts` | 0909 | 保留 | 无 | `tests/ui/components/global-enhancement-select.test.ts` |
| `tests/ui/controller/author-adoption-workflow.test.ts` | 0930 | 保留 | 无 | `tests/ui/controller/author-adoption-workflow.test.ts` |
| `tests/ui/controller/controller-tab-linkage.test.ts` | 0961 | 保留 | 无 | `tests/ui/controller/controller-tab-linkage.test.ts` |
| `tests/ui/controller/leaf-editor-inputs.test.ts` | 0901 | 新增验证 | G2 | 新验证，无旧实现 |
| `tests/ui/controller/lobby-selector-mount.test.ts` | 0909 | 保留 | 无 | `tests/ui/controller/lobby-selector-mount.test.ts` |
| `tests/ui/controller/next-settings-page.test.ts` | 0904 | 修改 | G2, G3 | `tests/ui/controller/next-settings-page.test.ts` |
| `tests/ui/controller/session-recovery.test.ts` | 0931 | 修改 | G2 | `tests/ui/controller/session-recovery.test.ts` |
| `tests/ui/controller/ui-host-lifetime.test.ts` | 0907 | 修改 | G3 | `tests/ui/controller/ui-host-lifetime.test.ts` |
| `tests/ui/controller/ui-update-dispatcher.test.ts` | 0908 | 修改 | G2, G3 | `tests/ui/controller/ui-update-dispatcher.test.ts` |
| `tests/ui/interaction/host-owned-portals.test.ts` | 0910 | 保留 | 无 | `tests/ui/interaction/host-owned-portals.test.ts` |
| `tests/ui/interaction/hud-lifetime.test.ts` | 0912 | 新增验证 | G3 | 新验证，无旧实现 |
| `tests/ui/pipeline-measure.ts` | 0961 | 保留 | 无 | `tests/ui/pipeline-measure.ts` |
| `tests/ui/runtime-editor/codex-reading-session.test.ts` | 0926 | 新增验证 | G4 | 新验证，无旧实现 |
| `tests/ui/runtime-editor/runtime-editor-bindings.test.ts` | 0925 | 新增验证 | G4 | 新验证，无旧实现 |
| `tests/ui/runtime-editor/runtime-editor-payment-actions.test.ts` | 0925 | 修改 | G4 | `tests/ui/runtime-editor/runtime-editor-payment-actions.test.ts` |
| `tests/ui/startup/development-datapack-loader.test.ts` | 0961 | 保留 | 无 | `tests/ui/startup/development-datapack-loader.test.ts` |
| `tests/ui/startup/player-startup.test.ts` | 0906 | 新增验证 | G3 | 新验证，无旧实现 |
| `tests/ui/theme/editor-theme-memory.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/editor-theme-memory.test.ts` |
| `tests/ui/theme/header-brand-color.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/header-brand-color.test.ts` |
| `tests/ui/theme/host-visual-intent-0748.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/host-visual-intent-0748.test.ts` |
| `tests/ui/theme/host-visual-templates-0750.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/host-visual-templates-0750.test.ts` |
| `tests/ui/theme/next-author-paint-boundary.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-author-paint-boundary.test.ts` |
| `tests/ui/theme/next-card-picture.test.ts` | 0912 | 修改 | G2 | `tests/ui/theme/next-card-picture.test.ts` |
| `tests/ui/theme/next-control-forest.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-control-forest.test.ts` |
| `tests/ui/theme/next-control-incremental.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-control-incremental.test.ts` |
| `tests/ui/theme/next-control-refresh.test.ts` | 0912 | 修改 | G3 | `tests/ui/theme/next-control-refresh.test.ts` |
| `tests/ui/theme/next-control-relationships-0746.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-control-relationships-0746.test.ts` |
| `tests/ui/theme/next-control-resources-0746.test.ts` | 0912 | 修改 | G3, G5 | `tests/ui/theme/next-control-resources-0746.test.ts` |
| `tests/ui/theme/next-control-scope.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-control-scope.test.ts` |
| `tests/ui/theme/next-fixed-style.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-fixed-style.test.ts` |
| `tests/ui/theme/next-game-local-paint.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-game-local-paint.test.ts` |
| `tests/ui/theme/next-native-follow.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-native-follow.test.ts` |
| `tests/ui/theme/next-ownership-lifetime-0751.test.ts` | 0912 | 修改 | G3, G5 | `tests/ui/theme/next-ownership-lifetime-0751.test.ts` |
| `tests/ui/theme/next-ownership-writer-0749.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-ownership-writer-0749.test.ts` |
| `tests/ui/theme/next-scope-author-file.test.ts` | 0918 | 保留 | 无 | `tests/ui/theme/next-scope-author-file.test.ts` |
| `tests/ui/theme/next-selector-paint.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-selector-paint.test.ts` |
| `tests/ui/theme/next-selector-snapshot-0751.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-selector-snapshot-0751.test.ts` |
| `tests/ui/theme/next-shaped-edge-0752.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-shaped-edge-0752.test.ts` |
| `tests/ui/theme/next-surface-resolver.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-surface-resolver.test.ts` |
| `tests/ui/theme/next-surface.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-surface.test.ts` |
| `tests/ui/theme/next-theme-cascade.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-theme-cascade.test.ts` |
| `tests/ui/theme/next-theme-projection.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-theme-projection.test.ts` |
| `tests/ui/theme/next-theme-value-validation-0752.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-theme-value-validation-0752.test.ts` |
| `tests/ui/theme/next-visual-output-ownership.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/next-visual-output-ownership.test.ts` |
| `tests/ui/theme/selector-theme.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/selector-theme.test.ts` |
| `tests/ui/theme/theme-independence.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/theme-independence.test.ts` |
| `tests/ui/theme/theme-lab.test.ts` | 0912 | 修改 | G3 | `tests/ui/theme/theme-lab.test.ts` |
| `tests/ui/theme/theme-patch-snapshot.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/theme-patch-snapshot.test.ts` |
| `tests/ui/theme/theme-portal-transaction-0746.test.ts` | 0912 | 修改 | G3 | `tests/ui/theme/theme-portal-transaction-0746.test.ts` |
| `tests/ui/theme/theme-recipe-lab.test.ts` | 0912 | 修改 | G3 | `tests/ui/theme/theme-recipe-lab.test.ts` |
| `tests/ui/theme/theme-switch-transaction.test.ts` | 0912 | 保留 | 无 | `tests/ui/theme/theme-switch-transaction.test.ts` |
| `tests/ui/theme/visual-read-ports.test.ts` | 0905 | 新增验证 | G2 | 新验证，无旧实现 |
| `tests/ui/workspace/author-content-version-workbench.test.ts` | 0916 | 修改 | G2 | `tests/ui/workspace/author-content-version-workbench.test.ts` |
| `tests/ui/workspace/author-diagnostic-review.test.ts` | 0918 | 修改 | G4, G8 | `tests/ui/workspace/author-diagnostic-review.test.ts` |
| `tests/ui/workspace/author-file-version-selection.test.ts` | 0918 | 保留 | 无 | `tests/ui/workspace/author-file-version-selection.test.ts` |
| `tests/ui/workspace/author-maintenance-tool.test.ts` | 0916 | 保留 | 无 | `tests/ui/workspace/author-maintenance-tool.test.ts` |
| `tests/ui/workspace/author-save-conflict-choice.test.ts` | 0918 | 保留 | 无 | `tests/ui/workspace/author-save-conflict-choice.test.ts` |
| `tests/ui/workspace/content-columns.test.ts` | 0908 | 修改 | G2, G8 | `tests/ui/workspace/content-columns.test.ts` |
| `tests/ui/workspace/dev-navigation-routing.test.ts` | 0909 | 修改 | G8 | `tests/ui/workspace/dev-navigation-routing.test.ts` |
| `tests/ui/workspace/editor-explorer-loading.test.ts` | 0917 | 保留 | 无 | `tests/ui/workspace/editor-explorer-loading.test.ts` |
| `tests/ui/workspace/editor-explorer-structure.test.ts` | 0917 | 修改 | G4 | `tests/ui/workspace/editor-explorer-structure.test.ts` |
| `tests/ui/workspace/editor-frame-geometry.test.ts` | 0916 | 保留 | 无 | `tests/ui/workspace/editor-frame-geometry.test.ts` |
| `tests/ui/workspace/editor-static-directory.test.ts` | 0917 | 保留 | 无 | `tests/ui/workspace/editor-static-directory.test.ts` |
| `tests/ui/workspace/editor-workbench-host.test.ts` | 0916 | 新增验证 | G4 | 新验证，无旧实现 |
| `tests/ui/workspace/entity-document-close.test.ts` | 0926 | 保留 | 无 | `tests/ui/workspace/entity-document-close.test.ts` |
| `tests/ui/workspace/entity-document-views.test.ts` | 0926 | 保留 | 无 | `tests/ui/workspace/entity-document-views.test.ts` |
| `tests/ui/workspace/game-page-renderers.test.ts` | 0899 | 修改 | G1, G2 | `tests/ui/workspace/game-page-renderers.test.ts` |
| `tests/ui/workspace/historical-entry-identity.test.ts` | 0921 | 保留 | 无 | `tests/ui/workspace/historical-entry-identity.test.ts` |
| `tests/ui/workspace/next-area-facility.test.ts` | 0914 | 保留 | 无 | `tests/ui/workspace/next-area-facility.test.ts` |
| `tests/ui/workspace/next-area-model.test.ts` | 0914 | 保留 | 无 | `tests/ui/workspace/next-area-model.test.ts` |
| `tests/ui/workspace/next-area-page-integration.test.ts` | 0914 | 修改 | G1 | `tests/ui/workspace/next-area-page-integration.test.ts` |
| `tests/ui/workspace/next-area-visual.test.ts` | 0914 | 修改 | G2 | `tests/ui/workspace/next-area-visual.test.ts` |
| `tests/ui/workspace/next-contact-visual.test.ts` | 0914 | 保留 | 无 | `tests/ui/workspace/next-contact-visual.test.ts` |
| `tests/ui/workspace/next-contacts-page-integration.test.ts` | 0914 | 修改 | G1, G2, G8 | `tests/ui/workspace/next-contacts-page-integration.test.ts` |
| `tests/ui/workspace/next-contacts-targeted-refresh.test.ts` | 0914 | 保留 | 无 | `tests/ui/workspace/next-contacts-targeted-refresh.test.ts` |
| `tests/ui/workspace/next-datapack-integration.test.ts` | 0904 | 保留 | 无 | `tests/ui/workspace/next-datapack-integration.test.ts` |
| `tests/ui/workspace/next-gacha-integration.test.ts` | 0902 | 修改 | G1, G2 | `tests/ui/workspace/next-gacha-integration.test.ts` |
| `tests/ui/workspace/next-game-page-handoff.test.ts` | 0910 | 修改 | G1, G2, G3 | `tests/ui/workspace/next-game-page-handoff.test.ts` |
| `tests/ui/workspace/next-inventory-integration.test.ts` | 0902 | 修改 | G1 | `tests/ui/workspace/next-inventory-integration.test.ts` |
| `tests/ui/workspace/next-play-motion.test.ts` | 0910 | 保留 | 无 | `tests/ui/workspace/next-play-motion.test.ts` |
| `tests/ui/workspace/next-play-scene.test.ts` | 0910 | 保留 | 无 | `tests/ui/workspace/next-play-scene.test.ts` |
| `tests/ui/workspace/next-saves-page.test.ts` | 0904 | 修改 | G2 | `tests/ui/workspace/next-saves-page.test.ts` |
| `tests/ui/workspace/next-shop-integration.test.ts` | 0902 | 修改 | G1 | `tests/ui/workspace/next-shop-integration.test.ts` |
| `tests/ui/workspace/next-spot-portals.test.ts` | 0914 | 保留 | 无 | `tests/ui/workspace/next-spot-portals.test.ts` |
| `tests/ui/workspace/next-story-input-ownership.test.ts` | 0903 | 保留 | 无 | `tests/ui/workspace/next-story-input-ownership.test.ts` |
| `tests/ui/workspace/next-visual-image.test.ts` | 0912 | 保留 | 无 | `tests/ui/workspace/next-visual-image.test.ts` |
| `tests/ui/workspace/next-visual-layer-paint.test.ts` | 0912 | 保留 | 无 | `tests/ui/workspace/next-visual-layer-paint.test.ts` |
| `tests/ui/workspace/next-visual-layers.test.ts` | 0912 | 保留 | 无 | `tests/ui/workspace/next-visual-layers.test.ts` |
| `tests/ui/workspace/panel-state.test.ts` | 0898 | 新增验证 | G2 | 新验证，无旧实现 |
| `tests/ui/workspace/story-replay-confirmation.test.ts` | 0945 | 保留 | 无 | `tests/ui/workspace/story-replay-confirmation.test.ts` |
| `tests/ui/workspace/story-search-behavior.test.ts` | 0921 | 保留 | 无 | `tests/ui/workspace/story-search-behavior.test.ts` |
| `tests/ui/workspace/surface-styles.test.ts` | 0912 | 保留 | 无 | `tests/ui/workspace/surface-styles.test.ts` |
| `tools/node-graph-ui-demo/app.ts` | 0959 | 保留 | 无 | `tools/node-graph-ui-demo/app.ts` |
| `vite.config.ts` | 0959 | 保留 | 无 | `vite.config.ts` |
| `vitest.config.ts` | 0959 | 保留 | 无 | `vitest.config.ts` |

## 重点拆分符号与真实源

下表只在明确来源内比对，标明同名/同文本或已核对的责任改名；同名并不证明等效。完整行号和指纹保存在机器表。保留旧同名可能是公开门面而非重复实现。

| 旧路径:符号 | 当前路径:符号 | Task | 证据类型 | 旧文件仍声明该符号 |
|---|---|---:|---|---|
| `src/arona-clicker/services/presentation/next-theme-content.ts:ThemeOwner` | `src/arona-clicker/contracts/presentation/theme-content.ts:ThemeOwner` | 0939 | same normalized declaration | 否 |
| `src/arona-clicker/services/presentation/next-theme-content.ts:FieldMap` | `src/arona-clicker/contracts/presentation/theme-content.ts:FieldMap` | 0939 | same normalized declaration | 否 |
| `src/arona-clicker/services/presentation/next-theme-content.ts:CompileOptions` | `src/arona-clicker/contracts/presentation/theme-content.ts:CompileOptions` | 0939 | same normalized declaration | 否 |
| `src/arona-clicker/services/presentation/next-theme-content.ts:CompiledTheme` | `src/arona-clicker/contracts/presentation/theme-content.ts:CompiledTheme` | 0939 | same normalized declaration | 否 |
| `src/arona-clicker/services/presentation/next-theme-input.ts:ThemeDisplayContext` | `src/arona-clicker/contracts/presentation/theme-input.ts:ThemeDisplayContext` | 0939 | same normalized declaration | 否 |
| `src/arona-clicker/services/presentation/next-theme-input.ts:RawThemeSource` | `src/arona-clicker/contracts/presentation/theme-input.ts:RawThemeSource` | 0939 | same normalized declaration | 否 |
| `src/arona-clicker/services/presentation/next-theme-input.ts:ThemeSelection` | `src/arona-clicker/contracts/presentation/theme-input.ts:ThemeSelection` | 0939 | same normalized declaration | 否 |
| `src/arona-clicker/services/presentation/next-theme-input.ts:ThemeInput` | `src/arona-clicker/contracts/presentation/theme-input.ts:ThemeInput` | 0939 | same normalized declaration | 否 |
| `src/arona-clicker/read-model/achievement-view.ts:AchievementProgressView` | `src/arona-clicker/contracts/runtime/achievement-query.ts:AchievementProgressView` | 0927 | same normalized declaration | 否 |
| `src/arona-clicker/read-model/achievement-view.ts:AchievementViewItem` | `src/arona-clicker/contracts/runtime/achievement-query.ts:AchievementViewItem` | 0927 | same normalized declaration | 否 |
| `src/arona-clicker/runtime/runtime.ts:AuthorEditorFileSource` | `src/arona-clicker/contracts/runtime/author-file-version.ts:AuthorEditorFileSource` | 0904 | same normalized declaration | 否 |
| `src/arona-clicker/runtime/runtime.ts:AuthorEditorFileVersion` | `src/arona-clicker/contracts/runtime/author-file-version.ts:AuthorEditorFileVersion` | 0904 | same normalized declaration | 否 |
| `src/arona-clicker/contracts/runtime/runtime.ts:GameReadModel` | `src/arona-clicker/contracts/runtime/game-read-model.ts:GameReadModel` | 0927 | same identifier, changed declaration | 否 |
| `src/arona-clicker/contracts/runtime/runtime.ts:MapEncounterStatusView` | `src/arona-clicker/contracts/runtime/map-run-query.ts:MapEncounterStatusView` | 0927 | same normalized declaration | 否 |
| `src/arona-clicker/contracts/runtime/runtime.ts:MapEncounterQueryView` | `src/arona-clicker/contracts/runtime/map-run-query.ts:MapEncounterQueryView` | 0927 | same normalized declaration | 否 |
| `src/arona-clicker/contracts/runtime/runtime.ts:MapWorkspaceNodeView` | `src/arona-clicker/contracts/runtime/map-run-query.ts:MapWorkspaceNodeView` | 0927 | same normalized declaration | 否 |
| `src/arona-clicker/contracts/runtime/runtime.ts:MapWorkspaceEdgeConditionView` | `src/arona-clicker/contracts/runtime/map-run-query.ts:MapWorkspaceEdgeConditionView` | 0927 | same normalized declaration | 否 |
| `src/arona-clicker/contracts/runtime/runtime.ts:MapWorkspaceEdgeView` | `src/arona-clicker/contracts/runtime/map-run-query.ts:MapWorkspaceEdgeView` | 0927 | same normalized declaration | 否 |
| `src/arona-clicker/contracts/runtime/runtime.ts:MapWorkspaceMapView` | `src/arona-clicker/contracts/runtime/map-run-query.ts:MapWorkspaceMapView` | 0927 | same normalized declaration | 否 |
| `src/arona-clicker/contracts/runtime/runtime.ts:MapWorkspaceActivityView` | `src/arona-clicker/contracts/runtime/map-run-query.ts:MapWorkspaceActivityView` | 0927 | same normalized declaration | 否 |
| `src/arona-clicker/contracts/runtime/runtime.ts:MapWorkspaceShopOfferView` | `src/arona-clicker/contracts/runtime/map-run-query.ts:MapWorkspaceShopOfferView` | 0927 | same normalized declaration | 否 |
| `src/arona-clicker/contracts/runtime/runtime.ts:MapWorkspaceShopView` | `src/arona-clicker/contracts/runtime/map-run-query.ts:MapWorkspaceShopView` | 0927 | same normalized declaration | 否 |
| `src/arona-clicker/contracts/runtime/runtime.ts:MapWorkspaceActionView` | `src/arona-clicker/contracts/runtime/map-run-query.ts:MapWorkspaceActionView` | 0927 | same normalized declaration | 否 |
| `src/arona-clicker/contracts/runtime/runtime.ts:MapWorkspacePreparedActionView` | `src/arona-clicker/contracts/runtime/map-run-query.ts:MapWorkspacePreparedActionView` | 0927 | same normalized declaration | 否 |
| `src/arona-clicker/contracts/runtime/runtime.ts:MapWorkspacePreparedEnemyActionView` | `src/arona-clicker/contracts/runtime/map-run-query.ts:MapWorkspacePreparedEnemyActionView` | 0927 | same normalized declaration | 否 |
| `src/arona-clicker/contracts/runtime/runtime.ts:MapWorkspacePlayerCommandOptionView` | `src/arona-clicker/contracts/runtime/map-run-query.ts:MapWorkspacePlayerCommandOptionView` | 0927 | same normalized declaration | 否 |
| `src/arona-clicker/contracts/runtime/runtime.ts:MapWorkspaceCommitPreviewView` | `src/arona-clicker/contracts/runtime/map-run-query.ts:MapWorkspaceCommitPreviewView` | 0927 | same normalized declaration | 否 |
| `src/arona-clicker/contracts/runtime/runtime.ts:MapWorkspaceExecutionSequenceEntryView` | `src/arona-clicker/contracts/runtime/map-run-query.ts:MapWorkspaceExecutionSequenceEntryView` | 0927 | same normalized declaration | 否 |
| `src/arona-clicker/contracts/runtime/runtime.ts:MapWorkspaceActionSettlementView` | `src/arona-clicker/contracts/runtime/map-run-query.ts:MapWorkspaceActionSettlementView` | 0927 | same normalized declaration | 否 |
| `src/arona-clicker/contracts/runtime/runtime.ts:MapWorkspaceEnemyActionSettlementView` | `src/arona-clicker/contracts/runtime/map-run-query.ts:MapWorkspaceEnemyActionSettlementView` | 0927 | same normalized declaration | 否 |
| `src/arona-clicker/contracts/runtime/runtime.ts:MapWorkspaceRecentCommitView` | `src/arona-clicker/contracts/runtime/map-run-query.ts:MapWorkspaceRecentCommitView` | 0927 | same normalized declaration | 否 |
| `src/arona-clicker/contracts/runtime/runtime.ts:MapRunEncounterWorkspaceView` | `src/arona-clicker/contracts/runtime/map-run-query.ts:MapRunEncounterWorkspaceView` | 0927 | same normalized declaration | 否 |
| `src/arona-clicker/contracts/runtime/runtime.ts:MapRunActiveWorkspaceView` | `src/arona-clicker/contracts/runtime/map-run-query.ts:MapRunActiveWorkspaceView` | 0927 | same normalized declaration | 否 |
| `src/arona-clicker/contracts/runtime/runtime.ts:MapRunSuccessWorkspaceView` | `src/arona-clicker/contracts/runtime/map-run-query.ts:MapRunSuccessWorkspaceView` | 0927 | same normalized declaration | 否 |
| `src/arona-clicker/contracts/runtime/runtime.ts:MapRunFailureWorkspaceView` | `src/arona-clicker/contracts/runtime/map-run-query.ts:MapRunFailureWorkspaceView` | 0927 | same normalized declaration | 否 |
| `src/arona-clicker/contracts/runtime/runtime.ts:MapRunWorkspaceView` | `src/arona-clicker/contracts/runtime/map-run-query.ts:MapRunWorkspaceView` | 0927 | same normalized declaration | 否 |
| `src/arona-clicker/contracts/runtime/runtime.ts:MapRunQuery` | `src/arona-clicker/contracts/runtime/map-run-query.ts:MapRunQuery` | 0927 | same normalized declaration | 否 |
| `src/arona-clicker/runtime/saved-progress-summary.ts:SavedProgressSummary` | `src/arona-clicker/contracts/runtime/progress-port.ts:SavedProgressSummary` | 0927 | same normalized declaration | 否 |
| `src/arona-clicker/runtime/saved-progress-summary.ts:SavedProgressInspection` | `src/arona-clicker/contracts/runtime/progress-port.ts:SavedProgressInspection` | 0927 | same normalized declaration | 否 |
| `src/arona-clicker/runtime/runtime-ui-read-model.ts:definitionTables` | `src/arona-clicker/contracts/runtime/ui-read-model.ts:definitionTables` | 0927 | same identifier, changed declaration | 否 |
| `src/arona-clicker/runtime/runtime-ui-read-model.ts:RuntimeUiReadModel` | `src/arona-clicker/contracts/runtime/ui-read-model.ts:RuntimeUiReadModel` | 0927 | same identifier, changed declaration | 否 |
| `src/arona-clicker/runtime/runtime-ui-read-model.ts:RuntimeUiReadSource` | `src/arona-clicker/contracts/runtime/ui-read-model.ts:RuntimeUiReadSource` | 0927 | same identifier, changed declaration | 否 |
| `src/arona-clicker/content/story/story-directory.ts:StoryDirectoryDocument` | `src/arona-clicker/contracts/story/story-directory-view.ts:StoryDirectoryDocument` | 0946 | same normalized declaration | 否 |
| `src/arona-clicker/content/story/story-directory.ts:StoryDirectoryCatalog` | `src/arona-clicker/contracts/story/story-directory-view.ts:StoryDirectoryCatalog` | 0946 | same normalized declaration | 否 |
| `src/arona-clicker/content/story/story-directory.ts:StoryDirectoryEntry` | `src/arona-clicker/contracts/story/story-directory-view.ts:StoryDirectoryEntry` | 0946 | same normalized declaration | 否 |
| `src/arona-clicker/content/story/story-directory.ts:StoryDirectoryNode` | `src/arona-clicker/contracts/story/story-directory-view.ts:StoryDirectoryNode` | 0946 | same normalized declaration | 否 |
| `src/arona-clicker/content/story/story-hierarchy.ts:StoryContentTable` | `src/arona-clicker/contracts/story/story-hierarchy.ts:StoryContentTable` | 0946 | same normalized declaration | 否 |
| `src/arona-clicker/content/story/story-hierarchy.ts:StoryContentCategoryDef` | `src/arona-clicker/contracts/story/story-hierarchy.ts:StoryContentCategoryDef` | 0946 | same normalized declaration | 否 |
| `src/arona-clicker/content/story/story-hierarchy.ts:StoryContentPartDef` | `src/arona-clicker/contracts/story/story-hierarchy.ts:StoryContentPartDef` | 0946 | same normalized declaration | 否 |
| `src/arona-clicker/content/story/story-hierarchy.ts:StoryContentChapterDef` | `src/arona-clicker/contracts/story/story-hierarchy.ts:StoryContentChapterDef` | 0946 | same normalized declaration | 否 |
| `src/arona-clicker/content/story/story-hierarchy.ts:StoryContentItem` | `src/arona-clicker/contracts/story/story-hierarchy.ts:StoryContentItem` | 0946 | same normalized declaration | 否 |
| `src/arona-clicker/services/world/init-service.ts:InitPurchaseIntent` | `src/arona-clicker/contracts/world/init-purchase.ts:InitPurchaseIntent` | 0936 | same normalized declaration | 否 |
| `src/arona-clicker/services/world/init-service.ts:InitQuote` | `src/arona-clicker/contracts/world/init-purchase.ts:InitQuote` | 0936 | same normalized declaration | 否 |
| `src/arona-clicker/services/world/init-service.ts:InitConfirmation` | `src/arona-clicker/contracts/world/init-purchase.ts:InitConfirmation` | 0936 | same normalized declaration | 否 |
| `src/arona-clicker/services/world/init-service.ts:InitPurchaseDenial` | `src/arona-clicker/contracts/world/init-purchase.ts:InitPurchaseDenial` | 0936 | same normalized declaration | 否 |
| `src/arona-clicker/services/world/init-service.ts:InitSettlement` | `src/arona-clicker/contracts/world/init-purchase.ts:InitSettlement` | 0936 | same normalized declaration | 否 |
| `src/arona-clicker/runtime/command-commit.ts:describe` | `src/arona-clicker/runtime/command-delivery.ts:describe` | 0932 | same normalized declaration | 是 |
| `src/arona-clicker/runtime/runtime.ts:AronaClickerRuntime.verifyCommittedIntegrity` | `src/arona-clicker/runtime/committed-progress.ts:verifyCommittedIntegrity` | 0931 | same identifier, changed declaration | 是 |
| `src/arona-clicker/runtime/runtime.ts:AronaClickerRuntime.applyWorkspaceConfigurationInternal.hasAuthorConflict` | `src/arona-clicker/runtime/prepare-adoption-working.ts:prepareAdoptionWorking.hasAuthorConflict` | 0930 | same identifier, changed declaration | 否 |
| `src/arona-clicker/runtime/runtime.ts:AronaClickerRuntime.applyWorkspaceConfigurationInternal.authorsStillClear` | `src/arona-clicker/runtime/prepare-adoption-working.ts:prepareAdoptionWorking.authorsStillClear` | 0930 | same normalized declaration | 否 |
| `src/arona-clicker/runtime/runtime.ts:AronaClickerRuntime.applyWorkspaceConfigurationInternal.draftsStillCurrent` | `src/arona-clicker/runtime/prepare-adoption-working.ts:prepareAdoptionWorking.draftsStillCurrent` | 0930 | same identifier, changed declaration | 否 |
| `src/arona-clicker/runtime/runtime.ts:AronaClickerRuntime.applyWorkspaceConfigurationInternal` | `src/arona-clicker/runtime/prepare-adoption-working.ts:prepareAdoptionWorking` | 0930 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/arona-clicker/runtime/runtime-game-instance.ts:GameInstance.prepareCurrentRestore.mayHold` | `src/arona-clicker/runtime/prepare-current-restore.ts:prepareCurrentRestoreDomains.mayHold` | 0931 | same normalized declaration | 否 |
| `src/arona-clicker/runtime/runtime-game-instance.ts:GameInstance.proposedWorld` | `src/arona-clicker/runtime/prepare-current-restore.ts:proposedWorld` | 0931 | same identifier, changed declaration | 否 |
| `src/arona-clicker/runtime/runtime-game-instance.ts:GameInstance.prepareCurrentRestore` | `src/arona-clicker/runtime/prepare-current-restore.ts:prepareCurrentRestoreDomains` | 0931 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/arona-clicker/runtime/runtime.ts:AronaClickerRuntime.applyWorkspaceConfigurationInternal` | `src/arona-clicker/runtime/publish-prepared-adoption.ts:publishPreparedAdoption` | 0930 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/arona-clicker/runtime/runtime.ts:OwnedGame` | `src/arona-clicker/runtime/runtime-ownership.ts:OwnedGame` | 0929 | same identifier, changed declaration | 否 |
| `src/arona-clicker/runtime/runtime.ts:CandidateGame` | `src/arona-clicker/runtime/runtime-ownership.ts:CandidateGame` | 0929 | same identifier, changed declaration | 否 |
| `src/arona-clicker/runtime/runtime.ts:AronaClickerRuntime.beginWriteBarrier` | `src/arona-clicker/runtime/runtime-ownership.ts:RuntimeOwnership.beginWriteBarrier` | 0929 | same identifier, changed declaration | 是 |
| `src/arona-clicker/runtime/runtime.ts:AronaClickerRuntime.setWriteBarrier` | `src/arona-clicker/runtime/runtime-ownership.ts:RuntimeOwnership.setWriteBarrier` | 0929 | same identifier, changed declaration | 是 |
| `src/arona-clicker/runtime/runtime.ts:AronaClickerRuntime.changeOwnedWorld` | `src/arona-clicker/runtime/runtime-world-preparation.ts:prepareWorldTransition` | 0929 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/arona-clicker/runtime/runtime.ts:AronaClickerRuntime.changeOwnedWorld.install` | `src/arona-clicker/runtime/runtime-world-transition.ts:switchOwnedWorld.install` | 0929 | same identifier, changed declaration | 否 |
| `src/arona-clicker/runtime/runtime.ts:AronaClickerRuntime.changeOwnedWorld.cleanup` | `src/arona-clicker/runtime/runtime-world-transition.ts:switchOwnedWorld.cleanup` | 0929 | same identifier, changed declaration | 否 |
| `src/arona-clicker/runtime/runtime.ts:AronaClickerRuntime.changeOwnedWorld` | `src/arona-clicker/runtime/runtime-world-transition.ts:switchOwnedWorld` | 0929 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/arona-clicker/runtime/runtime.ts:AronaClickerRuntime.trialPackRecords` | `src/arona-clicker/runtime/working-story-preview-preparation.ts:trialPackRecords` | 0946 | same identifier, changed declaration | 否 |
| `src/arona-clicker/runtime/runtime.ts:AronaClickerRuntime.trialPackRecords.visit` | `src/arona-clicker/runtime/working-story-preview-preparation.ts:trialPackRecords.visit` | 0946 | same normalized declaration | 否 |
| `src/arona-clicker/runtime/runtime.ts:AronaClickerRuntime.createWorkingStoryAuthoringPreview` | `src/arona-clicker/runtime/working-story-preview-preparation.ts:WorkingStoryPreviewPreparation` | 0946 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/arona-clicker/services/economy/gacha-service.ts:RARITY_ORDER` | `src/arona-clicker/services/economy/gacha-unit-plan.ts:RARITY_ORDER` | 0937 | same normalized declaration | 否 |
| `src/arona-clicker/services/economy/gacha-service.ts:chooseBaClassic` | `src/arona-clicker/services/economy/gacha-unit-plan.ts:chooseBaClassic` | 0937 | same normalized declaration | 否 |
| `src/arona-clicker/services/world/init-service.ts:InitService.state` | `src/arona-clicker/services/economy/init-purchase-service.ts:InitPurchaseService.state` | 0936 | same normalized declaration | 是 |
| `src/arona-clicker/services/world/init-service.ts:InitService.quotePurchase` | `src/arona-clicker/services/economy/init-purchase-service.ts:InitPurchaseService.quotePurchase` | 0936 | same normalized declaration | 是 |
| `src/arona-clicker/services/world/init-service.ts:InitService.quoteForState` | `src/arona-clicker/services/economy/init-purchase-service.ts:InitPurchaseService.quoteForState` | 0936 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/world/init-service.ts:InitService.purchaseInit` | `src/arona-clicker/services/economy/init-purchase-service.ts:InitPurchaseService.purchaseInit` | 0936 | same identifier, changed declaration | 是 |
| `src/arona-clicker/services/economy/shop-service.ts:DEFAULT_SCOPE` | `src/arona-clicker/services/economy/shop-quote.ts:DEFAULT_SCOPE` | 0937 | same normalized declaration | 否 |
| `src/arona-clicker/services/economy/shop-service.ts:ShopService.getShop` | `src/arona-clicker/services/economy/shop-quote.ts:ShopQuoteService.getShop` | 0937 | same normalized declaration | 是 |
| `src/arona-clicker/services/economy/shop-service.ts:ShopService.listResourceDefinitions` | `src/arona-clicker/services/economy/shop-quote.ts:ShopQuoteService.listResourceDefinitions` | 0937 | same normalized declaration | 是 |
| `src/arona-clicker/services/economy/shop-service.ts:ShopService.availability` | `src/arona-clicker/services/economy/shop-quote.ts:ShopQuoteService.availability` | 0937 | same identifier, changed declaration | 是 |
| `src/arona-clicker/services/economy/shop-service.ts:ShopService.unitPrice` | `src/arona-clicker/services/economy/shop-quote.ts:ShopQuoteService.unitPrice` | 0937 | same normalized declaration | 是 |
| `src/arona-clicker/services/economy/shop-service.ts:ShopService.quote` | `src/arona-clicker/services/economy/shop-quote.ts:ShopQuoteService.quote` | 0937 | same normalized declaration | 是 |
| `src/arona-clicker/services/economy/shop-service.ts:ShopService.quoteForState` | `src/arona-clicker/services/economy/shop-quote.ts:ShopQuoteService.quoteForState` | 0937 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/economy/shop-service.ts:ShopService.shopAccessible` | `src/arona-clicker/services/economy/shop-quote.ts:ShopQuoteService.shopAccessible` | 0937 | same normalized declaration | 否 |
| `src/arona-clicker/services/economy/shop-service.ts:ShopService.entryConditionMet` | `src/arona-clicker/services/economy/shop-quote.ts:ShopQuoteService.entryConditionMet` | 0937 | same normalized declaration | 否 |
| `src/arona-clicker/services/economy/shop-service.ts:ShopService.lineRows` | `src/arona-clicker/services/economy/shop-quote.ts:ShopQuoteService.lineRows` | 0937 | same normalized declaration | 否 |
| `src/arona-clicker/services/economy/shop-service.ts:ShopService.stockLimit` | `src/arona-clicker/services/economy/shop-quote.ts:stockLimit` | 0937 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/economy/shop-service.ts:ShopService.recorded` | `src/arona-clicker/services/economy/shop-quote.ts:recorded` | 0937 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/economy/shop-service.ts:ShopService.remaining` | `src/arona-clicker/services/economy/shop-quote.ts:remaining` | 0937 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/economy/shop-service.ts:ShopService.recordKey` | `src/arona-clicker/services/economy/shop-quote.ts:recordKey` | 0937 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/economy/shop-service.ts:ShopService.purchasedEvent` | `src/arona-clicker/services/economy/shop-quote.ts:purchasedEvent` | 0937 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/economy/shop-service.ts:normalizeOrder` | `src/arona-clicker/services/economy/shop-quote.ts:normalizeOrder` | 0937 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/gameplay-b-action-preview-resolver.ts:GameplayBActionPreviewInput` | `src/arona-clicker/services/map/gameplay-b-action-preview-contract.ts:GameplayBActionPreviewInput` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/gameplay-b-action-preview-resolver.ts:GameplayBPreparedActionPreview` | `src/arona-clicker/services/map/gameplay-b-action-preview-contract.ts:GameplayBPreparedActionPreview` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/gameplay-b-action-preview-resolver.ts:GameplayBPreparedEnemyActionPreview` | `src/arona-clicker/services/map/gameplay-b-action-preview-contract.ts:GameplayBPreparedEnemyActionPreview` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/gameplay-b-action-preview-resolver.ts:GameplayBPlayerCommandOptionPreview` | `src/arona-clicker/services/map/gameplay-b-action-preview-contract.ts:GameplayBPlayerCommandOptionPreview` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/gameplay-b-action-preview-resolver.ts:GameplayBActionPreview` | `src/arona-clicker/services/map/gameplay-b-action-preview-contract.ts:GameplayBActionPreview` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/gameplay-b-action-preview-resolver.ts:TargetSelectionRef` | `src/arona-clicker/services/map/gameplay-b-action-preview-contract.ts:TargetSelectionRef` | 0948 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/gameplay-b-action-preview-resolver.ts:GameplayBActionPreviewError` | `src/arona-clicker/services/map/gameplay-b-action-preview-contract.ts:GameplayBActionPreviewError` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/gameplay-b-action-preview-resolver.ts:resolveGameplayBActionPreview.partyOrderCandidate` | `src/arona-clicker/services/map/gameplay-b-preview-card-targets.ts:resolvePreparedCardTargets.partyOrderCandidate` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/gameplay-b-action-preview-resolver.ts:resolveGameplayBActionPreview.legalCardsFor` | `src/arona-clicker/services/map/gameplay-b-preview-card-targets.ts:resolvePreparedCardTargets.legalCardsFor` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/gameplay-b-action-preview-resolver.ts:isRecord` | `src/arona-clicker/services/map/gameplay-b-preview-input.ts:isRecord` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/gameplay-b-action-preview-resolver.ts:isNonEmptyId` | `src/arona-clicker/services/map/gameplay-b-preview-input.ts:isNonEmptyId` | 0948 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/gameplay-b-action-preview-resolver.ts:resourceKey` | `src/arona-clicker/services/map/gameplay-b-preview-input.ts:resourceKey` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/gameplay-b-action-preview-resolver.ts:indexResources` | `src/arona-clicker/services/map/gameplay-b-preview-input.ts:indexResources` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/gameplay-b-action-preview-resolver.ts:indexEnemyResources` | `src/arona-clicker/services/map/gameplay-b-preview-input.ts:indexEnemyResources` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/gameplay-b-action-preview-resolver.ts:actionCostsArePayable` | `src/arona-clicker/services/map/gameplay-b-preview-input.ts:actionCostsArePayable` | 0948 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/gameplay-b-action-preview-resolver.ts:actionRoleMatchesActor` | `src/arona-clicker/services/map/gameplay-b-preview-input.ts:actionRoleMatchesActor` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveAg1EncounterCommitPlan.resourceBalancesForSource` | `src/arona-clicker/services/map/map-ag1-effect-ledger.ts:createAg1EffectLedger.resourceBalancesForSource` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveAg1EncounterCommitPlan.addActorBalances` | `src/arona-clicker/services/map/map-ag1-effect-ledger.ts:createAg1EffectLedger.addActorBalances` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveAg1EncounterCommitPlan.sortStatusProjection` | `src/arona-clicker/services/map/map-ag1-effect-ledger.ts:createAg1EffectLedger.sortStatusProjection` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveAg1EncounterCommitPlan.holderOrder` | `src/arona-clicker/services/map/map-ag1-effect-ledger.ts:createAg1EffectLedger.holderOrder` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveAg1EncounterCommitPlan.visitsForSource` | `src/arona-clicker/services/map/map-ag1-effect-ledger.ts:createAg1EffectLedger.visitsForSource` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveAg1EncounterCommitPlan.hpObject` | `src/arona-clicker/services/map/map-ag1-effect-ledger.ts:createAg1EffectLedger.hpObject` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveAg1EncounterCommitPlan.planSource` | `src/arona-clicker/services/map/map-ag1-effect-ledger.ts:createAg1EffectLedger.planSource` | 0948 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveAg1EncounterCommitPlan.balancesFor` | `src/arona-clicker/services/map/map-ag1-effect-ledger.ts:createAg1EffectLedger.balancesFor` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveAg1EncounterCommitPlan.balanceKeyFor` | `src/arona-clicker/services/map/map-ag1-effect-ledger.ts:createAg1EffectLedger.balanceKeyFor` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveAg1EncounterCommitPlan.applyChanges` | `src/arona-clicker/services/map/map-ag1-effect-ledger.ts:createAg1EffectLedger.applyChanges` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveAg1EncounterCommitPlan.sourceCanPay` | `src/arona-clicker/services/map/map-ag1-effect-ledger.ts:createAg1EffectLedger.sourceCanPay` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveAg1EncounterCommitPlan.isDefeated` | `src/arona-clicker/services/map/map-ag1-effect-ledger.ts:createAg1EffectLedger.isDefeated` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveAg1EncounterCommitPlan.allEnemiesDefeated` | `src/arona-clicker/services/map/map-ag1-effect-ledger.ts:createAg1EffectLedger.allEnemiesDefeated` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveAg1EncounterCommitPlan` | `src/arona-clicker/services/map/map-ag1-encounter-plan.ts:resolveAg1EncounterCommitPlan` | 0948 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveAg1EncounterCommitPlan` | `src/arona-clicker/services/map/map-ag1-round-preparation.ts:prepareAg1Round` | 0948 | reviewed responsibility slice; not equivalent whole body | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveAg1EncounterCommitPlan` | `src/arona-clicker/services/map/map-ag1-source-outcome.ts:Ag1SourceOutcome` | 0948 | reviewed responsibility slice; not equivalent whole body | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveAg1EncounterCommitPlan.toReceiptTarget` | `src/arona-clicker/services/map/map-ag1-source-schedule.ts:runAg1Sources.toReceiptTarget` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveAg1EncounterCommitPlan.targetFor` | `src/arona-clicker/services/map/map-ag1-source-schedule.ts:runAg1Sources.targetFor` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveAg1EncounterCommitPlan.sourceIdentity` | `src/arona-clicker/services/map/map-ag1-source-schedule.ts:runAg1Sources.sourceIdentity` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveAg1EncounterCommitPlan.additionalTargetFor` | `src/arona-clicker/services/map/map-ag1-source-schedule.ts:runAg1Sources.additionalTargetFor` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveAg1EncounterCommitPlan.appendSequence` | `src/arona-clicker/services/map/map-ag1-source-schedule.ts:runAg1Sources.appendSequence` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveAg1EncounterCommitPlan.pushSkipped` | `src/arona-clicker/services/map/map-ag1-source-schedule.ts:runAg1Sources.pushSkipped` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveAg1EncounterCommitPlan` | `src/arona-clicker/services/map/map-ag1-source-schedule.ts:runAg1Sources` | 0948 | reviewed responsibility slice; not equivalent whole body | 否 |
| `src/arona-clicker/services/map/map-effect-planner.ts:MutableMapRunFacts` | `src/arona-clicker/services/map/map-effect-input.ts:MutableMapRunFacts` | 0958 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-planner.ts:hasExactKeys` | `src/arona-clicker/services/map/map-effect-input.ts:hasExactKeys` | 0958 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-planner.ts:cloneMapRunFacts` | `src/arona-clicker/services/map/map-effect-input.ts:cloneMapRunFacts` | 0958 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-planner.ts:validateResourceBalanceSnapshot` | `src/arona-clicker/services/map/map-effect-input.ts:validateResourceBalanceSnapshot` | 0958 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-planner.ts:MapEffectPlanError` | `src/arona-clicker/services/map/map-effect-planner-shared.ts:MapEffectPlanError` | 0949 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-planner.ts:identityKey` | `src/arona-clicker/services/map/map-effect-planner-shared.ts:identityKey` | 0949 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-planner.ts:statusSourceKey` | `src/arona-clicker/services/map/map-effect-planner-shared.ts:statusSourceKey` | 0949 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-planner.ts:statusInstanceKey` | `src/arona-clicker/services/map/map-effect-planner-shared.ts:statusInstanceKey` | 0949 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-planner.ts:validLocalId` | `src/arona-clicker/services/map/map-effect-planner-shared.ts:validLocalId` | 0949 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-planner.ts:validHp` | `src/arona-clicker/services/map/map-effect-planner-shared.ts:validHp` | 0949 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:CurrentEncounter` | `src/arona-clicker/services/map/map-effect-receipt-common.ts:CurrentEncounter` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:MapEffectReceiptBalances` | `src/arona-clicker/services/map/map-effect-receipt-common.ts:MapEffectReceiptBalances` | 0951 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:MapEffectReceiptContext` | `src/arona-clicker/services/map/map-effect-receipt-common.ts:MapEffectReceiptContext` | 0951 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:MapEffectReceiptValidation` | `src/arona-clicker/services/map/map-effect-receipt-common.ts:MapEffectReceiptValidation` | 0951 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:record` | `src/arona-clicker/services/map/map-effect-receipt-common.ts:record` | 0951 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:safeInt` | `src/arona-clicker/services/map/map-effect-receipt-common.ts:safeInt` | 0951 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:comparable` | `src/arona-clicker/services/map/map-effect-receipt-common.ts:comparable` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:exact` | `src/arona-clicker/services/map/map-effect-receipt-common.ts:exact` | 0951 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:knownFields` | `src/arona-clicker/services/map/map-effect-receipt-common.ts:knownFields` | 0951 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:identityKey` | `src/arona-clicker/services/map/map-effect-receipt-common.ts:identityKey` | 0951 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:sourceKeyFor` | `src/arona-clicker/services/map/map-effect-receipt-common.ts:sourceKeyFor` | 0951 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:PreparedTagCountLookup` | `src/arona-clicker/services/map/map-effect-receipt-common.ts:PreparedTagCountLookup` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:validIdentity` | `src/arona-clicker/services/map/map-effect-receipt-common.ts:validIdentity` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:SourceInfo` | `src/arona-clicker/services/map/map-effect-receipt-common.ts:SourceInfo` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:normalizeProgramAction` | `src/arona-clicker/services/map/map-effect-receipt-common.ts:normalizeProgramAction` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:rulesFor` | `src/arona-clicker/services/map/map-effect-receipt-common.ts:rulesFor` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:rulesFor.visit` | `src/arona-clicker/services/map/map-effect-receipt-common.ts:rulesFor.visit` | 0951 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:rulesFor.condition` | `src/arona-clicker/services/map/map-effect-receipt-common.ts:rulesFor.condition` | 0951 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:isE2Instruction` | `src/arona-clicker/services/map/map-effect-receipt-common.ts:isE2Instruction` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:e2InstructionRefs` | `src/arona-clicker/services/map/map-effect-receipt-common.ts:e2InstructionRefs` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:initialLocals` | `src/arona-clicker/services/map/map-effect-receipt-common.ts:initialLocals` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:settlementRows` | `src/arona-clicker/services/map/map-effect-receipt-common.ts:settlementRows` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:settlementSource` | `src/arona-clicker/services/map/map-effect-receipt-common.ts:settlementSource` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:changeIdentity` | `src/arona-clicker/services/map/map-effect-receipt-common.ts:changeIdentity` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:hasLiveSuccessor` | `src/arona-clicker/services/map/map-effect-receipt-common.ts:hasLiveSuccessor` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:receiptRowFor` | `src/arona-clicker/services/map/map-effect-receipt-common.ts:receiptRowFor` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:encounterMatchesScope` | `src/arona-clicker/services/map/map-effect-receipt-common.ts:encounterMatchesScope` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:reverseStatusApplyTrace` | `src/arona-clicker/services/map/map-effect-receipt-e2.ts:reverseStatusApplyTrace` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:reverseStatusApplyTrace.matching` | `src/arona-clicker/services/map/map-effect-receipt-e2.ts:reverseStatusApplyTrace.matching` | 0951 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:validateStatusApplyEvidence` | `src/arona-clicker/services/map/map-effect-receipt-e2.ts:validateStatusApplyEvidence` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:validateE2BatchStructures` | `src/arona-clicker/services/map/map-effect-receipt-e2.ts:validateE2BatchStructures` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:receiptLocalState` | `src/arona-clicker/services/map/map-effect-receipt-e2.ts:receiptLocalState` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:validateE2PlanReplay` | `src/arona-clicker/services/map/map-effect-receipt-e2.ts:validateE2PlanReplay` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:validateE2PlanReplay.mutableLocals` | `src/arona-clicker/services/map/map-effect-receipt-e2.ts:validateE2PlanReplay.mutableLocals` | 0951 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:HpRange` | `src/arona-clicker/services/map/map-effect-receipt-hp.ts:HpRange` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:hpActorKey` | `src/arona-clicker/services/map/map-effect-receipt-hp.ts:hpActorKey` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:hpCap` | `src/arona-clicker/services/map/map-effect-receipt-hp.ts:hpCap` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:hpInstructionIdentity` | `src/arona-clicker/services/map/map-effect-receipt-hp.ts:hpInstructionIdentity` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:hpProjectionMatches` | `src/arona-clicker/services/map/map-effect-receipt-hp.ts:hpProjectionMatches` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:clampHp` | `src/arona-clicker/services/map/map-effect-receipt-hp.ts:clampHp` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:validateHpProjection` | `src/arona-clicker/services/map/map-effect-receipt-hp.ts:validateHpProjection` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:validateHpProjection.getInstructions` | `src/arona-clicker/services/map/map-effect-receipt-hp.ts:validateHpProjection.getInstructions` | 0951 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:validateHpProjection.rowFor` | `src/arona-clicker/services/map/map-effect-receipt-hp.ts:validateHpProjection.rowFor` | 0951 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:validateHpProjection.processSource` | `src/arona-clicker/services/map/map-effect-receipt-hp.ts:validateHpProjection.processSource` | 0951 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:validateHpProjection.applyHp` | `src/arona-clicker/services/map/map-effect-receipt-hp.ts:validateHpProjection.applyHp` | 0951 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:validateHpProjection.byPhase` | `src/arona-clicker/services/map/map-effect-receipt-hp.ts:validateHpProjection.byPhase` | 0951 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:validateCurrentSnapshot` | `src/arona-clicker/services/map/map-effect-receipt-hp.ts:validateCurrentSnapshot` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:balanceFromContext` | `src/arona-clicker/services/map/map-effect-receipt-resource.ts:balanceFromContext` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:validateResourceProjection` | `src/arona-clicker/services/map/map-effect-receipt-resource.ts:validateResourceProjection` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:validateResourceProjection.verifyRow` | `src/arona-clicker/services/map/map-effect-receipt-resource.ts:validateResourceProjection.verifyRow` | 0951 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:validatePrepareCostProjection` | `src/arona-clicker/services/map/map-effect-receipt-resource.ts:validatePrepareCostProjection` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:validatePrepareCostProjection.targetKey` | `src/arona-clicker/services/map/map-effect-receipt-resource.ts:validatePrepareCostProjection.targetKey` | 0951 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:validatePrepareCostProjection.rowKey` | `src/arona-clicker/services/map/map-effect-receipt-resource.ts:validatePrepareCostProjection.rowKey` | 0951 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:validatePrepareCostProjection.sourceOf` | `src/arona-clicker/services/map/map-effect-receipt-resource.ts:validatePrepareCostProjection.sourceOf` | 0951 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:validatePrepareCostProjection.prepareFor` | `src/arona-clicker/services/map/map-effect-receipt-resource.ts:validatePrepareCostProjection.prepareFor` | 0951 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:validatePrepareCostProjection.addDiscount` | `src/arona-clicker/services/map/map-effect-receipt-resource.ts:validatePrepareCostProjection.addDiscount` | 0951 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:validatePrepareCostProjection.validateCost` | `src/arona-clicker/services/map/map-effect-receipt-resource.ts:validatePrepareCostProjection.validateCost` | 0951 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:tagRefPath` | `src/arona-clicker/services/map/map-effect-receipt-sources.ts:tagRefPath` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:tagRefMatches` | `src/arona-clicker/services/map/map-effect-receipt-sources.ts:tagRefMatches` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:preparedPartyTagSourcesFromReceipt` | `src/arona-clicker/services/map/map-effect-receipt-sources.ts:preparedPartyTagSourcesFromReceipt` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:receiptPreparedTagCountLookup` | `src/arona-clicker/services/map/map-effect-receipt-sources.ts:receiptPreparedTagCountLookup` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:parseCardInfo` | `src/arona-clicker/services/map/map-effect-receipt-sources.ts:parseCardInfo` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:cardReceiver` | `src/arona-clicker/services/map/map-effect-receipt-sources.ts:cardReceiver` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:roleMatchesOwner` | `src/arona-clicker/services/map/map-effect-receipt-sources.ts:roleMatchesOwner` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:candidateActionIdsForOwner` | `src/arona-clicker/services/map/map-effect-receipt-sources.ts:candidateActionIdsForOwner` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:cardIsCandidate` | `src/arona-clicker/services/map/map-effect-receipt-sources.ts:cardIsCandidate` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:cardIsAllowedForSource` | `src/arona-clicker/services/map/map-effect-receipt-sources.ts:cardIsAllowedForSource` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:targetIsLegal` | `src/arona-clicker/services/map/map-effect-receipt-sources.ts:targetIsLegal` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:sourceInfos` | `src/arona-clicker/services/map/map-effect-receipt-sources.ts:sourceInfos` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:effectReplaySources` | `src/arona-clicker/services/map/map-effect-receipt-sources.ts:effectReplaySources` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:effectReplaySources.addRow` | `src/arona-clicker/services/map/map-effect-receipt-sources.ts:effectReplaySources.addRow` | 0951 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:sourceIsLegal` | `src/arona-clicker/services/map/map-effect-receipt-sources.ts:sourceIsLegal` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:targetFromSettlement` | `src/arona-clicker/services/map/map-effect-receipt-sources.ts:targetFromSettlement` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:expectedSourceIdentity` | `src/arona-clicker/services/map/map-effect-receipt-sources.ts:expectedSourceIdentity` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:validateSettlementShapes` | `src/arona-clicker/services/map/map-effect-receipt-sources.ts:validateSettlementShapes` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:validateSettlementShapes.checkRows` | `src/arona-clicker/services/map/map-effect-receipt-sources.ts:validateSettlementShapes.checkRows` | 0951 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:evaluateLeaf` | `src/arona-clicker/services/map/map-effect-receipt-state.ts:evaluateLeaf` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:validateGuard` | `src/arona-clicker/services/map/map-effect-receipt-state.ts:validateGuard` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:comparePreparedTagCount` | `src/arona-clicker/services/map/map-effect-receipt-state.ts:comparePreparedTagCount` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:compareKnownRead` | `src/arona-clicker/services/map/map-effect-receipt-state.ts:compareKnownRead` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:canonicalVisits` | `src/arona-clicker/services/map/map-effect-receipt-state.ts:canonicalVisits` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:canonicalVisits.walkStatements` | `src/arona-clicker/services/map/map-effect-receipt-state.ts:canonicalVisits.walkStatements` | 0951 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:validateStateTrace` | `src/arona-clicker/services/map/map-effect-receipt-state.ts:validateStateTrace` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-effect-receipt-validator.ts:validatePlannedLocals` | `src/arona-clicker/services/map/map-effect-receipt-state.ts:validatePlannedLocals` | 0951 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:MapRunService.commitEncounterRound` | `src/arona-clicker/services/map/map-encounter-commit-assembly.ts:assembleEncounterCommit` | 0949 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/arona-clicker/services/map/map-run-service.ts:restoreEncounterSnapshot` | `src/arona-clicker/services/map/map-encounter-draft-restore.ts:restoreEncounterTargetSelections` | 0950 | reviewed responsibility slice; not equivalent whole body | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:restoreEncounterSnapshot` | `src/arona-clicker/services/map/map-encounter-draft-restore.ts:restoreEncounterActionDrafts` | 0950 | reviewed responsibility slice; not equivalent whole body | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:restoreAg1EncounterCommitReceipt` | `src/arona-clicker/services/map/map-encounter-history-restore.ts:restoreAg1EncounterCommitReceipt` | 0950 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:restoreAg1EncounterCommitReceipt.checkRows` | `src/arona-clicker/services/map/map-encounter-history-restore.ts:restoreAg1EncounterCommitReceipt.checkRows` | 0950 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveEncounterCommitPlan` | `src/arona-clicker/services/map/map-encounter-plan.ts:resolveEncounterCommitPlan` | 0948 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:restoreEncounterCommitReceipt` | `src/arona-clicker/services/map/map-encounter-receipt-header.ts:readEncounterReceiptHeader` | 0950 | reviewed responsibility slice; not equivalent whole body | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:restoreActorlessSourceSettlement` | `src/arona-clicker/services/map/map-encounter-receipt-settlements.ts:restoreActorlessSourceSettlement` | 0950 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:restoreActorlessSourceSettlement` | `src/arona-clicker/services/map/map-encounter-receipt-settlements.ts:restoreActorlessSourceSettlement` | 0950 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:restoreActorlessSourceSettlement` | `src/arona-clicker/services/map/map-encounter-receipt-settlements.ts:restoreActorlessSourceSettlement` | 0950 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:restoreEncounterCommitReceipt` | `src/arona-clicker/services/map/map-encounter-restore.ts:restoreEncounterCommitReceipt` | 0950 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:restoreEncounterSnapshot` | `src/arona-clicker/services/map/map-encounter-restore.ts:restoreEncounterSnapshot` | 0950 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:settlementUnitTarget` | `src/arona-clicker/services/map/map-encounter-settlement.ts:settlementUnitTarget` | 0949 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:normalizeMapRunActionEffects` | `src/arona-clicker/services/map/map-encounter-settlement.ts:normalizeMapRunActionEffects` | 0949 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:settlementChangesFor` | `src/arona-clicker/services/map/map-encounter-settlement.ts:settlementChangesFor` | 0949 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:freezeCommitSettlements` | `src/arona-clicker/services/map/map-encounter-settlement.ts:freezeCommitSettlements` | 0949 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:isActorlessSourceAction` | `src/arona-clicker/services/map/map-encounter-settlement.ts:isActorlessSourceAction` | 0949 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:isActorlessSourceAction.hasSourceActorResourceChange` | `src/arona-clicker/services/map/map-encounter-settlement.ts:isActorlessSourceAction.hasSourceActorResourceChange` | 0949 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:actionHasE2HpExpansion` | `src/arona-clicker/services/map/map-encounter-settlement.ts:actionHasE2HpExpansion` | 0949 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:actionHasE2HpExpansion.visit` | `src/arona-clicker/services/map/map-encounter-settlement.ts:actionHasE2HpExpansion.visit` | 0949 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:restoreHpChangeEntries` | `src/arona-clicker/services/map/map-encounter-settlement.ts:restoreHpChangeEntries` | 0949 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:actorlessSourceAction` | `src/arona-clicker/services/map/map-encounter-settlement.ts:actorlessSourceAction` | 0949 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:parseSourceTarget` | `src/arona-clicker/services/map/map-encounter-settlement.ts:parseSourceTarget` | 0949 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:validateSourceTarget` | `src/arona-clicker/services/map/map-encounter-settlement.ts:validateSourceTarget` | 0949 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:validateAdditionalSourceTarget` | `src/arona-clicker/services/map/map-encounter-settlement.ts:validateAdditionalSourceTarget` | 0949 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveGroupedEncounterCommitPlan.sourceTargetIds` | `src/arona-clicker/services/map/map-grouped-encounter-actions.ts:planGroupedActorless.sourceTargetIds` | 0949 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveGroupedEncounterCommitPlan.pushEnemySkip` | `src/arona-clicker/services/map/map-grouped-encounter-actions.ts:planGroupedEnemies.pushEnemySkip` | 0949 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveGroupedEncounterCommitPlan` | `src/arona-clicker/services/map/map-grouped-encounter-actions.ts:planGroupedParty` | 0949 | reviewed responsibility slice; not equivalent whole body | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveGroupedEncounterCommitPlan` | `src/arona-clicker/services/map/map-grouped-encounter-actions.ts:planGroupedActorless` | 0949 | reviewed responsibility slice; not equivalent whole body | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveGroupedEncounterCommitPlan` | `src/arona-clicker/services/map/map-grouped-encounter-actions.ts:planGroupedEnemies` | 0949 | reviewed responsibility slice; not equivalent whole body | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveGroupedEncounterCommitPlan.addRequiredCosts` | `src/arona-clicker/services/map/map-grouped-encounter-ledger.ts:createGroupedResourceLedger.addRequiredCosts` | 0949 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveGroupedEncounterCommitPlan.applyEnemyResourceChanges` | `src/arona-clicker/services/map/map-grouped-encounter-ledger.ts:createGroupedResourceLedger.applyEnemyResourceChanges` | 0949 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveGroupedEncounterCommitPlan.enemyActionCostsArePayable` | `src/arona-clicker/services/map/map-grouped-encounter-ledger.ts:createGroupedResourceLedger.enemyActionCostsArePayable` | 0949 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveGroupedEncounterCommitPlan` | `src/arona-clicker/services/map/map-grouped-encounter-ledger.ts:createGroupedResourceLedger` | 0949 | reviewed responsibility slice; not equivalent whole body | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveGroupedEncounterCommitPlan` | `src/arona-clicker/services/map/map-grouped-encounter-plan.ts:resolveGroupedEncounterCommitPlan` | 0948 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveGroupedEncounterCommitPlan.isDefeated` | `src/arona-clicker/services/map/map-grouped-encounter-plan.ts:resolveGroupedEncounterCommitPlan.isDefeated` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveGroupedEncounterCommitPlan.allEnemiesDefeated` | `src/arona-clicker/services/map/map-grouped-encounter-plan.ts:resolveGroupedEncounterCommitPlan.allEnemiesDefeated` | 0948 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveGroupedEncounterCommitPlan.programSourceKey` | `src/arona-clicker/services/map/map-grouped-encounter-program.ts:createGroupedProgramProjection.programSourceKey` | 0949 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveGroupedEncounterCommitPlan.planProgramSource` | `src/arona-clicker/services/map/map-grouped-encounter-program.ts:createGroupedProgramProjection.planProgramSource` | 0949 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveGroupedEncounterCommitPlan.programHpChanges` | `src/arona-clicker/services/map/map-grouped-encounter-program.ts:createGroupedProgramProjection.programHpChanges` | 0949 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveGroupedEncounterCommitPlan` | `src/arona-clicker/services/map/map-grouped-encounter-program.ts:createGroupedProgramProjection` | 0949 | reviewed responsibility slice; not equivalent whole body | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveGroupedEncounterCommitPlan.attachProgramResourceEntry` | `src/arona-clicker/services/map/map-grouped-encounter-trace.ts:createGroupedTrace.attachProgramResourceEntry` | 0949 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveGroupedEncounterCommitPlan.recordProgramResourceSettlement` | `src/arona-clicker/services/map/map-grouped-encounter-trace.ts:createGroupedTrace.recordProgramResourceSettlement` | 0949 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveGroupedEncounterCommitPlan.recordProgramVisit` | `src/arona-clicker/services/map/map-grouped-encounter-trace.ts:createGroupedTrace.recordProgramVisit` | 0949 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveGroupedEncounterCommitPlan.cardReceiverFor` | `src/arona-clicker/services/map/map-grouped-encounter-trace.ts:createGroupedTrace.cardReceiverFor` | 0949 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveGroupedEncounterCommitPlan.appendPrepareMetadata` | `src/arona-clicker/services/map/map-grouped-encounter-trace.ts:createGroupedTrace.appendPrepareMetadata` | 0949 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveGroupedEncounterCommitPlan` | `src/arona-clicker/services/map/map-grouped-encounter-trace.ts:createGroupedTrace` | 0949 | reviewed responsibility slice; not equivalent whole body | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:stableReceiptValue` | `src/arona-clicker/services/map/map-restore-equality.ts:stableReceiptValue` | 0950 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:sameReceiptValue` | `src/arona-clicker/services/map/map-restore-equality.ts:sameReceiptValue` | 0950 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:copyMapRunFacts` | `src/arona-clicker/services/map/map-run-facts.ts:copyMapRunFacts` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:isRecord` | `src/arona-clicker/services/map/map-run-facts.ts:isRecord` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:gameplayMapUsesStatusRemove` | `src/arona-clicker/services/map/map-run-facts.ts:gameplayMapUsesStatusRemove` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:gameplayMapUsesStatusRemove.contains` | `src/arona-clicker/services/map/map-run-facts.ts:gameplayMapUsesStatusRemove.contains` | 0947 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:gameplayMapUsesMapRunStatus` | `src/arona-clicker/services/map/map-run-facts.ts:gameplayMapUsesMapRunStatus` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:gameplayMapUsesStatusDamageReward` | `src/arona-clicker/services/map/map-run-facts.ts:gameplayMapUsesStatusDamageReward` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:mapRunStatusIdentityKey` | `src/arona-clicker/services/map/map-run-facts.ts:mapRunStatusIdentityKey` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:gameplayMapStatusReceiptVersion` | `src/arona-clicker/services/map/map-run-facts.ts:gameplayMapStatusReceiptVersion` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:isNonEmptyId` | `src/arona-clicker/services/map/map-run-facts.ts:isNonEmptyId` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:exactKeys` | `src/arona-clicker/services/map/map-run-facts.ts:exactKeys` | 0947 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:initializeMapRunFacts` | `src/arona-clicker/services/map/map-run-facts.ts:initializeMapRunFacts` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:restoreMapRunFacts` | `src/arona-clicker/services/map/map-run-facts.ts:restoreMapRunFacts` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:restoreMapRunStatuses` | `src/arona-clicker/services/map/map-run-facts.ts:restoreMapRunStatuses` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:hasFactGatedCandidatePools` | `src/arona-clicker/services/map/map-run-facts.ts:hasFactGatedCandidatePools` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:copyCandidateSourceSnapshot` | `src/arona-clicker/services/map/map-run-facts.ts:copyCandidateSourceSnapshot` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:createCandidateSourceSnapshot` | `src/arona-clicker/services/map/map-run-facts.ts:createCandidateSourceSnapshot` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:restoreCandidateSourceSnapshot` | `src/arona-clicker/services/map/map-run-facts.ts:restoreCandidateSourceSnapshot` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:isUniqueIdArray` | `src/arona-clicker/services/map/map-run-facts.ts:isUniqueIdArray` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:isPartySnapshot` | `src/arona-clicker/services/map/map-run-facts.ts:isPartySnapshot` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:projectPartySnapshot` | `src/arona-clicker/services/map/map-run-facts.ts:projectPartySnapshot` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:rejectRestore` | `src/arona-clicker/services/map/map-run-facts.ts:rejectRestore` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:compareIds` | `src/arona-clicker/services/map/map-run-facts.ts:compareIds` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:validChoiceKey` | `src/arona-clicker/services/map/map-run-facts.ts:validChoiceKey` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:ResolvedMap` | `src/arona-clicker/services/map/map-run-model.ts:ResolvedMap` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:ResolveCharacterIdForVariant` | `src/arona-clicker/services/map/map-run-model.ts:ResolveCharacterIdForVariant` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:MutableMapRun` | `src/arona-clicker/services/map/map-run-model.ts:MutableMapRun` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:MapRunSlot` | `src/arona-clicker/services/map/map-run-model.ts:MapRunSlot` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:preparedMapRestore` | `src/arona-clicker/services/map/map-run-model.ts:preparedMapRestore` | 0947 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:PreparedMapRunRestore` | `src/arona-clicker/services/map/map-run-model.ts:PreparedMapRunRestore` | 0947 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:MapRunRestorePreparation` | `src/arona-clicker/services/map/map-run-model.ts:MapRunRestorePreparation` | 0947 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:MapRunEncounterCommitPlan` | `src/arona-clicker/services/map/map-run-model.ts:MapRunEncounterCommitPlan` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:PreparedMapRunEncounterCommit` | `src/arona-clicker/services/map/map-run-model.ts:PreparedMapRunEncounterCommit` | 0947 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:PreparedMapRunEncounterCommitState` | `src/arona-clicker/services/map/map-run-model.ts:PreparedMapRunEncounterCommitState` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:CreateEncounterSnapshotOptions` | `src/arona-clicker/services/map/map-run-model.ts:CreateEncounterSnapshotOptions` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:EnteredNodeState` | `src/arona-clicker/services/map/map-run-model.ts:EnteredNodeState` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:ActivityAdvanceResult` | `src/arona-clicker/services/map/map-run-model.ts:ActivityAdvanceResult` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:SettlementActor` | `src/arona-clicker/services/map/map-run-model.ts:SettlementActor` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:SettlementUnitTarget` | `src/arona-clicker/services/map/map-run-model.ts:SettlementUnitTarget` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:MapRunError` | `src/arona-clicker/services/map/map-run-model.ts:MapRunError` | 0947 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:getMapDefinitionAtNode` | `src/arona-clicker/services/map/map-run-node.ts:getMapDefinitionAtNode` | 0947 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:candidateActionIdsFor` | `src/arona-clicker/services/map/map-run-node.ts:candidateActionIdsFor` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:nodeActivities` | `src/arona-clicker/services/map/map-run-node.ts:nodeActivities` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:encounterRounds` | `src/arona-clicker/services/map/map-run-node.ts:encounterRounds` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:activityKind` | `src/arona-clicker/services/map/map-run-node.ts:activityKind` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:activityCompletedKey` | `src/arona-clicker/services/map/map-run-node.ts:activityCompletedKey` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveNodeEncounter` | `src/arona-clicker/services/map/map-run-node.ts:resolveNodeEncounter` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:resolveNodeShop` | `src/arona-clicker/services/map/map-run-node.ts:resolveNodeShop` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:nextUnfinishedActivityIndex` | `src/arona-clicker/services/map/map-run-node.ts:nextUnfinishedActivityIndex` | 0947 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:freezeShopCosts` | `src/arona-clicker/services/map/map-run-node.ts:freezeShopCosts` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:freezeShopEffects` | `src/arona-clicker/services/map/map-run-node.ts:freezeShopEffects` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:initializeEncounterSeed` | `src/arona-clicker/services/map/map-run-node.ts:initializeEncounterSeed` | 0947 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:nextActivityRandomState` | `src/arona-clicker/services/map/map-run-node.ts:nextActivityRandomState` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:createEncounterSnapshot` | `src/arona-clicker/services/map/map-run-node.ts:createEncounterSnapshot` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:openNodeContent` | `src/arona-clicker/services/map/map-run-node.ts:openNodeContent` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:advanceCompletedActivity` | `src/arona-clicker/services/map/map-run-node.ts:advanceCompletedActivity` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:encounterCompletionSatisfied` | `src/arona-clicker/services/map/map-run-node.ts:encounterCompletionSatisfied` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:encounterCompletionSatisfied.annotateCondition` | `src/arona-clicker/services/map/map-run-node.ts:encounterCompletionSatisfied.annotateCondition` | 0947 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:encounterHasProgramActions` | `src/arona-clicker/services/map/map-run-node.ts:encounterHasProgramActions` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:MapRunService.successResultFor` | `src/arona-clicker/services/map/map-run-progression.ts:successResultFor` | 0952 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:actorResourceKey` | `src/arona-clicker/services/map/map-run-resources.ts:actorResourceKey` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:invalidMapResourceDefinition` | `src/arona-clicker/services/map/map-run-resources.ts:invalidMapResourceDefinition` | 0947 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:initialResourceBalances` | `src/arona-clicker/services/map/map-run-resources.ts:initialResourceBalances` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:initialPartyHp` | `src/arona-clicker/services/map/map-run-resources.ts:initialPartyHp` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:partyHpCaps` | `src/arona-clicker/services/map/map-run-resources.ts:partyHpCaps` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:initialPartyAgility` | `src/arona-clicker/services/map/map-run-resources.ts:initialPartyAgility` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:initialEnemyAgility` | `src/arona-clicker/services/map/map-run-resources.ts:initialEnemyAgility` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:restoreAgilitySnapshot` | `src/arona-clicker/services/map/map-run-resources.ts:restoreAgilitySnapshot` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:partyHealthForHandDraw` | `src/arona-clicker/services/map/map-run-resources.ts:partyHealthForHandDraw` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:restoreActorResourceBalances` | `src/arona-clicker/services/map/map-run-resources.ts:restoreActorResourceBalances` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:restoreTeamResourceBalances` | `src/arona-clicker/services/map/map-run-resources.ts:restoreTeamResourceBalances` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:restorePartyHp` | `src/arona-clicker/services/map/map-run-resources.ts:restorePartyHp` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:hasInvalidActiveEncounterNodeAlias` | `src/arona-clicker/services/map/map-run-restore.ts:hasInvalidActiveEncounterNodeAlias` | 0950 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:sameShopRows` | `src/arona-clicker/services/map/map-run-restore.ts:sameShopRows` | 0950 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:restoreShopPurchaseReceipt` | `src/arona-clicker/services/map/map-run-restore.ts:restoreShopPurchaseReceipt` | 0950 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:restoreAcceptedMapStep` | `src/arona-clicker/services/map/map-run-restore.ts:restoreAcceptedMapStep` | 0950 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:restoreRunState` | `src/arona-clicker/services/map/map-run-restore.ts:restoreRunState` | 0950 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:MapRunService.checkShopToken` | `src/arona-clicker/services/map/map-run-shop.ts:checkShopToken` | 0952 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:MapRunService.requireShopDraft` | `src/arona-clicker/services/map/map-run-shop.ts:requireShopDraft` | 0952 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:MapRunService.leaveShop` | `src/arona-clicker/services/map/map-run-shop.ts:planShopDeparture` | 0952 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/arona-clicker/services/map/map-run-service.ts:snapshotOf` | `src/arona-clicker/services/map/map-run-snapshot.ts:snapshotOf` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:snapshotOf.freezeStatusTrace` | `src/arona-clicker/services/map/map-run-snapshot.ts:snapshotOf.freezeStatusTrace` | 0947 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:snapshotOf.freezeStatusRemoveTrace` | `src/arona-clicker/services/map/map-run-snapshot.ts:snapshotOf.freezeStatusRemoveTrace` | 0947 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:snapshotOf.cloneReceipt` | `src/arona-clicker/services/map/map-run-snapshot.ts:snapshotOf.cloneReceipt` | 0947 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:freezeAccepted` | `src/arona-clicker/services/map/map-run-snapshot.ts:freezeAccepted` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:inspectMapStep` | `src/arona-clicker/services/map/map-run-snapshot.ts:inspectMapStep` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:recordMapStep` | `src/arona-clicker/services/map/map-run-snapshot.ts:recordMapStep` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:cloneSourceTarget` | `src/arona-clicker/services/map/map-run-snapshot.ts:cloneSourceTarget` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:copySchedulerStartSnapshot` | `src/arona-clicker/services/map/map-run-snapshot.ts:copySchedulerStartSnapshot` | 0947 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:copyShieldLedger` | `src/arona-clicker/services/map/map-run-snapshot.ts:copyShieldLedger` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:restoreShieldLedger` | `src/arona-clicker/services/map/map-run-snapshot.ts:restoreShieldLedger` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:freezeShieldTraceEntry` | `src/arona-clicker/services/map/map-run-snapshot.ts:freezeShieldTraceEntry` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:freezeTriggerTraceEntry` | `src/arona-clicker/services/map/map-run-snapshot.ts:freezeTriggerTraceEntry` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:freezeStatusExpiryTriggerTraceEntry` | `src/arona-clicker/services/map/map-run-snapshot.ts:freezeStatusExpiryTriggerTraceEntry` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:freezeDamageRewardStatus` | `src/arona-clicker/services/map/map-run-snapshot.ts:freezeDamageRewardStatus` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:schedulerStartSnapshotOf` | `src/arona-clicker/services/map/map-run-snapshot.ts:schedulerStartSnapshotOf` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:freezeActiveActivity` | `src/arona-clicker/services/map/map-run-snapshot.ts:freezeActiveActivity` | 0947 | same normalized declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:freezeProgramSource` | `src/arona-clicker/services/map/map-run-snapshot.ts:freezeProgramSource` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:freezeProgramTraceEntry` | `src/arona-clicker/services/map/map-run-snapshot.ts:freezeProgramTraceEntry` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:freezeMapEffectStatusRemoveTrace` | `src/arona-clicker/services/map/map-run-snapshot.ts:freezeMapEffectStatusRemoveTrace` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:freezeMapEffectStatusConsumeTrace` | `src/arona-clicker/services/map/map-run-snapshot.ts:freezeMapEffectStatusConsumeTrace` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:freezeMapEffectStatusCategoryRemoveTrace` | `src/arona-clicker/services/map/map-run-snapshot.ts:freezeMapEffectStatusCategoryRemoveTrace` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/map/map-run-service.ts:freezeEnemyActionSettlements` | `src/arona-clicker/services/map/map-run-snapshot.ts:freezeEnemyActionSettlements` | 0947 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:toResolution` | `src/arona-clicker/services/operation/operation-resolution-write.ts:toResolution` | 0954 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:resolutionTargetKey` | `src/arona-clicker/services/operation/operation-resolution-write.ts:resolutionTargetKey` | 0954 | same normalized declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:applyResolutionChanges` | `src/arona-clicker/services/operation/operation-resolution-write.ts:applyResolutionChanges` | 0954 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:applyResolutionMembershipChanges` | `src/arona-clicker/services/operation/operation-resolution-write.ts:applyResolutionMembershipChanges` | 0954 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:applyResolutionPositionChanges` | `src/arona-clicker/services/operation/operation-resolution-write.ts:applyResolutionPositionChanges` | 0954 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:validateMembershipChanges` | `src/arona-clicker/services/operation/operation-resolution-write.ts:validateMembershipChanges` | 0954 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:OperationRewardPreparation` | `src/arona-clicker/services/operation/operation-reward-claim.ts:OperationRewardPreparation` | 0954 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:terminalReward` | `src/arona-clicker/services/operation/operation-reward-claim.ts:terminalReward` | 0954 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:sameAwardEvidence` | `src/arona-clicker/services/operation/operation-reward-claim.ts:sameAwardEvidence` | 0954 | same normalized declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:matchesRewardAward` | `src/arona-clicker/services/operation/operation-reward-claim.ts:matchesRewardAward` | 0954 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:OperationRuntimeService.prepareOutcomeReward` | `src/arona-clicker/services/operation/operation-reward-claim.ts:prepareOperationReward` | 0954 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:OperationRuntimeService.start` | `src/arona-clicker/services/operation/operation-run-admission.ts:validateRunStart` | 0953 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:OperationRuntimeService.start` | `src/arona-clicker/services/operation/operation-run-admission.ts:initializeRun` | 0953 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:sameKeys` | `src/arona-clicker/services/operation/operation-run-checkpoint-validation.ts:sameKeys` | 0955 | same normalized declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:validIds` | `src/arona-clicker/services/operation/operation-run-checkpoint-validation.ts:validIds` | 0955 | same normalized declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:validateRestoredRun` | `src/arona-clicker/services/operation/operation-run-checkpoint-validation.ts:validateRestoredRun` | 0955 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:validateRestoredRun.includeTimelineSequence` | `src/arona-clicker/services/operation/operation-run-checkpoint-validation.ts:validateRunTimeline.includeTimelineSequence` | 0955 | same normalized declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:validateAcceptedStep` | `src/arona-clicker/services/operation/operation-run-checkpoint-validation.ts:validateAcceptedStep` | 0955 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:validateAcceptedStep.choices` | `src/arona-clicker/services/operation/operation-run-checkpoint-validation.ts:validateAcceptedStep.choices` | 0955 | same normalized declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:restoredPreparedBeat` | `src/arona-clicker/services/operation/operation-run-checkpoint-validation.ts:restoredPreparedBeat` | 0955 | same normalized declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:defineRules` | `src/arona-clicker/services/operation/operation-run-construction.ts:defineRules` | 0953 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:createRun` | `src/arona-clicker/services/operation/operation-run-construction.ts:createRun` | 0953 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:OperationRuntimeService.previewIntervention` | `src/arona-clicker/services/operation/operation-run-intervention.ts:previewInterventionForRun` | 0953 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:MutableActorState` | `src/arona-clicker/services/operation/operation-run-model.ts:MutableActorState` | 0953 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:MutableLocationProgress` | `src/arona-clicker/services/operation/operation-run-model.ts:MutableLocationProgress` | 0953 | same normalized declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:MutableRun` | `src/arona-clicker/services/operation/operation-run-model.ts:MutableRun` | 0953 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:RunRules` | `src/arona-clicker/services/operation/operation-run-model.ts:RunRules` | 0953 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:RunSlot` | `src/arona-clicker/services/operation/operation-run-model.ts:RunSlot` | 0953 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:deepCopy` | `src/arona-clicker/services/operation/operation-run-model.ts:deepCopy` | 0953 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:deepFreeze` | `src/arona-clicker/services/operation/operation-run-model.ts:deepFreeze` | 0953 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:frozenCopy` | `src/arona-clicker/services/operation/operation-run-model.ts:frozenCopy` | 0953 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:advanceTimelineSequence` | `src/arona-clicker/services/operation/operation-run-model.ts:advanceTimelineSequence` | 0953 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:advancePlanVersion` | `src/arona-clicker/services/operation/operation-run-model.ts:advancePlanVersion` | 0953 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:isInBounds` | `src/arona-clicker/services/operation/operation-run-model.ts:isInBounds` | 0953 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:OperationRuntimeError` | `src/arona-clicker/services/operation/operation-run-model.ts:OperationRuntimeError` | 0953 | same normalized declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:hasLocationOutcomeRules` | `src/arona-clicker/services/operation/operation-run-progress.ts:hasLocationOutcomeRules` | 0954 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:hasLocationOutcomePredicates` | `src/arona-clicker/services/operation/operation-run-progress.ts:hasLocationOutcomePredicates` | 0954 | same normalized declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:isUnboundedCombatDefeatSatisfied` | `src/arona-clicker/services/operation/operation-run-progress.ts:isUnboundedCombatDefeatSatisfied` | 0954 | same normalized declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:isCombatPartyDefeated` | `src/arona-clicker/services/operation/operation-run-progress.ts:isCombatPartyDefeated` | 0954 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:evaluateLocationProgress` | `src/arona-clicker/services/operation/operation-run-progress.ts:evaluateLocationProgress` | 0954 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:freezeEventResult` | `src/arona-clicker/services/operation/operation-run-progress.ts:freezeEventResult` | 0954 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:finalizeRunAtBoundary` | `src/arona-clicker/services/operation/operation-run-progress.ts:finalizeRunAtBoundary` | 0954 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:OperationRuntimeService.prepareRestoreSnapshot` | `src/arona-clicker/services/operation/operation-run-restore.ts:prepareRestoreCandidate` | 0955 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:currentSceneDefinition` | `src/arona-clicker/services/operation/operation-run-scene.ts:currentSceneDefinition` | 0953 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:sceneActionBatchesUsed` | `src/arona-clicker/services/operation/operation-run-scene.ts:sceneActionBatchesUsed` | 0953 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:setSceneActionBatchesUsed` | `src/arona-clicker/services/operation/operation-run-scene.ts:setSceneActionBatchesUsed` | 0953 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:eventContentForCurrentScene` | `src/arona-clicker/services/operation/operation-run-scene.ts:eventContentForCurrentScene` | 0953 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:completeCurrentSceneAfterCommit` | `src/arona-clicker/services/operation/operation-run-scene.ts:completeCurrentSceneAfterCommit` | 0953 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:hasLocationEntryCostRules` | `src/arona-clicker/services/operation/operation-run-scene.ts:hasLocationEntryCostRules` | 0953 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:applyLocationEntryCost` | `src/arona-clicker/services/operation/operation-run-scene.ts:applyLocationEntryCost` | 0953 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:preparedBeatPlansMatch` | `src/arona-clicker/services/operation/operation-run-tactical.ts:preparedBeatPlansMatch` | 0953 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:profileOrderedCharacterHand` | `src/arona-clicker/services/operation/operation-run-tactical.ts:profileOrderedCharacterHand` | 0953 | same normalized declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:preparationSnapshot` | `src/arona-clicker/services/operation/operation-run-tactical.ts:preparationSnapshot` | 0953 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:actionBlockReasonsForCandidate` | `src/arona-clicker/services/operation/operation-run-tactical.ts:actionBlockReasonsForCandidate` | 0953 | same normalized declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:resolveCharacterHands` | `src/arona-clicker/services/operation/operation-run-tactical.ts:resolveCharacterHands` | 0953 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:bindTacticalContentToCharacterHands` | `src/arona-clicker/services/operation/operation-run-tactical.ts:bindTacticalContentToCharacterHands` | 0953 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:refreshPreparedBeat` | `src/arona-clicker/services/operation/operation-run-tactical.ts:refreshPreparedBeat` | 0953 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:resolutionPlannerSnapshot` | `src/arona-clicker/services/operation/operation-run-tactical.ts:resolutionPlannerSnapshot` | 0953 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:OperationRuntimeService.applyActorChanges` | `src/arona-clicker/services/operation/operation-run-transitions.ts:applyActorChanges` | 0954 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:OperationRuntimeService.applyRouteChange` | `src/arona-clicker/services/operation/operation-run-transitions.ts:applyRouteChange` | 0954 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:OperationRuntimeService.commitBeat` | `src/arona-clicker/services/operation/operation-run-transitions.ts:prepareBeatTransition` | 0954 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:OperationRuntimeService.commitPreparedScene` | `src/arona-clicker/services/operation/operation-run-transitions.ts:prepareSceneTransition` | 0954 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:OperationRuntimeService.commitRouteTransition` | `src/arona-clicker/services/operation/operation-run-transitions.ts:prepareRouteTransition` | 0954 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:OperationRuntimeService.applyStateDelta` | `src/arona-clicker/services/operation/operation-run-transitions.ts:prepareDeltaTransition` | 0954 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:OperationRuntimeService.completeCurrentLocation` | `src/arona-clicker/services/operation/operation-run-transitions.ts:prepareLocationCompletion` | 0954 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:OperationRuntimeService.finish` | `src/arona-clicker/services/operation/operation-run-transitions.ts:prepareRunFinish` | 0954 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:planSceneActionBatchForSlot` | `src/arona-clicker/services/operation/operation-scene-planning.ts:planSceneActionBatchForSlot` | 0954 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:sceneActionBatchPreview` | `src/arona-clicker/services/operation/operation-scene-planning.ts:sceneActionBatchPreview` | 0954 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:inspectStep` | `src/arona-clicker/services/operation/operation-step-command.ts:inspectStep` | 0954 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:replayResolution` | `src/arona-clicker/services/operation/operation-step-command.ts:replayResolution` | 0954 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:sceneInput` | `src/arona-clicker/services/operation/operation-step-command.ts:sceneInput` | 0954 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:parseVersionCommand` | `src/arona-clicker/services/operation/operation-step-command.ts:parseVersionCommand` | 0954 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:assertCommandMatchesRun` | `src/arona-clicker/services/operation/operation-step-command.ts:assertCommandMatchesRun` | 0954 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:parseInterventionCommand` | `src/arona-clicker/services/operation/operation-step-command.ts:parseInterventionCommand` | 0954 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:parseRouteCommand` | `src/arona-clicker/services/operation/operation-step-command.ts:parseRouteCommand` | 0954 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:denseList` | `src/arona-clicker/services/operation/operation-step-command.ts:denseList` | 0954 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/operation/operation-runtime-service.ts:parseSceneActionBatchCommand` | `src/arona-clicker/services/operation/operation-step-command.ts:parseSceneActionBatchCommand` | 0954 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/progression/color-system.ts:deriveThemeTokens` | `src/arona-clicker/services/presentation/legacy-theme-rules.ts:deriveThemeTokens` | 0939 | same normalized declaration | 否 |
| `src/arona-clicker/services/progression/color-system.ts:deriveThemeTokens.derive` | `src/arona-clicker/services/presentation/legacy-theme-rules.ts:deriveThemeTokens.derive` | 0939 | same normalized declaration | 否 |
| `src/arona-clicker/services/progression/color-system.ts:primaryColorOf` | `src/arona-clicker/services/presentation/legacy-theme-rules.ts:primaryColorOf` | 0939 | same normalized declaration | 否 |
| `src/arona-clicker/services/progression/color-system.ts:resolveTheme` | `src/arona-clicker/services/presentation/legacy-theme-rules.ts:resolveTheme` | 0939 | same normalized declaration | 否 |
| `src/arona-clicker/services/progression/color-system.ts:themeContributionFromThemeDef` | `src/arona-clicker/services/presentation/legacy-theme-rules.ts:themeContributionFromThemeDef` | 0939 | same normalized declaration | 否 |
| `src/arona-clicker/services/progression/color-system.ts:storedThemeDef` | `src/arona-clicker/services/presentation/stored-theme-materialization.ts:storedThemeDef` | 0939 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/progression/color-system.ts:customThemeBase` | `src/arona-clicker/services/presentation/stored-theme-materialization.ts:customThemeBase` | 0939 | same identifier, changed declaration | 否 |
| `src/arona-clicker/state/state-mutation-service.ts:StateMutationService.gearCosts` | `src/arona-clicker/services/progression/gear-rules.ts:gearCosts` | 0938 | same identifier, changed declaration | 否 |
| `src/arona-clicker/runtime/runtime-game-instance.ts:GameInstance.previewStoryWithContent.startScene` | `src/arona-clicker/services/story/isolated-story-preview.ts:executePreview.startScene` | 0946 | same identifier, changed declaration | 否 |
| `src/arona-clicker/runtime/runtime-game-instance.ts:GameInstance.previewStoryWithContent.projectScene` | `src/arona-clicker/services/story/isolated-story-preview.ts:executePreview.projectScene` | 0946 | same normalized declaration | 否 |
| `src/arona-clicker/runtime/runtime-game-instance.ts:GameInstance.previewStoryWithContent.storyName` | `src/arona-clicker/services/story/isolated-story-preview.ts:executePreview.storyName` | 0946 | same normalized declaration | 否 |
| `src/arona-clicker/runtime/runtime-game-instance.ts:GameInstance.previewStoryWithContent.selectChannel` | `src/arona-clicker/services/story/isolated-story-preview.ts:executePreview.selectChannel` | 0946 | same normalized declaration | 否 |
| `src/arona-clicker/runtime/runtime-game-instance.ts:GameInstance.previewStoryWithContent.fromContext` | `src/arona-clicker/services/story/isolated-story-preview.ts:executePreview.fromContext` | 0946 | same identifier, changed declaration | 否 |
| `src/arona-clicker/runtime/runtime-game-instance.ts:GameInstance.previewStoryWithContent.startPlayback` | `src/arona-clicker/services/story/isolated-story-preview.ts:executePreview.startPlayback` | 0946 | same normalized declaration | 否 |
| `src/arona-clicker/runtime/runtime-game-instance.ts:GameInstance.previewStoryWithContent` | `src/arona-clicker/services/story/isolated-story-preview.ts:IsolatedStoryPreviewOwner` | 0946 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/arona-clicker/services/story/story-service.ts:CompletedAdvance` | `src/arona-clicker/services/story/story-completion.ts:CompletedAdvance` | 0944 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.completeSession` | `src/arona-clicker/services/story/story-completion.ts:commitStoryEnding` | 0944 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.completedRecord` | `src/arona-clicker/services/story/story-completion.ts:storyEnding` | 0944 | reviewed responsibility slice; not equivalent whole body | 否 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.completedResult` | `src/arona-clicker/services/story/story-completion.ts:projectStoryCompletion` | 0944 | reviewed responsibility slice; not equivalent whole body | 否 |
| `src/arona-clicker/services/story/story-service.ts:childWaitKey` | `src/arona-clicker/services/story/story-cursor-recovery.ts:childWaitKey` | 0945 | same normalized declaration | 否 |
| `src/arona-clicker/services/story/story-service.ts:childReturnId` | `src/arona-clicker/services/story/story-cursor-recovery.ts:childReturnId` | 0945 | same normalized declaration | 否 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.ownerFromCursorKey` | `src/arona-clicker/services/story/story-cursor-recovery.ts:ownerFromCursorKey` | 0945 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.validateCursors` | `src/arona-clicker/services/story/story-cursor-recovery.ts:StoryCursorRecovery.validateCursors` | 0945 | same identifier, changed declaration | 是 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.snapshot` | `src/arona-clicker/services/story/story-cursor-recovery.ts:StoryCursorRecovery.snapshot` | 0945 | same identifier, changed declaration | 是 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.emptySnapshot` | `src/arona-clicker/services/story/story-cursor-recovery.ts:StoryCursorRecovery.emptySnapshot` | 0945 | same identifier, changed declaration | 是 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.validateCursorSnapshot` | `src/arona-clicker/services/story/story-cursor-recovery.ts:StoryCursorRecovery.validateCursorSnapshot` | 0945 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.validateLastChoiceMetadata` | `src/arona-clicker/services/story/story-cursor-recovery.ts:StoryCursorRecovery.validateLastChoiceMetadata` | 0945 | same normalized declaration | 否 |
| `src/arona-clicker/services/story/story-entry-selection.ts:isStoryCursorSnapshot` | `src/arona-clicker/services/story/story-cursor-recovery.ts:isStoryCursorSnapshot` | 0945 | same normalized declaration | 否 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.handoffEffectStart` | `src/arona-clicker/services/story/story-effect-handoff.ts:handoffStoryEffectStart` | 0941 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/arona-clicker/services/story/story-service.ts:StoryEffectStartDiagnostic` | `src/arona-clicker/services/story/story-effect-queue.ts:StoryEffectStartDiagnostic` | 0941 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/story/story-service.ts:StoryEffectSweep` | `src/arona-clicker/services/story/story-effect-queue.ts:StoryEffectSweep` | 0941 | same normalized declaration | 否 |
| `src/arona-clicker/services/story/story-service.ts:StoryEffectWake` | `src/arona-clicker/services/story/story-effect-queue.ts:StoryEffectWake` | 0941 | same normalized declaration | 否 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.state` | `src/arona-clicker/services/story/story-effect-queue.ts:StoryEffectQueue.state` | 0941 | same identifier, changed declaration | 是 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.getStartRequestResult` | `src/arona-clicker/services/story/story-effect-queue.ts:StoryEffectQueue.getStartRequestResult` | 0941 | same normalized declaration | 是 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.dispose` | `src/arona-clicker/services/story/story-effect-queue.ts:StoryEffectQueue.dispose` | 0941 | same identifier, changed declaration | 是 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.cancelEffectWake` | `src/arona-clicker/services/story/story-effect-queue.ts:StoryEffectQueue.cancelEffectWake` | 0941 | same normalized declaration | 否 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.permitIsValid` | `src/arona-clicker/services/story/story-effect-queue.ts:StoryEffectQueue.permitIsValid` | 0941 | same normalized declaration | 否 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.scheduleCommittedStarts` | `src/arona-clicker/services/story/story-effect-queue.ts:StoryEffectQueue.scheduleCommittedStarts` | 0941 | same identifier, changed declaration | 是 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.hasUnrecordedRetryGate` | `src/arona-clicker/services/story/story-effect-queue.ts:StoryEffectQueue.hasUnrecordedRetryGate` | 0941 | same normalized declaration | 是 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.recordExplicitRetryGate` | `src/arona-clicker/services/story/story-effect-queue.ts:StoryEffectQueue.recordExplicitRetryGate` | 0941 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.stageOutcome` | `src/arona-clicker/services/story/story-effect-queue.ts:StoryEffectQueue.stageOutcome` | 0941 | same identifier, changed declaration | 是 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.getEffectStartDiagnostics` | `src/arona-clicker/services/story/story-effect-queue.ts:StoryEffectQueue.getEffectStartDiagnostics` | 0941 | same normalized declaration | 是 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.consumePriorStoryStart` | `src/arona-clicker/services/story/story-effect-queue.ts:StoryEffectQueue.consumePriorStoryStart` | 0941 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.processCommittedStarts` | `src/arona-clicker/services/story/story-effect-queue.ts:StoryEffectQueue.processCommittedStarts` | 0941 | same identifier, changed declaration | 是 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.prepareEffectStart` | `src/arona-clicker/services/story/story-effect-request.ts:prepareEffectRequest` | 0941 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.completeSession` | `src/arona-clicker/services/story/story-effect-request.ts:prepareCompletionTailRequest` | 0941 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.resolveStartDocument` | `src/arona-clicker/services/story/story-entry-eligibility.ts:resolveStartDocument` | 0940 | same identifier, changed declaration | 是 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.hasCompletedStory` | `src/arona-clicker/services/story/story-entry-facts.ts:completedSettlementStory` | 0940 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.acceptInput` | `src/arona-clicker/services/story/story-input-receipts.ts:StoryInputReceipts` | 0943 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.advanceNode` | `src/arona-clicker/services/story/story-node-input.ts:advanceStoryNode` | 0943 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/arona-clicker/services/story/story-node-action-host.ts:isDeferredStoryPresentationEffect` | `src/arona-clicker/services/story/story-presentation-effect-policy.ts:isDeferredStoryPresentationEffect` | 0943 | same normalized declaration | 否 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.allSessions` | `src/arona-clicker/services/story/story-session-lifecycle.ts:StorySessionLifecycle.allSessions` | 0942 | same identifier, changed declaration | 是 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.failInstalledSession` | `src/arona-clicker/services/story/story-session-lifecycle.ts:StorySessionLifecycle.failInstalledSession` | 0942 | same identifier, changed declaration | 是 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.installSession` | `src/arona-clicker/services/story/story-session-lifecycle.ts:StorySessionLifecycle.installSession` | 0942 | same identifier, changed declaration | 是 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.endSession` | `src/arona-clicker/services/story/story-session-lifecycle.ts:StorySessionLifecycle.endSession` | 0942 | same identifier, changed declaration | 是 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.isCurrent` | `src/arona-clicker/services/story/story-session-lifecycle.ts:StorySessionLifecycle.isCurrent` | 0942 | same identifier, changed declaration | 是 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.sessionForSource` | `src/arona-clicker/services/story/story-session-lifecycle.ts:StorySessionLifecycle.sessionForSource` | 0942 | same identifier, changed declaration | 是 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.sessionForChannel` | `src/arona-clicker/services/story/story-session-lifecycle.ts:StorySessionLifecycle.sessionForChannel` | 0942 | same identifier, changed declaration | 是 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.sessionFor` | `src/arona-clicker/services/story/story-session-lifecycle.ts:StorySessionLifecycle.sessionFor` | 0942 | same identifier, changed declaration | 是 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.cancelReplayStory` | `src/arona-clicker/services/story/story-session-lifecycle.ts:StorySessionLifecycle.cancelReplayStory` | 0942 | same identifier, changed declaration | 是 |
| `src/arona-clicker/services/story/story-service.ts:StoryService.activateOwner` | `src/arona-clicker/services/story/story-session-lifecycle.ts:StorySessionLifecycle.activateOwner` | 0942 | same identifier, changed declaration | 是 |
| `src/arona-clicker/services/world/init-service.ts:InitService.state` | `src/arona-clicker/services/world/area-travel-service.ts:AreaTravelService.state` | 0936 | same normalized declaration | 是 |
| `src/arona-clicker/services/world/init-service.ts:InitService.travelToArea` | `src/arona-clicker/services/world/area-travel-service.ts:AreaTravelService.travelToArea` | 0936 | same normalized declaration | 是 |
| `src/arona-clicker/services/world/init-service.ts:InitService.travelToStoryArea` | `src/arona-clicker/services/world/area-travel-service.ts:AreaTravelService.travelToStoryArea` | 0936 | same normalized declaration | 是 |
| `src/arona-clicker/services/world/init-service.ts:InitService.prepareTravel` | `src/arona-clicker/services/world/area-travel-service.ts:AreaTravelService.prepareTravel` | 0936 | same identifier, changed declaration | 是 |
| `src/arona-clicker/services/world/init-service.ts:InitService.getAreaTravelStatus` | `src/arona-clicker/services/world/area-travel-service.ts:AreaTravelService.getAreaTravelStatus` | 0936 | same normalized declaration | 是 |
| `src/arona-clicker/services/world/init-service.ts:InitService.reachableAreaIds` | `src/arona-clicker/services/world/area-travel-service.ts:AreaTravelService.reachableAreaIds` | 0936 | same identifier, changed declaration | 是 |
| `src/arona-clicker/services/world/init-service.ts:InitService.createAreaTravelQuery` | `src/arona-clicker/services/world/area-travel-service.ts:AreaTravelService.createAreaTravelQuery` | 0936 | same identifier, changed declaration | 是 |
| `src/arona-clicker/services/world/init-service.ts:InitService.checkAreaTravel` | `src/arona-clicker/services/world/area-travel-service.ts:AreaTravelService.checkAreaTravel` | 0936 | same identifier, changed declaration | 否 |
| `src/arona-clicker/services/world/init-service.ts:InitService.applyEntryEffects` | `src/arona-clicker/services/world/entry-effects.ts:applyEntryEffects` | 0936 | same identifier, changed declaration | 是 |
| `src/data-services/authoring/authoring-project-index.ts:AuthoringProjectSource` | `src/data-services/authoring/authoring-project-source.ts:AuthoringProjectSource` | 0935 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:projectStoryDefinition.action` | `src/data-services/authoring/story-projection-action.ts:createStoryActionProjection.action` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:projectStoryDefinition.overlay` | `src/data-services/authoring/story-projection-action.ts:createStoryActionProjection.overlay` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:projectStoryDefinition.overlayContent` | `src/data-services/authoring/story-projection-action.ts:createStoryActionProjection.overlayContent` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:projectStoryDefinition.presentationCommand` | `src/data-services/authoring/story-projection-action.ts:createStoryActionProjection.presentationCommand` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:StoryDefinitionReferences` | `src/data-services/authoring/story-projection-contract.ts:StoryDefinitionReferences` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:StoryDefinitionProjectionResult` | `src/data-services/authoring/story-projection-contract.ts:StoryDefinitionProjectionResult` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:projectStoryDefinition.expression` | `src/data-services/authoring/story-projection-expression.ts:createStoryExpressionProjection.expression` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:projectStoryDefinition.paramString` | `src/data-services/authoring/story-projection-expression.ts:createStoryExpressionProjection.paramString` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:projectStoryDefinition.numeric` | `src/data-services/authoring/story-projection-expression.ts:createStoryExpressionProjection.numeric` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:projectStoryDefinition.condition` | `src/data-services/authoring/story-projection-expression.ts:createStoryExpressionProjection.condition` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:projectStoryDefinition.conditionGroup` | `src/data-services/authoring/story-projection-expression.ts:createStoryExpressionProjection.conditionGroup` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:hasOwn` | `src/data-services/authoring/story-projection-reader.ts:hasOwn` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:setOwn` | `src/data-services/authoring/story-projection-reader.ts:setOwn` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:plain` | `src/data-services/authoring/story-projection-reader.ts:plain` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:enums` | `src/data-services/authoring/story-projection-reader.ts:enums` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:projectStoryDefinition.object` | `src/data-services/authoring/story-projection-reader.ts:createStoryProjectionReader.object` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:projectStoryDefinition.dictionary` | `src/data-services/authoring/story-projection-reader.ts:createStoryProjectionReader.dictionary` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:projectStoryDefinition.string` | `src/data-services/authoring/story-projection-reader.ts:createStoryProjectionReader.string` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:projectStoryDefinition.number` | `src/data-services/authoring/story-projection-reader.ts:createStoryProjectionReader.number` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:projectStoryDefinition.copyJson` | `src/data-services/authoring/story-projection-reader.ts:createStoryProjectionReader.copyJson` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:projectStoryDefinition.extraValue` | `src/data-services/authoring/story-projection-reader.ts:createStoryProjectionReader.extraValue` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:projectStoryDefinition.stateAction` | `src/data-services/authoring/story-projection-state-action.ts:createStoryStateActionProjection.stateAction` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:projectStoryDefinition.stringField` | `src/data-services/authoring/story-projection-state-action.ts:createStoryStateActionProjection.stringField` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:projectStoryDefinition.worldInformationTarget` | `src/data-services/authoring/story-projection-state-action.ts:createStoryStateActionProjection.worldInformationTarget` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:projectStoryDefinition.flagValue` | `src/data-services/authoring/story-projection-state-action.ts:createStoryStateActionProjection.flagValue` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:projectStoryDefinition.extraOrLiteral` | `src/data-services/authoring/story-projection-state-action.ts:createStoryStateActionProjection.extraOrLiteral` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:projectStoryDefinition.style` | `src/data-services/authoring/story-projection-visual.ts:createStoryVisualProjection.style` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:projectStoryDefinition.presentation` | `src/data-services/authoring/story-projection-visual.ts:createStoryVisualProjection.presentation` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:projectStoryDefinition.pacing` | `src/data-services/authoring/story-projection-visual.ts:createStoryVisualProjection.pacing` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:projectStoryDefinition.appearance` | `src/data-services/authoring/story-projection-visual.ts:createStoryVisualProjection.appearance` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:projectStoryDefinition.performance` | `src/data-services/authoring/story-projection-visual.ts:createStoryVisualProjection.performance` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:projectStoryDefinition.content` | `src/data-services/authoring/story-projection-visual.ts:createStoryVisualProjection.content` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:projectStoryDefinition.request` | `src/data-services/authoring/story-projection-visual.ts:createStoryVisualProjection.request` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:projectStoryDefinition.transfer` | `src/data-services/authoring/story-projection-visual.ts:createStoryVisualProjection.transfer` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:projectStoryDefinition.background` | `src/data-services/authoring/story-projection-visual.ts:createStoryVisualProjection.background` | 0958 | same normalized declaration | 否 |
| `src/data-services/authoring/story-definition-projection.ts:projectStoryDefinition.theme` | `src/data-services/authoring/story-projection-visual.ts:createStoryVisualProjection.theme` | 0958 | same normalized declaration | 否 |
| `src/data-services/contracts/story-node.ts:StoryContent` | `src/data-services/contracts/story-content.ts:StoryContent` | 0896 | same normalized declaration | 否 |
| `src/data-services/contracts/story-node.ts:StoryTalkContent` | `src/data-services/contracts/story-content.ts:StoryTalkContent` | 0896 | same normalized declaration | 否 |
| `src/data-services/contracts/story-node.ts:StoryNarrationContent` | `src/data-services/contracts/story-content.ts:StoryNarrationContent` | 0896 | same normalized declaration | 否 |
| `src/data-services/contracts/story-node.ts:StoryPresentation` | `src/data-services/contracts/story-content.ts:StoryPresentation` | 0896 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-authoring-source.ts:AuthorPackPreview` | `src/data-services/datapack/author-pack-preview.ts:AuthorPackPreview` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/content-build.ts:compiledProject` | `src/data-services/datapack/compiled-project.ts:compiledProject` | 0934 | same normalized declaration | 否 |
| `src/data-services/datapack/content-build.ts:ContentInput` | `src/data-services/datapack/content-input.ts:ContentInput` | 0934 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-manager.ts:StoredPack` | `src/data-services/datapack/pack-record.ts:StoredPack` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-manager.ts:EditingMode` | `src/data-services/datapack/pack-record.ts:EditingMode` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-manager.ts:PackSourceKind` | `src/data-services/datapack/pack-record.ts:PackSourceKind` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-manager.ts:DatapackSlotKind` | `src/data-services/datapack/pack-record.ts:DatapackSlotKind` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-manager.ts:DatapackSelectionSlot` | `src/data-services/datapack/pack-record.ts:DatapackSelectionSlot` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-manager.ts:PackConflictCode` | `src/data-services/datapack/pack-record.ts:PackConflictCode` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-manager.ts:DatapackIdentity` | `src/data-services/datapack/pack-record.ts:DatapackIdentity` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-manager.ts:DatapackRecord` | `src/data-services/datapack/pack-record.ts:DatapackRecord` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-manager.ts:DatapackPane` | `src/data-services/datapack/pack-record.ts:DatapackPane` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-manager.ts:DatapackSelection` | `src/data-services/datapack/pack-record.ts:DatapackSelection` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-manager.ts:RuntimeApplyPlanEntry` | `src/data-services/datapack/pack-record.ts:RuntimeApplyPlanEntry` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-manager.ts:RuntimeApplyPlan` | `src/data-services/datapack/pack-record.ts:RuntimeApplyPlan` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-manager.ts:PackImportDecision` | `src/data-services/datapack/pack-record.ts:PackImportDecision` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-manager.ts:PackManagerSnapshot` | `src/data-services/datapack/pack-record.ts:PackManagerSnapshot` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-manager.ts:AppliedPackSnapshot` | `src/data-services/datapack/pack-record.ts:AppliedPackSnapshot` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-manager.ts:PackConfigurationDraft` | `src/data-services/datapack/pack-record.ts:PackConfigurationDraft` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-manager.ts:PackDependencyStatus` | `src/data-services/datapack/pack-record.ts:PackDependencyStatus` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-manager.ts:PackDependencyHint` | `src/data-services/datapack/pack-record.ts:PackDependencyHint` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-manager.ts:packEditingMode` | `src/data-services/datapack/pack-record.ts:packEditingMode` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-manager.ts:packLogicalId` | `src/data-services/datapack/pack-record.ts:packLogicalId` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-manager.ts:datapackPaneKey` | `src/data-services/datapack/pack-record.ts:datapackPaneKey` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-manager.ts:packSlotKind` | `src/data-services/datapack/pack-record.ts:packSlotKind` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-manager.ts:storedPackIdentity` | `src/data-services/datapack/pack-record.ts:storedPackIdentity` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-manager.ts:toDatapackRecord` | `src/data-services/datapack/pack-record.ts:toDatapackRecord` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-manager.ts:projectDatapackPanes` | `src/data-services/datapack/pack-record.ts:projectDatapackPanes` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-manager.ts:packRecordKey` | `src/data-services/datapack/pack-record.ts:packRecordKey` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-manager.ts:canonicalValue` | `src/data-services/datapack/pack-record.ts:canonicalValue` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-manager.ts:storedPackContentDigest` | `src/data-services/datapack/pack-record.ts:storedPackContentDigest` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-storage.ts:PackSnapshotStore` | `src/data-services/datapack/pack-storage-contract.ts:PackSnapshotStore` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-storage.ts:AsyncPackSnapshotStore` | `src/data-services/datapack/pack-storage-contract.ts:AsyncPackSnapshotStore` | 0933 | same identifier, changed declaration | 否 |
| `src/data-services/datapack/pack-storage.ts:PackageDirectorySnapshot` | `src/data-services/datapack/pack-storage-contract.ts:PackageDirectorySnapshot` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/project-source.ts:SourcePoint` | `src/data-services/datapack/project-contract.ts:SourcePoint` | 0935 | same normalized declaration | 否 |
| `src/data-services/datapack/project-source.ts:ProjectDiagnostic` | `src/data-services/datapack/project-contract.ts:ProjectDiagnostic` | 0935 | same normalized declaration | 否 |
| `src/data-services/datapack/project-source.ts:formatProjectDiagnostic` | `src/data-services/datapack/project-contract.ts:formatProjectDiagnostic` | 0935 | same normalized declaration | 否 |
| `src/data-services/datapack/project-source.ts:SourceFile` | `src/data-services/datapack/project-contract.ts:SourceFile` | 0935 | same normalized declaration | 否 |
| `src/data-services/datapack/project-source.ts:DefinitionRecord` | `src/data-services/datapack/project-contract.ts:DefinitionRecord` | 0935 | same normalized declaration | 否 |
| `src/data-services/datapack/project-source.ts:ProjectLayout` | `src/data-services/datapack/project-contract.ts:ProjectLayout` | 0935 | same normalized declaration | 否 |
| `src/data-services/datapack/project-source.ts:ProjectOrderPosition` | `src/data-services/datapack/project-contract.ts:ProjectOrderPosition` | 0935 | same normalized declaration | 否 |
| `src/data-services/datapack/project-source.ts:ProjectReadBase` | `src/data-services/datapack/project-contract.ts:ProjectReadBase` | 0935 | same identifier, changed declaration | 否 |
| `src/data-services/datapack/project-source.ts:ProjectRead` | `src/data-services/datapack/project-contract.ts:ProjectRead` | 0935 | same normalized declaration | 否 |
| `src/data-services/datapack/project-source.ts:fragmentFields` | `src/data-services/datapack/project-value.ts:fragmentFields` | 0935 | same normalized declaration | 否 |
| `src/data-services/datapack/project-source.ts:projectRecord` | `src/data-services/datapack/project-value.ts:projectRecord` | 0935 | same normalized declaration | 否 |
| `src/data-services/datapack/project-source.ts:projectEntityKey` | `src/data-services/datapack/project-value.ts:projectEntityKey` | 0935 | same normalized declaration | 否 |
| `src/data-services/datapack/project-source.ts:hasProjectFragmentFields` | `src/data-services/datapack/project-value.ts:hasProjectFragmentFields` | 0935 | same normalized declaration | 否 |
| `src/data-services/datapack/project-source.ts:orderKeyCounts` | `src/data-services/datapack/project-value.ts:orderKeyCounts` | 0935 | same normalized declaration | 否 |
| `src/data-services/datapack/project-source.ts:projectOrderFingerprint` | `src/data-services/datapack/project-value.ts:projectOrderFingerprint` | 0935 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-release.ts:isDocumentation` | `src/data-services/datapack/runtime-author-files.ts:isDocumentation` | 0934 | same normalized declaration | 否 |
| `src/data-services/datapack/pack-release.ts:runtimeAuthorFiles` | `src/data-services/datapack/runtime-author-files.ts:runtimeAuthorFiles` | 0934 | same normalized declaration | 否 |
| `src/data-services/datapack/working-copy.ts:WorkingFile` | `src/data-services/datapack/working-copy-contract.ts:WorkingFile` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/working-copy.ts:PackWorkingCopy` | `src/data-services/datapack/working-copy-contract.ts:PackWorkingCopy` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/working-copy.ts:WorkingFieldInput` | `src/data-services/datapack/working-copy-contract.ts:WorkingFieldInput` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/working-copy.ts:WorkingTextChange` | `src/data-services/datapack/working-copy-contract.ts:WorkingTextChange` | 0933 | same identifier, changed declaration | 否 |
| `src/data-services/datapack/working-copy.ts:WorkingCopyStore` | `src/data-services/datapack/working-copy-contract.ts:WorkingCopyStore` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/working-copy.ts:buildWorkingPack` | `src/data-services/datapack/working-pack-build.ts:buildWorkingPack` | 0934 | same normalized declaration | 否 |
| `src/data-services/datapack/working-copy.ts:buildWorkingInput` | `src/data-services/datapack/working-pack-build.ts:buildWorkingInput` | 0934 | same normalized declaration | 否 |
| `src/data-services/datapack/working-copy.ts:storedPackFromParsed` | `src/data-services/datapack/working-pack-build.ts:storedPackFromParsed` | 0934 | same normalized declaration | 否 |
| `src/data-services/datapack/working-copy.ts:workingViewFromAuthor` | `src/data-services/datapack/working-source.ts:workingViewFromAuthor` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/working-copy.ts:parsedFiles` | `src/data-services/datapack/working-source.ts:parsedFiles` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/working-copy.ts:readWorkingJson` | `src/data-services/datapack/working-source.ts:readWorkingJson` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/working-copy.ts:workingFileText` | `src/data-services/datapack/working-source.ts:workingFileText` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/working-copy.ts:sameWorkingFileInput` | `src/data-services/datapack/working-source.ts:sameWorkingFileInput` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/working-copy.ts:sameWorkingFileInput.input` | `src/data-services/datapack/working-source.ts:sameWorkingFileInput.input` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/working-copy.ts:workingJsonRewriteText` | `src/data-services/datapack/working-source.ts:workingJsonRewriteText` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/working-copy.ts:editableWorkingFile` | `src/data-services/datapack/working-source.ts:editableWorkingFile` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/working-copy.ts:isWorkingMarkdown` | `src/data-services/datapack/working-source.ts:isWorkingMarkdown` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/working-copy.ts:readWorkingUtf8` | `src/data-services/datapack/working-source.ts:readWorkingUtf8` | 0933 | same identifier, changed declaration | 否 |
| `src/data-services/datapack/working-copy.ts:readWorkingMarkdown` | `src/data-services/datapack/working-source.ts:readWorkingMarkdown` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/working-copy.ts:workingScope` | `src/data-services/datapack/working-source.ts:workingScope` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/working-copy.ts:workingPackSource` | `src/data-services/datapack/working-source.ts:workingPackSource` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/working-copy.ts:projectReads` | `src/data-services/datapack/working-source.ts:projectReads` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/working-copy.ts:completedProjectReads` | `src/data-services/datapack/working-source.ts:completedProjectReads` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/working-copy.ts:failedProjectReads` | `src/data-services/datapack/working-source.ts:failedProjectReads` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/working-copy.ts:readWorkingProject` | `src/data-services/datapack/working-source.ts:readWorkingProject` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/working-copy.ts:retryWorkingProject` | `src/data-services/datapack/working-source.ts:retryWorkingProject` | 0933 | same normalized declaration | 否 |
| `src/data-services/datapack/working-copy.ts:cachedWorkingProject` | `src/data-services/datapack/working-source.ts:cachedWorkingProject` | 0933 | same normalized declaration | 否 |
| `src/data-services/registry/registry.ts:TableStep` | `src/data-services/registry/registry-table-steps.ts:TableStep` | 0896 | same identifier, changed declaration | 否 |
| `src/data-services/registry/registry-validate.ts:validateCommandEffects` | `src/data-services/validation/datapack-effect-declarations.ts:validateCommandEffects` | 0896 | same identifier, changed declaration | 否 |
| `src/data-services/registry/registry-validate.ts:validateMilestoneListenerEffects` | `src/data-services/validation/datapack-effect-declarations.ts:validateMilestoneListenerEffects` | 0896 | same identifier, changed declaration | 否 |
| `src/data-services/registry/registry-validate.ts:validateMapActionContent.containsOp` | `src/data-services/validation/gameplay-map-action-catalog.ts:containsOp` | 0947 | same normalized declaration | 否 |
| `src/data-services/registry/registry-validate.ts:validateMapActionContent.isResourceScope` | `src/data-services/validation/gameplay-map-action-catalog.ts:isResourceScope` | 0947 | same normalized declaration | 否 |
| `src/data-services/registry/registry-validate.ts:validateMapActionContent.tendencyRoleTargetCompatible` | `src/data-services/validation/gameplay-map-action-definition.ts:tendencyRoleTargetCompatible` | 0896 | same normalized declaration | 否 |
| `src/data-services/registry/registry-validate.ts:validateMapActionContent` | `src/data-services/validation/gameplay-map-action-definition.ts:validateMapActionContent` | 0896 | same identifier, changed declaration | 否 |
| `src/data-services/registry/registry-validate.ts:validateMapActionContent.validateCandidatePoolIds` | `src/data-services/validation/gameplay-map-action-definition.ts:validateMapActionContent.validateCandidatePoolIds` | 0896 | same normalized declaration | 否 |
| `src/data-services/registry/registry-validate.ts:validateMapActionContent.validateEncounter` | `src/data-services/validation/gameplay-map-action-definition.ts:validateMapActionContent.validateEncounter` | 0896 | same normalized declaration | 否 |
| `src/data-services/registry/registry-validate.ts:validateMapActionContent.assertActorlessSourceAction` | `src/data-services/validation/gameplay-map-action-definition.ts:validateMapActionContent.assertActorlessSourceAction` | 0896 | same normalized declaration | 否 |
| `src/data-services/registry/registry-validate.ts:validateMapTopologies` | `src/data-services/validation/gameplay-map-definition.ts:validateMapTopologies` | 0896 | same identifier, changed declaration | 否 |
| `src/data-services/registry/registry-validate.ts:validateMapRunContent` | `src/data-services/validation/gameplay-map-definition.ts:validateMapRunContent` | 0896 | same identifier, changed declaration | 否 |
| `src/data-services/registry/registry-validate.ts:isRecord` | `src/data-services/validation/plain-record.ts:isRecord` | 0896 | same identifier, changed declaration | 否 |
| `src/data-services/registry/registry-validate.ts:RegistryError` | `src/data-services/validation/registry-error.ts:RegistryError` | 0896 | same normalized declaration | 否 |
| `src/engine/contracts/affector.ts:AffectorWorldRef` | `src/engine/contracts/affector-address.ts:AffectorWorldRef` | 0892 | same normalized declaration | 否 |
| `src/engine/contracts/affector.ts:AffectorOwnerScope` | `src/engine/contracts/affector-address.ts:AffectorOwnerScope` | 0892 | same normalized declaration | 否 |
| `src/engine/contracts/affector.ts:AffectorSourceKey` | `src/engine/contracts/affector-address.ts:AffectorSourceKey` | 0892 | same normalized declaration | 否 |
| `src/engine/contracts/affector.ts:AffectorHostRef` | `src/engine/contracts/affector-address.ts:AffectorHostRef` | 0892 | same normalized declaration | 否 |
| `src/engine/contracts/affector.ts:AffectorFlowTarget` | `src/engine/contracts/affector-address.ts:AffectorFlowTarget` | 0892 | same normalized declaration | 否 |
| `src/engine/types/expression.ts:EffectOp` | `src/engine/contracts/effect.ts:EffectOp` | 0892 | same normalized declaration | 否 |
| `src/engine/types/expression.ts:ThemeEffectValue` | `src/engine/contracts/effect.ts:ThemeEffectValue` | 0892 | same identifier, changed declaration | 否 |
| `src/engine/types/expression.ts:EntityPresentationOverrideLifetime` | `src/engine/contracts/effect.ts:EntityPresentationOverrideLifetime` | 0892 | same normalized declaration | 否 |
| `src/engine/types/expression.ts:EntityPresentationEffectValue` | `src/engine/contracts/effect.ts:EntityPresentationEffectValue` | 0892 | same normalized declaration | 否 |
| `src/engine/types/expression.ts:Effect` | `src/engine/contracts/effect.ts:Effect` | 0892 | same normalized declaration | 否 |
| `src/engine/expression/game-num-eval.ts:ZoneBound` | `src/engine/contracts/game-num-node.ts:ZoneBound` | 0892 | same normalized declaration | 否 |
| `src/engine/expression/game-num-eval.ts:GNAttrs` | `src/engine/contracts/game-num-node.ts:GNAttrs` | 0892 | same normalized declaration | 否 |
| `src/engine/expression/game-num-eval.ts:GameNum` | `src/engine/contracts/game-num-node.ts:GameNum` | 0892 | same normalized declaration | 否 |
| `src/engine/expression/tag-effect.ts:EntityRef` | `src/engine/contracts/game-num-node.ts:EntityRef` | 0892 | same normalized declaration | 否 |
| `src/engine/expression/resource-readers.ts:ANY_RESOURCE_INPUT` | `src/engine/contracts/resource-input.ts:ANY_RESOURCE_INPUT` | 0892 | same normalized declaration | 否 |
| `src/engine/expression/resource-readers.ts:ResourceInput` | `src/engine/contracts/resource-input.ts:ResourceInput` | 0892 | same normalized declaration | 否 |
| `src/engine/types/theme.ts:ThemeNodeName` | `src/engine/contracts/theme-palette.ts:ThemeNodeName` | 0895 | same normalized declaration | 否 |
| `src/engine/types/theme.ts:ThemeReach` | `src/engine/contracts/theme-palette.ts:ThemeReach` | 0895 | same normalized declaration | 否 |
| `src/engine/theme-next/types.ts:PaletteRole` | `src/engine/contracts/theme-palette.ts:PaletteRole` | 0895 | same normalized declaration | 否 |
| `src/engine/theme-next/types.ts:PaintColor` | `src/engine/contracts/theme-palette.ts:PaintColor` | 0895 | same normalized declaration | 否 |
| `src/engine/theme-next/types.ts:PaletteSpecV2` | `src/engine/contracts/theme-palette.ts:PaletteSpecV2` | 0895 | same normalized declaration | 否 |
| `src/engine/expression/tag-effect.ts:TagEffectCategory` | `src/engine/contracts/zone.ts:TagEffectCategory` | 0892 | same normalized declaration | 否 |
| `src/engine/expression/tag-effect.ts:TagEffectRecord` | `src/engine/contracts/zone.ts:TagEffectRecord` | 0892 | same normalized declaration | 否 |
| `src/engine/expression/tag-effect.ts:ZoneTarget` | `src/engine/contracts/zone.ts:ZoneTarget` | 0892 | same normalized declaration | 否 |
| `src/engine/expression/tag-effect.ts:ZoneModifierDecl` | `src/engine/contracts/zone.ts:ZoneModifierDecl` | 0892 | same normalized declaration | 否 |
| `src/engine/expression/game-num-build.ts:valueResourceDeps` | `src/engine/expression/expression-resource-deps.ts:valueResourceDeps` | 0891 | same normalized declaration | 否 |
| `src/engine/expression/game-num-build.ts:exprResourceDeps` | `src/engine/expression/expression-resource-deps.ts:exprResourceDeps` | 0891 | same normalized declaration | 否 |
| `src/engine/expression/game-num-build.ts:exprResourceDepsOf` | `src/engine/expression/expression-resource-deps.ts:exprResourceDepsOf` | 0891 | same normalized declaration | 否 |
| `src/engine/expression/game-num-tag.ts:markZoneDirty` | `src/engine/expression/game-num-invalidation.ts:markZoneDirty` | 0891 | same identifier, changed declaration | 否 |
| `src/engine/expression/game-num-tag.ts:markAllDirty` | `src/engine/expression/game-num-invalidation.ts:markAllDirty` | 0891 | same identifier, changed declaration | 否 |
| `src/engine/expression/game-num-tag.ts:markDirty` | `src/engine/expression/game-num-invalidation.ts:markDirty` | 0891 | same identifier, changed declaration | 否 |
| `src/engine/extra/extra-path.ts:parseExtraPath` | `src/engine/extra/extra-navigation.ts:parseExtraPath` | 0893 | same normalized declaration | 否 |
| `src/engine/extra/extra-path.ts:getAtPath` | `src/engine/extra/extra-navigation.ts:getAtPath` | 0893 | same normalized declaration | 否 |
| `src/ui/controller/controller-actions-inventory.ts:bindAreaTravelButton` | `src/ui/controller/controller-actions-area.ts:bindAreaTravelButton` | 0902 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-contacts.ts:breakthroughBindings` | `src/ui/controller/controller-actions-growth.ts:breakthroughBindings` | 0902 | same normalized declaration | 否 |
| `src/ui/controller/controller-actions-contacts.ts:refreshCultivation` | `src/ui/controller/controller-actions-growth.ts:refreshCultivation` | 0902 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-contacts.ts:gearReasonText` | `src/ui/controller/controller-actions-growth.ts:gearReasonText` | 0902 | same normalized declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:mapEntrySourceAvailable` | `src/ui/controller/controller-actions-map.ts:mapEntrySourceAvailable` | 0956 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:mapFunctionAvailable` | `src/ui/controller/controller-actions-map.ts:mapFunctionAvailable` | 0956 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:mapEntryGateReason` | `src/ui/controller/controller-actions-map.ts:mapEntryGateReason` | 0956 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:onMapRoute` | `src/ui/controller/controller-actions-map.ts:onMapRoute` | 0956 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:getActiveMapRunForRoute` | `src/ui/controller/controller-actions-map.ts:getActiveMapRunForRoute` | 0956 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:restoreMapControlFocus` | `src/ui/controller/controller-actions-map.ts:restoreMapControlFocus` | 0956 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:openMapRestartConfirmation` | `src/ui/controller/controller-actions-map.ts:openMapRestartConfirmation` | 0956 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:openMapAbandonConfirmation` | `src/ui/controller/controller-actions-map.ts:openMapAbandonConfirmation` | 0956 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:readMapDraftToken` | `src/ui/controller/controller-actions-map.ts:readMapDraftToken` | 0956 | same normalized declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:readMapShopDraftToken` | `src/ui/controller/controller-actions-map.ts:readMapShopDraftToken` | 0956 | same normalized declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:mapCommandErrorText` | `src/ui/controller/controller-actions-map.ts:mapCommandErrorText` | 0956 | same normalized declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:refreshMapWorkspacePreservingActionFocus` | `src/ui/controller/controller-actions-map.ts:refreshMapWorkspacePreservingActionFocus` | 0956 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:closeMapHandPicker` | `src/ui/controller/controller-actions-map.ts:closeMapHandPicker` | 0956 | same normalized declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:handleMapClick` | `src/ui/controller/controller-actions-map.ts:handleMapClick` | 0956 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:handleLoadedMapClick.names` | `src/ui/controller/controller-actions-map.ts:handleMapSettlements.names` | 0956 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:handleLoadedMapClick` | `src/ui/controller/controller-actions-map.ts:handleLoadedMapClick` | 0956 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-inventory.ts:SpotPaymentAction` | `src/ui/controller/controller-actions-spot.ts:SpotPaymentAction` | 0902 | same normalized declaration | 否 |
| `src/ui/controller/controller-actions-inventory.ts:escapeHtml` | `src/ui/controller/controller-actions-spot.ts:escapeHtml` | 0902 | same normalized declaration | 否 |
| `src/ui/controller/controller-actions-inventory.ts:renderPaymentCost` | `src/ui/controller/controller-actions-spot.ts:renderPaymentCost` | 0902 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-inventory.ts:sameSpotPaymentCost` | `src/ui/controller/controller-actions-spot.ts:sameSpotPaymentCost` | 0902 | same normalized declaration | 否 |
| `src/ui/controller/controller-actions-inventory.ts:sameSpotPaymentCost.account` | `src/ui/controller/controller-actions-spot.ts:sameSpotPaymentCost.account` | 0902 | same normalized declaration | 否 |
| `src/ui/controller/controller-actions-inventory.ts:openSpotPaymentModal` | `src/ui/controller/controller-actions-spot.ts:openSpotPaymentModal` | 0902 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-inventory.ts:executeSpotPayment` | `src/ui/controller/controller-actions-spot.ts:executeSpotPayment` | 0902 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-inventory.ts:spotPaymentErrorText` | `src/ui/controller/controller-actions-spot.ts:spotPaymentErrorText` | 0902 | same normalized declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:OperationFocusTarget` | `src/ui/controller/gameplay-b-action-port.ts:OperationFocusTarget` | 0956 | same normalized declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:OperationCardDrag` | `src/ui/controller/operation-card-gestures.ts:OperationCardDrag` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:cardDrags` | `src/ui/controller/operation-card-gestures.ts:cardDrags` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:suppressedCardClicks` | `src/ui/controller/operation-card-gestures.ts:suppressedCardClicks` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:OperationMapDrag` | `src/ui/controller/operation-card-gestures.ts:OperationMapDrag` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:operationMapDrags` | `src/ui/controller/operation-card-gestures.ts:operationMapDrags` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:CardRelationPreviewState` | `src/ui/controller/operation-card-gestures.ts:CardRelationPreviewState` | 0957 | same normalized declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:cardRelationPreviews` | `src/ui/controller/operation-card-gestures.ts:cardRelationPreviews` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:actorTargetAtPoint` | `src/ui/controller/operation-card-gestures.ts:actorTargetAtPoint` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:drawCardRelation` | `src/ui/controller/operation-card-gestures.ts:drawCardRelation` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:currentActionRelationTarget` | `src/ui/controller/operation-card-gestures.ts:currentActionRelationTarget` | 0957 | same normalized declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:renderCardRelationPreview` | `src/ui/controller/operation-card-gestures.ts:renderCardRelationPreview` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:clearCardDragPresentation` | `src/ui/controller/operation-card-gestures.ts:clearCardDragPresentation` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:announceCardDrag` | `src/ui/controller/operation-card-gestures.ts:announceCardDrag` | 0957 | same normalized declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:announceCurrentOperationDrag` | `src/ui/controller/operation-card-gestures.ts:announceCurrentOperationDrag` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:selectSceneCardTarget` | `src/ui/controller/operation-card-gestures.ts:selectSceneCardTarget` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:applyPlayerCardTarget` | `src/ui/controller/operation-card-gestures.ts:applyPlayerCardTarget` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:targetsAfterPerformerChange` | `src/ui/controller/operation-card-gestures.ts:targetsAfterPerformerChange` | 0957 | same normalized declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:sceneActionTargetsAfterPerformerChange` | `src/ui/controller/operation-card-gestures.ts:sceneActionTargetsAfterPerformerChange` | 0957 | same normalized declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:applyCardDrop` | `src/ui/controller/operation-card-gestures.ts:applyCardDrop` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:applyPlayerCardPerformer` | `src/ui/controller/operation-card-gestures.ts:applyPlayerCardPerformer` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:applyGlobalScenePerformer` | `src/ui/controller/operation-card-gestures.ts:applyGlobalScenePerformer` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:focusPerformerPicker` | `src/ui/controller/operation-card-gestures.ts:focusPerformerPicker` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:togglePreparedActionAlternatives` | `src/ui/controller/operation-card-gestures.ts:togglePreparedActionAlternatives` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:focusPublicPlayerCard` | `src/ui/controller/operation-card-gestures.ts:focusPublicPlayerCard` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:assignClickedPerformer` | `src/ui/controller/operation-card-gestures.ts:assignClickedPerformer` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:clearClickedPerformer` | `src/ui/controller/operation-card-gestures.ts:clearClickedPerformer` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:restoreMapOpenerFocus` | `src/ui/controller/operation-card-gestures.ts:restoreMapOpenerFocus` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:bindCardTargetGestures` | `src/ui/controller/operation-card-gestures.ts:bindCardTargetGestures` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:bindCardTargetGestures.relationPreviewState` | `src/ui/controller/operation-card-gestures.ts:bindCardTargetGestures.relationPreviewState` | 0957 | same normalized declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:bindCardTargetGestures.actionFaceFrom` | `src/ui/controller/operation-card-gestures.ts:bindCardTargetGestures.actionFaceFrom` | 0957 | same normalized declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:bindCardTargetGestures.cancel` | `src/ui/controller/operation-card-gestures.ts:bindCardTargetGestures.cancel` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:PreparedLayerFrame` | `src/ui/controller/operation-card-layout.ts:PreparedLayerFrame` | 0957 | same normalized declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:preparedLayerFrames` | `src/ui/controller/operation-card-layout.ts:preparedLayerFrames` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:PreparedLayerResizeState` | `src/ui/controller/operation-card-layout.ts:PreparedLayerResizeState` | 0957 | same normalized declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:preparedLayerResizeStates` | `src/ui/controller/operation-card-layout.ts:preparedLayerResizeStates` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:PreparedLayerObservationState` | `src/ui/controller/operation-card-layout.ts:PreparedLayerObservationState` | 0957 | same normalized declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:preparedLayerObservationStates` | `src/ui/controller/operation-card-layout.ts:preparedLayerObservationStates` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:preparedLayer` | `src/ui/controller/operation-card-layout.ts:preparedLayer` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:layoutPreparedCardsForHost` | `src/ui/controller/operation-card-layout.ts:layoutPreparedCardsForHost` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:layoutPreparedCardsForHost.dimension` | `src/ui/controller/operation-card-layout.ts:layoutPreparedCardsForHost.dimension` | 0957 | same normalized declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:layoutPreparedCardsForHost.place` | `src/ui/controller/operation-card-layout.ts:layoutPreparedCardsForHost.place` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:layoutPreparedCardsForHost.hideOwnerCards` | `src/ui/controller/operation-card-layout.ts:layoutPreparedCardsForHost.hideOwnerCards` | 0957 | same normalized declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:updatePreparedLayerResizeObservations` | `src/ui/controller/operation-card-layout.ts:updatePreparedLayerResizeObservations` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:requestPreparedCardLayout` | `src/ui/controller/operation-card-layout.ts:requestPreparedCardLayout` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:observePreparedCardLayout` | `src/ui/controller/operation-card-layout.ts:observePreparedCardLayout` | 0957 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:observePreparedCardLayout.schedule` | `src/ui/controller/operation-card-layout.ts:observePreparedCardLayout.schedule` | 0957 | same normalized declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:startSample` | `src/ui/controller/operation-click-actions.ts:startSample` | 0956 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:enterOperationEvent` | `src/ui/controller/operation-click-actions.ts:enterOperationEvent` | 0956 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:operationFunctionAvailable` | `src/ui/controller/operation-click-actions.ts:operationFunctionAvailable` | 0956 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:handleOperationClick` | `src/ui/controller/operation-click-actions.ts:handleOperationClick` | 0956 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:operationErrorText` | `src/ui/controller/operation-draft-actions.ts:operationErrorText` | 0956 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:readCommandVersion` | `src/ui/controller/operation-draft-actions.ts:readCommandVersion` | 0956 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:refreshAfterCommand` | `src/ui/controller/operation-draft-actions.ts:refreshAfterCommand` | 0956 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:scenePreviewErrorText` | `src/ui/controller/operation-draft-actions.ts:scenePreviewErrorText` | 0956 | same normalized declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:updateCostPreview` | `src/ui/controller/operation-draft-actions.ts:updateCostPreview` | 0956 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:operationWorkspaceHost` | `src/ui/controller/operation-draft-actions.ts:operationWorkspaceHost` | 0956 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:readLegalTargetIds` | `src/ui/controller/operation-draft-actions.ts:readLegalTargetIds` | 0956 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:readLegalTargetMap` | `src/ui/controller/operation-draft-actions.ts:readLegalTargetMap` | 0956 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:updateSceneFaceAccessibleName` | `src/ui/controller/operation-draft-actions.ts:updateSceneFaceAccessibleName` | 0956 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:updateFaceSelection` | `src/ui/controller/operation-draft-actions.ts:updateFaceSelection` | 0956 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:operationLocationId` | `src/ui/controller/operation-draft-actions.ts:operationLocationId` | 0956 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:saveSceneDraftFromWorkspace` | `src/ui/controller/operation-draft-actions.ts:saveSceneDraftFromWorkspace` | 0956 | same normalized declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:saveSceneDraftFromElement` | `src/ui/controller/operation-draft-actions.ts:saveSceneDraftFromElement` | 0956 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:defaultSceneDraftFromView` | `src/ui/controller/operation-draft-actions.ts:defaultSceneDraftFromView` | 0956 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-actions-operation.ts:readOperationSceneBatchCommand` | `src/ui/controller/operation-draft-actions.ts:readOperationSceneBatchCommand` | 0956 | same normalized declaration | 否 |
| `src/ui/controller/controller-events.ts:startingReplay` | `src/ui/controller/story-replay-delivery.ts:startingReplay` | 0903 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-events.ts:runConfirmedStoryReplay` | `src/ui/controller/story-replay-delivery.ts:runConfirmedStoryReplay` | 0903 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-events.ts:bindEvents.subscribe` | `src/ui/controller/ui-event-subscriptions.ts:UiEventSubscriptions.subscribe` | 0907 | same identifier, changed declaration | 是 |
| `src/ui/controller/controller-events.ts:bindEvents.dispose` | `src/ui/controller/ui-event-subscriptions.ts:UiEventSubscriptions.dispose` | 0907 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller.ts:UIController.mount` | `src/ui/controller/ui-session-lifetime.ts:UiSessionLifetime.beginMount` | 0907 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/ui/controller/controller.ts:UIController.destroy` | `src/ui/controller/ui-session-lifetime.ts:UiSessionLifetime.retire` | 0907 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/ui/controller/controller-modals.ts:releaseThemeLayers` | `src/ui/controller/user-theme-dialog.ts:releaseThemeLayers` | 0913 | same normalized declaration | 否 |
| `src/ui/controller/controller-modals.ts:releaseThemeSession` | `src/ui/controller/user-theme-dialog.ts:releaseThemeSession` | 0913 | same normalized declaration | 否 |
| `src/ui/controller/controller-modals.ts:previewUserTheme` | `src/ui/controller/user-theme-dialog.ts:previewUserTheme` | 0913 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-modals.ts:themeReturnFocus` | `src/ui/controller/user-theme-dialog.ts:themeReturnFocus` | 0913 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-modals.ts:openEditorWorkspaceTheme` | `src/ui/controller/user-theme-dialog.ts:openEditorWorkspaceTheme` | 0913 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-modals.ts:openUserThemeEditor` | `src/ui/controller/user-theme-dialog.ts:openUserThemeEditor` | 0913 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-modals.ts:readNumberField` | `src/ui/controller/user-theme-dialog.ts:readNumberField` | 0913 | same normalized declaration | 否 |
| `src/ui/controller/controller-modals.ts:invalidGradientField` | `src/ui/controller/user-theme-dialog.ts:invalidGradientField` | 0913 | same normalized declaration | 否 |
| `src/ui/controller/controller-modals.ts:reorderHostLayerOrder` | `src/ui/controller/user-theme-dialog.ts:reorderHostLayerOrder` | 0913 | same normalized declaration | 否 |
| `src/ui/controller/controller-modals.ts:bindUserThemeEditor` | `src/ui/controller/user-theme-dialog.ts:bindUserThemeEditor` | 0913 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-modals.ts:bindUserThemeEditor.components` | `src/ui/controller/user-theme-dialog.ts:bindUserThemeEditor.components` | 0913 | same normalized declaration | 否 |
| `src/ui/controller/controller-modals.ts:bindUserThemeEditor.applyFilter` | `src/ui/controller/user-theme-dialog.ts:bindUserThemeEditor.applyFilter` | 0913 | same normalized declaration | 否 |
| `src/ui/controller/controller-modals.ts:bindUserThemeEditor.syncPaletteWorkingView` | `src/ui/controller/user-theme-dialog.ts:bindUserThemeEditor.syncPaletteWorkingView` | 0913 | same normalized declaration | 否 |
| `src/ui/controller/controller-modals.ts:bindUserThemeEditor.replacePalette` | `src/ui/controller/user-theme-dialog.ts:bindUserThemeEditor.replacePalette` | 0913 | same normalized declaration | 否 |
| `src/ui/controller/controller-modals.ts:bindUserThemeEditor.renderTargetOptions` | `src/ui/controller/user-theme-dialog.ts:bindUserThemeEditor.renderTargetOptions` | 0913 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-modals.ts:resolvedLayersForTarget` | `src/ui/controller/user-theme-dialog.ts:resolvedLayersForTarget` | 0913 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-modals.ts:readTargetFromElement` | `src/ui/controller/user-theme-dialog.ts:readTargetFromElement` | 0913 | same normalized declaration | 否 |
| `src/ui/controller/controller-modals.ts:LayerManagerState` | `src/ui/controller/user-theme-dialog.ts:LayerManagerState` | 0913 | same normalized declaration | 否 |
| `src/ui/controller/controller-modals.ts:layerManagerStates` | `src/ui/controller/user-theme-dialog.ts:layerManagerStates` | 0913 | same normalized declaration | 否 |
| `src/ui/controller/controller-modals.ts:layerManagerStateFor` | `src/ui/controller/user-theme-dialog.ts:layerManagerStateFor` | 0913 | same normalized declaration | 否 |
| `src/ui/controller/controller-modals.ts:layerManagerSourceLabel` | `src/ui/controller/user-theme-dialog.ts:layerManagerSourceLabel` | 0913 | same normalized declaration | 否 |
| `src/ui/controller/controller-modals.ts:bindUserThemeLayerManager` | `src/ui/controller/user-theme-dialog.ts:bindUserThemeLayerManager` | 0913 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-modals.ts:bindUserThemeLayerManager.baselineFor` | `src/ui/controller/user-theme-dialog.ts:bindUserThemeLayerManager.baselineFor` | 0913 | same normalized declaration | 否 |
| `src/ui/controller/controller-modals.ts:bindUserThemeLayerManager.reconcileList` | `src/ui/controller/user-theme-dialog.ts:bindUserThemeLayerManager.reconcileList` | 0913 | same normalized declaration | 否 |
| `src/ui/controller/controller-modals.ts:bindUserThemeLayerManager.refreshList` | `src/ui/controller/user-theme-dialog.ts:bindUserThemeLayerManager.refreshList` | 0913 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-modals.ts:bindUserThemeLayerManager.openManager` | `src/ui/controller/user-theme-dialog.ts:bindUserThemeLayerManager.openManager` | 0913 | same normalized declaration | 否 |
| `src/ui/controller/controller-modals.ts:bindUserThemeLayerManager.closeDialog` | `src/ui/controller/user-theme-dialog.ts:bindUserThemeLayerManager.closeDialog` | 0913 | same normalized declaration | 否 |
| `src/ui/controller/controller-modals.ts:bindUserThemeLayerManager.defaultLayer` | `src/ui/controller/user-theme-dialog.ts:bindUserThemeLayerManager.defaultLayer` | 0913 | same normalized declaration | 否 |
| `src/ui/controller/controller-modals.ts:bindUserThemeLayerManager.commitLayer` | `src/ui/controller/user-theme-dialog.ts:bindUserThemeLayerManager.commitLayer` | 0913 | same normalized declaration | 否 |
| `src/ui/controller/controller-modals.ts:bindUserThemeLayerManager.openDialog` | `src/ui/controller/user-theme-dialog.ts:bindUserThemeLayerManager.openDialog` | 0913 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-modals.ts:bindUserThemeLayerManager.preview` | `src/ui/controller/user-theme-dialog.ts:bindUserThemeLayerManager.preview` | 0913 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-modals.ts:bindUserThemeLayerManager.dialogPreview` | `src/ui/controller/user-theme-dialog.ts:bindUserThemeLayerManager.dialogPreview` | 0913 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-modals.ts:bindUserThemeLayerManager.scheduleDialogPreview` | `src/ui/controller/user-theme-dialog.ts:bindUserThemeLayerManager.scheduleDialogPreview` | 0913 | same normalized declaration | 否 |
| `src/ui/controller/controller-modals.ts:bindUserThemeLayerManager.cancelDialogPreview` | `src/ui/controller/user-theme-dialog.ts:bindUserThemeLayerManager.cancelDialogPreview` | 0913 | same normalized declaration | 否 |
| `src/ui/controller/controller-modals.ts:bindUserThemeLayerManager.rerenderForm` | `src/ui/controller/user-theme-dialog.ts:bindUserThemeLayerManager.rerenderForm` | 0913 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-modals.ts:bindUserThemeLayerManager.syncValueField` | `src/ui/controller/user-theme-dialog.ts:bindUserThemeLayerManager.syncValueField` | 0913 | same normalized declaration | 否 |
| `src/ui/controller/controller-modals.ts:bindUserThemeLayerManager.syncGradientStopRow` | `src/ui/controller/user-theme-dialog.ts:bindUserThemeLayerManager.syncGradientStopRow` | 0913 | same normalized declaration | 否 |
| `src/ui/controller/controller-modals.ts:bindUserThemeLayerManager.siblingLayerIds` | `src/ui/controller/user-theme-dialog.ts:bindUserThemeLayerManager.siblingLayerIds` | 0913 | same normalized declaration | 否 |
| `src/ui/controller/controller-modals.ts:bindUserThemeLayerManager.handleLayerField` | `src/ui/controller/user-theme-dialog.ts:bindUserThemeLayerManager.handleLayerField` | 0913 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-modals.ts:refreshUserThemeEditor` | `src/ui/controller/user-theme-dialog.ts:refreshUserThemeEditor` | 0913 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-modals.ts:refreshPresentationHostCard` | `src/ui/controller/user-theme-dialog.ts:refreshPresentationHostCard` | 0913 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-modals.ts:bindPresentationHostCard` | `src/ui/controller/user-theme-dialog.ts:bindPresentationHostCard` | 0913 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller-modals.ts:bindPresentationHostCard.hostState` | `src/ui/controller/user-theme-dialog.ts:bindPresentationHostCard.hostState` | 0913 | same normalized declaration | 否 |
| `src/ui/controller/controller-modals.ts:bindPresentationHostCard.stateDef` | `src/ui/controller/user-theme-dialog.ts:bindPresentationHostCard.stateDef` | 0913 | same normalized declaration | 否 |
| `src/ui/controller/controller-modals.ts:bindUserThemeDrag` | `src/ui/controller/user-theme-dialog.ts:bindUserThemeDrag` | 0913 | same normalized declaration | 否 |
| `src/ui/controller/controller-modals.ts:showUserThemeError` | `src/ui/controller/user-theme-dialog.ts:showUserThemeError` | 0913 | same normalized declaration | 否 |
| `src/ui/navigation/selector-page.ts:SelectorMountIdentity` | `src/ui/navigation/selector-contracts.ts:SelectorMountIdentity` | 0899 | same normalized declaration | 否 |
| `src/ui/navigation/selector-page.ts:SelectorMountPlan` | `src/ui/navigation/selector-contracts.ts:SelectorMountPlan` | 0899 | same normalized declaration | 否 |
| `src/ui/presentation/selector-theme.ts:SelectorNodeKind` | `src/ui/navigation/selector-contracts.ts:SelectorNodeKind` | 0899 | same normalized declaration | 否 |
| `src/ui/controller/controller-events.ts:bindEvents.dispose` | `src/ui/presentation/chat-surface-coordinator.ts:ChatSurfaceCoordinator.dispose` | 0911 | same identifier, changed declaration | 否 |
| `src/ui/components/world/next-visual-layers.ts:NextVisualLayer` | `src/ui/presentation/next-visual-contracts.ts:NextVisualLayer` | 0905 | same identifier, changed declaration | 否 |
| `src/ui/components/world/next-visual-layers.ts:NextVisualStack` | `src/ui/presentation/next-visual-contracts.ts:NextVisualStack` | 0905 | same normalized declaration | 否 |
| `src/ui/components/world/next-visual-layers.ts:NextPageVisualModel` | `src/ui/presentation/next-visual-contracts.ts:NextPageVisualModel` | 0905 | same normalized declaration | 否 |
| `src/ui/presentation/presentation-service.ts:PresentationViewLayer` | `src/ui/presentation/view-contracts.ts:PresentationViewLayer` | 0900 | same normalized declaration | 否 |
| `src/ui/presentation/presentation-service.ts:ResolvedAssetView` | `src/ui/presentation/view-contracts.ts:ResolvedAssetView` | 0900 | same normalized declaration | 否 |
| `src/ui/presentation/presentation-service.ts:ComponentView` | `src/ui/presentation/view-contracts.ts:ComponentView` | 0900 | same normalized declaration | 否 |
| `src/ui/presentation/presentation-service.ts:PresentationRegionView` | `src/ui/presentation/view-contracts.ts:PresentationRegionView` | 0900 | same normalized declaration | 否 |
| `src/ui/presentation/presentation-service.ts:PresentationHostView` | `src/ui/presentation/view-contracts.ts:PresentationHostView` | 0900 | same normalized declaration | 否 |
| `src/ui/presentation/presentation-service.ts:PresentationHostStateView` | `src/ui/presentation/view-contracts.ts:PresentationHostStateView` | 0900 | same normalized declaration | 否 |
| `src/ui/presentation/presentation-service.ts:PresentationView` | `src/ui/presentation/view-contracts.ts:PresentationView` | 0900 | same normalized declaration | 否 |
| `src/ui/presentation/background-service.ts:BackgroundViewLayer` | `src/ui/presentation/view-contracts.ts:BackgroundViewLayer` | 0900 | same normalized declaration | 否 |
| `src/ui/presentation/background-service.ts:BackgroundDecorationView` | `src/ui/presentation/view-contracts.ts:BackgroundDecorationView` | 0900 | same normalized declaration | 否 |
| `src/ui/presentation/background-service.ts:BackgroundView` | `src/ui/presentation/view-contracts.ts:BackgroundView` | 0900 | same normalized declaration | 否 |
| `src/ui/runtime/context.ts:formatNumber` | `src/ui/presentation/view-format.ts:formatNumber` | 0900 | same normalized declaration | 否 |
| `src/ui/runtime/context.ts:escapeHtml` | `src/ui/presentation/view-format.ts:escapeHtml` | 0900 | same normalized declaration | 否 |
| `src/ui/runtime/context.ts:formatTime` | `src/ui/presentation/view-format.ts:formatTime` | 0900 | same normalized declaration | 否 |
| `src/ui/runtime-editor/actions.ts:bindRuntimeDatapackEditorActions.captureDraft` | `src/ui/runtime-editor/action-bindings.ts:bindRuntimeDraftCapture.captureDraft` | 0925 | same identifier, changed declaration | 否 |
| `src/ui/runtime-editor/actions.ts:bindRuntimeDatapackEditorActions.update` | `src/ui/runtime-editor/action-bindings.ts:bindRuntimeDraftCapture.update` | 0925 | same identifier, changed declaration | 否 |
| `src/ui/runtime-editor/actions.ts:bindRuntimeDatapackEditorActions.focusDiagnostic` | `src/ui/runtime-editor/action-bindings.ts:bindRuntimeRowActions.focusDiagnostic` | 0925 | same identifier, changed declaration | 否 |
| `src/ui/runtime-editor/actions.ts:bindRuntimeEditorCodexActions.reduce` | `src/ui/runtime-editor/codex/reading-session.ts:bindCodexPanel.reduce` | 0926 | same identifier, changed declaration | 否 |
| `src/ui/runtime-editor/actions.ts:refreshRuntimeEditorCodexPanel` | `src/ui/runtime-editor/codex/reading-session.ts:refreshRuntimeEditorCodexPanel` | 0926 | same identifier, changed declaration | 否 |
| `src/ui/runtime-editor/actions.ts:syncRuntimeCodexEntrySelection` | `src/ui/runtime-editor/codex/reading-session.ts:syncRuntimeCodexEntrySelection` | 0926 | same normalized declaration | 否 |
| `src/ui/runtime-editor/actions.ts:copyRuntimeCodexId` | `src/ui/runtime-editor/codex/reading-session.ts:copyRuntimeCodexId` | 0926 | same identifier, changed declaration | 否 |
| `src/ui/runtime-editor/actions.ts:copyRuntimeCodexRaw` | `src/ui/runtime-editor/codex/reading-session.ts:copyRuntimeCodexRaw` | 0926 | same identifier, changed declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.editAreaEdge` | `src/ui/runtime-editor/create-world-area-edits.ts:createWorldAreaEdits.editAreaEdge` | 0958 | same identifier, changed declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.explain` | `src/ui/runtime-editor/create-world-area-edits.ts:createWorldAreaEdits.explain` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.commit` | `src/ui/runtime-editor/create-world-area-edits.ts:createWorldAreaEdits.commit` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.editAreaInformation` | `src/ui/runtime-editor/create-world-area-edits.ts:createWorldAreaEdits.editAreaInformation` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.commit` | `src/ui/runtime-editor/create-world-area-edits.ts:createWorldAreaEdits.commit` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.notify` | `src/ui/runtime-editor/create-world-area-edits.ts:createWorldAreaEdits.notify` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.apply` | `src/ui/runtime-editor/create-world-area-edits.ts:createWorldAreaEdits.apply` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.editTags` | `src/ui/runtime-editor/create-world-common-edits.ts:createWorldCommonEdits.editTags` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.editDefaults` | `src/ui/runtime-editor/create-world-common-edits.ts:createWorldCommonEdits.editDefaults` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.editEnterCondition` | `src/ui/runtime-editor/create-world-common-edits.ts:createWorldCommonEdits.editEnterCondition` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.commit` | `src/ui/runtime-editor/create-world-common-edits.ts:createWorldCommonEdits.commit` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.editWorkingList` | `src/ui/runtime-editor/create-world-common-edits.ts:createWorldCommonEdits.editWorkingList` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.editReveal` | `src/ui/runtime-editor/create-world-common-edits.ts:createWorldCommonEdits.editReveal` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.commit` | `src/ui/runtime-editor/create-world-common-edits.ts:createWorldCommonEdits.commit` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.mutateCondition` | `src/ui/runtime-editor/create-world-common-edits.ts:createWorldCommonEdits.mutateCondition` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.editField` | `src/ui/runtime-editor/create-world-common-edits.ts:createWorldCommonEdits.editField` | 0958 | same identifier, changed declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.editDefinition` | `src/ui/runtime-editor/create-world-definition-edits.ts:createWorldDefinitionEdits.editDefinition` | 0958 | same identifier, changed declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.deviceMode` | `src/ui/runtime-editor/create-world-definition-edits.ts:createWorldDefinitionEdits.deviceMode` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.deviceInput` | `src/ui/runtime-editor/create-world-definition-edits.ts:createWorldDefinitionEdits.deviceInput` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.readNumber` | `src/ui/runtime-editor/create-world-definition-edits.ts:createWorldDefinitionEdits.readNumber` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.invalidateDevicePreview` | `src/ui/runtime-editor/create-world-definition-edits.ts:createWorldDefinitionEdits.invalidateDevicePreview` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.refreshDeviceResources` | `src/ui/runtime-editor/create-world-definition-edits.ts:createWorldDefinitionEdits.refreshDeviceResources` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.isCurrent` | `src/ui/runtime-editor/create-world-definition-edits.ts:createWorldDefinitionEdits.isCurrent` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.enable` | `src/ui/runtime-editor/create-world-definition-edits.ts:createWorldDefinitionEdits.enable` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.showReference` | `src/ui/runtime-editor/create-world-definition-edits.ts:createWorldDefinitionEdits.showReference` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.editSpotCollection` | `src/ui/runtime-editor/create-world-spot-edits.ts:createWorldSpotEdits.editSpotCollection` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.commit` | `src/ui/runtime-editor/create-world-spot-edits.ts:createWorldSpotEdits.commit` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.changeCondition` | `src/ui/runtime-editor/create-world-spot-edits.ts:createWorldSpotEdits.changeCondition` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.editSpotPayment` | `src/ui/runtime-editor/create-world-spot-edits.ts:createWorldSpotEdits.editSpotPayment` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.commit` | `src/ui/runtime-editor/create-world-spot-edits.ts:createWorldSpotEdits.commit` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.condition` | `src/ui/runtime-editor/create-world-spot-edits.ts:createWorldSpotEdits.condition` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.available` | `src/ui/runtime-editor/world-browser-bindings.ts:bindWorldEditor.available` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.workingFields` | `src/ui/runtime-editor/world-browser-bindings.ts:bindWorldEditor.workingFields` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.editWorkingDefinitions` | `src/ui/runtime-editor/world-browser-bindings.ts:bindWorldEditor.editWorkingDefinitions` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.report` | `src/ui/runtime-editor/world-browser-bindings.ts:bindWorldEditor.report` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.refreshSave` | `src/ui/runtime-editor/world-browser-bindings.ts:bindWorldEditor.refreshSave` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:createWorldEditorBusinessColumns.editField` | `src/ui/runtime-editor/world-browser-bindings.ts:bindWorldEditor.editField` | 0958 | same identifier, changed declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:worldTables` | `src/ui/runtime-editor/world-edit-model.ts:worldTables` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:worldDefaults` | `src/ui/runtime-editor/world-edit-model.ts:worldDefaults` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:worldWorkingFields` | `src/ui/runtime-editor/world-edit-model.ts:worldWorkingFields` | 0958 | same identifier, changed declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:worldWorkingFields.hasPending` | `src/ui/runtime-editor/world-edit-model.ts:worldWorkingFields.hasPending` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:acceptedWorldViewEdits` | `src/ui/runtime-editor/world-edit-model.ts:acceptedWorldViewEdits` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:WorldFields` | `src/ui/runtime-editor/world-edit-model.ts:WorldFields` | 0958 | same identifier, changed declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:worldWorkingLists` | `src/ui/runtime-editor/world-edit-model.ts:worldWorkingLists` | 0958 | same identifier, changed declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:worldWorkingLists.payments` | `src/ui/runtime-editor/world-edit-model.ts:worldWorkingLists.payments` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:worldFieldValue` | `src/ui/runtime-editor/world-edit-model.ts:worldFieldValue` | 0958 | same identifier, changed declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:worldDefaultIds` | `src/ui/runtime-editor/world-edit-model.ts:worldDefaultIds` | 0958 | same identifier, changed declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:worldTagInputs` | `src/ui/runtime-editor/world-edit-model.ts:worldTagInputs` | 0958 | same identifier, changed declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:mountedWorldSaves` | `src/ui/runtime-editor/world-edit-model.ts:mountedWorldSaves` | 0958 | same normalized declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:worldSaveButtonLabel` | `src/ui/runtime-editor/world-edit-model.ts:worldSaveButtonLabel` | 0958 | same identifier, changed declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:OpenDeviceQuery` | `src/ui/runtime-editor/world-edit-ports.ts:OpenDeviceQuery` | 0958 | same identifier, changed declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:OpenWorldAction` | `src/ui/runtime-editor/world-edit-ports.ts:OpenWorldAction` | 0958 | same identifier, changed declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:OpenWorldList` | `src/ui/runtime-editor/world-edit-ports.ts:OpenWorldList` | 0958 | same identifier, changed declaration | 否 |
| `src/ui/runtime-editor/world-browser.ts:OpenWorldCondition` | `src/ui/runtime-editor/world-edit-ports.ts:OpenWorldCondition` | 0958 | same identifier, changed declaration | 否 |
| `src/ui/runtime-editor/actions.ts:bindRuntimeInitAreaActions` | `src/ui/runtime-editor/world-form-bindings.ts:bindRuntimeInitAreaActions` | 0925 | same identifier, changed declaration | 否 |
| `src/ui/runtime-editor/actions.ts:bindRuntimeInitAreaActions.closePicker` | `src/ui/runtime-editor/world-form-bindings.ts:bindRuntimeInitAreaActions.closePicker` | 0925 | same normalized declaration | 否 |
| `src/ui/runtime-editor/actions.ts:bindRuntimeInitAreaActions.openPicker` | `src/ui/runtime-editor/world-form-bindings.ts:bindRuntimeInitAreaActions.openPicker` | 0925 | same normalized declaration | 否 |
| `src/ui/runtime-editor/actions.ts:bindRuntimeInitAreaActions.chooseOption` | `src/ui/runtime-editor/world-form-bindings.ts:bindRuntimeInitAreaActions.chooseOption` | 0925 | same normalized declaration | 否 |
| `src/ui/runtime-editor/actions.ts:bindRuntimeInitAreaActions.reorder` | `src/ui/runtime-editor/world-form-bindings.ts:bindRuntimeInitAreaActions.reorder` | 0925 | same identifier, changed declaration | 否 |
| `src/ui/runtime-editor/actions.ts:bindRuntimeAreaTopologyActions` | `src/ui/runtime-editor/world-form-bindings.ts:bindRuntimeAreaTopologyActions` | 0925 | same identifier, changed declaration | 否 |
| `src/ui/runtime-editor/actions.ts:bindRuntimeAreaTopologyActions.closePicker` | `src/ui/runtime-editor/world-form-bindings.ts:bindRuntimeAreaTopologyActions.closePicker` | 0925 | same normalized declaration | 否 |
| `src/ui/runtime-editor/actions.ts:bindRuntimeAreaTopologyActions.openPicker` | `src/ui/runtime-editor/world-form-bindings.ts:bindRuntimeAreaTopologyActions.openPicker` | 0925 | same normalized declaration | 否 |
| `src/ui/runtime-editor/actions.ts:bindRuntimeAreaTopologyActions.chooseOption` | `src/ui/runtime-editor/world-form-bindings.ts:bindRuntimeAreaTopologyActions.chooseOption` | 0925 | same normalized declaration | 否 |
| `src/ui/runtime/context.ts:PresentationHostStateResult` | `src/ui/runtime/context-contracts.ts:PresentationHostStateResult` | 0900 | same normalized declaration | 否 |
| `src/ui/runtime/context.ts:MapFlowReader` | `src/ui/runtime/context-contracts.ts:MapFlowReader` | 0900 | same normalized declaration | 否 |
| `src/ui/runtime/context.ts:UIContext` | `src/ui/runtime/context-contracts.ts:UIContext` | 0900 | same identifier, changed declaration | 否 |
| `src/ui/main.ts:boot.persist` | `src/ui/startup/player-startup.ts:bindPlayerDriver.persist` | 0906 | same identifier, changed declaration | 是 |
| `src/ui/main.ts:boot.onPageHide` | `src/ui/startup/player-startup.ts:bindPlayerDriver.onPageHide` | 0906 | same identifier, changed declaration | 否 |
| `src/ui/story-editor/controller.ts:StoryEditorController.authorRelations.visit` | `src/ui/story-editor/author-story-analysis-session.ts:AuthorStoryAnalysisSession.read.visit` | 0921 | same normalized declaration | 否 |
| `src/ui/story-editor/controller.ts:StoryEditorController.bindWorkspace` | `src/ui/story-editor/binding-contracts.ts:BindingState` | 0920 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/ui/story-editor/controller.ts:StoryEditorController.bindWorkspace` | `src/ui/story-editor/binding-document.ts:documentClick` | 0920 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/ui/story-editor/controller.ts:StoryEditorController.bindWorkspace` | `src/ui/story-editor/binding-document.ts:documentInput` | 0920 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/ui/story-editor/controller.ts:writeThemeContentValue` | `src/ui/story-editor/binding-inspector.ts:writeThemeContentValue` | 0920 | same identifier, changed declaration | 否 |
| `src/ui/story-editor/controller.ts:StoryEditorController.bind.reset` | `src/ui/story-editor/binding-inspector.ts:designerClick.reset` | 0920 | same normalized declaration | 否 |
| `src/ui/story-editor/controller.ts:StoryEditorController.bind.unbind` | `src/ui/story-editor/binding-inspector.ts:inspectorClick.unbind` | 0920 | same normalized declaration | 否 |
| `src/ui/story-editor/controller.ts:STORY_EDITOR_DRAG_TYPE` | `src/ui/story-editor/binding-node-interactions.ts:STORY_EDITOR_DRAG_TYPE` | 0920 | same normalized declaration | 否 |
| `src/ui/story-editor/controller.ts:StoryEditorDragItem` | `src/ui/story-editor/binding-node-interactions.ts:StoryEditorDragItem` | 0920 | same normalized declaration | 否 |
| `src/ui/story-editor/controller.ts:readStoryDragItem` | `src/ui/story-editor/binding-node-interactions.ts:readStoryDragItem` | 0920 | same normalized declaration | 否 |
| `src/ui/story-editor/controller.ts:hasFlowFlag` | `src/ui/story-editor/binding-node-interactions.ts:hasFlowFlag` | 0920 | same normalized declaration | 否 |
| `src/ui/story-editor/controller.ts:storyDropAnchor` | `src/ui/story-editor/binding-node-interactions.ts:storyDropAnchor` | 0920 | same normalized declaration | 否 |
| `src/ui/story-editor/controller.ts:workingDropAnchor` | `src/ui/story-editor/binding-node-interactions.ts:workingDropAnchor` | 0920 | same normalized declaration | 否 |
| `src/ui/story-editor/controller.ts:ChoiceFlagDropTarget` | `src/ui/story-editor/binding-node-interactions.ts:ChoiceFlagDropTarget` | 0920 | same normalized declaration | 否 |
| `src/ui/story-editor/controller.ts:choiceFlagDropTarget` | `src/ui/story-editor/binding-node-interactions.ts:choiceFlagDropTarget` | 0920 | same normalized declaration | 否 |
| `src/ui/story-editor/controller.ts:storyFlagBindingDrop` | `src/ui/story-editor/binding-node-interactions.ts:storyFlagBindingDrop` | 0920 | same normalized declaration | 否 |
| `src/ui/story-editor/controller.ts:clearStoryFlagDropStates` | `src/ui/story-editor/binding-node-interactions.ts:clearStoryFlagDropStates` | 0920 | same normalized declaration | 否 |
| `src/ui/story-editor/controller.ts:flagTableDropTarget` | `src/ui/story-editor/binding-node-interactions.ts:flagTableDropTarget` | 0920 | same normalized declaration | 否 |
| `src/ui/story-editor/controller.ts:highlightStoryDropAnchor` | `src/ui/story-editor/binding-node-interactions.ts:highlightStoryDropAnchor` | 0920 | same normalized declaration | 否 |
| `src/ui/story-editor/controller.ts:StoryEditorController.bind.contextMenu` | `src/ui/story-editor/binding-node-interactions.ts:StoryNodeInteractions.handlers.contextMenu` | 0920 | same identifier, changed declaration | 否 |
| `src/ui/story-editor/controller.ts:StoryEditorController.bind.dragStart` | `src/ui/story-editor/binding-node-interactions.ts:StoryNodeInteractions.handlers.dragStart` | 0920 | same identifier, changed declaration | 否 |
| `src/ui/story-editor/controller.ts:StoryEditorController.bind.dragOver` | `src/ui/story-editor/binding-node-interactions.ts:StoryNodeInteractions.handlers.dragOver` | 0920 | same identifier, changed declaration | 否 |
| `src/ui/story-editor/controller.ts:StoryEditorController.bind.dragLeave` | `src/ui/story-editor/binding-node-interactions.ts:StoryNodeInteractions.handlers.dragLeave` | 0920 | same identifier, changed declaration | 否 |
| `src/ui/story-editor/controller.ts:StoryEditorController.bind.dragEnd` | `src/ui/story-editor/binding-node-interactions.ts:StoryNodeInteractions.handlers.dragEnd` | 0920 | same identifier, changed declaration | 否 |
| `src/ui/story-editor/controller.ts:StoryEditorController.bind.overlayPointerDown` | `src/ui/story-editor/binding-node-interactions.ts:StoryNodeInteractions.handlers.overlayPointerDown` | 0920 | same identifier, changed declaration | 否 |
| `src/ui/story-editor/controller.ts:StoryEditorController.bind.overlayPointerMove` | `src/ui/story-editor/binding-node-interactions.ts:StoryNodeInteractions.handlers.overlayPointerMove` | 0920 | same identifier, changed declaration | 否 |
| `src/ui/story-editor/controller.ts:StoryEditorController.bind.overlayPointerEnd` | `src/ui/story-editor/binding-node-interactions.ts:StoryNodeInteractions.handlers.overlayPointerEnd` | 0920 | same identifier, changed declaration | 否 |
| `src/ui/story-editor/controller.ts:StoryEditorController.bind.apply` | `src/ui/story-editor/binding-node-interactions.ts:StoryNodeInteractions.handlers.apply` | 0920 | same normalized declaration | 否 |
| `src/ui/story-editor/controller.ts:StoryEditorController.bind.nodeKeydown` | `src/ui/story-editor/binding-node-interactions.ts:StoryNodeInteractions.handlers.nodeKeydown` | 0920 | same identifier, changed declaration | 否 |
| `src/ui/story-editor/controller.ts:StoryEditorController.bind.doubleClick` | `src/ui/story-editor/binding-node-interactions.ts:StoryNodeInteractions.handlers.doubleClick` | 0920 | same identifier, changed declaration | 否 |
| `src/ui/story-editor/controller.ts:StoryEditorController.bind.linkedStoryComposition` | `src/ui/story-editor/binding-node-interactions.ts:StoryNodeInteractions.handlers.linkedStoryComposition` | 0920 | same identifier, changed declaration | 否 |
| `src/ui/story-editor/controller.ts:StoryEditorController.bind.linkedStoryFocus` | `src/ui/story-editor/binding-node-interactions.ts:StoryNodeInteractions.handlers.linkedStoryFocus` | 0920 | same identifier, changed declaration | 否 |
| `src/ui/story-editor/controller.ts:StoryEditorController.bindWorkspace` | `src/ui/story-editor/binding-preview-reference.ts:previewReferenceClick` | 0920 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/ui/story-editor/directory-management.ts:directoryDesignFields` | `src/ui/story-editor/directory-catalog-session.ts:directoryDesignFields` | 0958 | same normalized declaration | 否 |
| `src/ui/story-editor/directory-management.ts:DirectoryDesignField` | `src/ui/story-editor/directory-catalog-session.ts:DirectoryDesignField` | 0958 | same normalized declaration | 否 |
| `src/ui/story-editor/directory-management.ts:DirectoryManagementOptions` | `src/ui/story-editor/directory-catalog-session.ts:DirectoryManagementOptions` | 0958 | same identifier, changed declaration | 否 |
| `src/ui/story-editor/directory-management.ts:HistoricalStoryDirectory` | `src/ui/story-editor/directory-catalog-session.ts:HistoricalStoryDirectory` | 0958 | same normalized declaration | 否 |
| `src/ui/story-editor/directory-management.ts:createStoryDirectoryManagement.readPack` | `src/ui/story-editor/directory-catalog-session.ts:openDirectoryCatalog.readPack` | 0958 | same normalized declaration | 否 |
| `src/ui/story-editor/directory-management.ts:createStoryDirectoryManagement.directoryDefinitions` | `src/ui/story-editor/directory-catalog-session.ts:openDirectoryCatalog.directoryDefinitions` | 0958 | same normalized declaration | 否 |
| `src/ui/story-editor/directory-management.ts:createStoryDirectoryManagement.build` | `src/ui/story-editor/directory-catalog-session.ts:openDirectoryCatalog.build` | 0958 | same normalized declaration | 否 |
| `src/ui/story-editor/directory-management.ts:createStoryDirectoryManagement.canSetPath` | `src/ui/story-editor/directory-catalog-session.ts:openDirectoryCatalog.canSetPath` | 0958 | same normalized declaration | 否 |
| `src/ui/story-editor/directory-management.ts:createStoryDirectoryManagement.canPlace` | `src/ui/story-editor/directory-catalog-session.ts:openDirectoryCatalog.canPlace` | 0958 | same normalized declaration | 否 |
| `src/ui/story-editor/directory-management.ts:createStoryDirectoryManagement.historicDefinition` | `src/ui/story-editor/directory-catalog-session.ts:openDirectoryCatalog.historicDefinition` | 0958 | same normalized declaration | 否 |
| `src/ui/story-editor/directory-management.ts:createStoryDirectoryManagement.title` | `src/ui/story-editor/directory-catalog-session.ts:openDirectoryCatalog.title` | 0958 | same normalized declaration | 否 |
| `src/ui/story-editor/directory-management.ts:createStoryDirectoryManagement.candidatesAt` | `src/ui/story-editor/directory-catalog-session.ts:openDirectoryCatalog.candidatesAt` | 0958 | same normalized declaration | 否 |
| `src/ui/story-editor/directory-management.ts:createStoryDirectoryManagement.candidates` | `src/ui/story-editor/directory-catalog-session.ts:openDirectoryCatalog.candidates` | 0958 | same normalized declaration | 否 |
| `src/ui/story-editor/directory-management.ts:createStoryDirectoryManagement.primaryOf` | `src/ui/story-editor/directory-catalog-session.ts:openDirectoryCatalog.primaryOf` | 0958 | same normalized declaration | 否 |
| `src/ui/story-editor/directory-management.ts:createStoryDirectoryManagement.candidate` | `src/ui/story-editor/directory-catalog-session.ts:openDirectoryCatalog.candidate` | 0958 | same normalized declaration | 否 |
| `src/ui/story-editor/directory-management.ts:createStoryDirectoryManagement.selectedDefinition` | `src/ui/story-editor/directory-catalog-session.ts:openDirectoryCatalog.selectedDefinition` | 0958 | same normalized declaration | 否 |
| `src/ui/story-editor/directory-management.ts:createStoryDirectoryManagement.ownsDesign` | `src/ui/story-editor/directory-catalog-session.ts:openDirectoryCatalog.ownsDesign` | 0958 | same normalized declaration | 否 |
| `src/ui/story-editor/directory-management.ts:createStoryDirectoryManagement.canEditDesign` | `src/ui/story-editor/directory-catalog-session.ts:openDirectoryCatalog.canEditDesign` | 0958 | same normalized declaration | 否 |
| `src/ui/story-editor/directory-management.ts:createStoryDirectoryManagement.themes` | `src/ui/story-editor/directory-catalog-session.ts:openDirectoryCatalog.themes` | 0958 | same normalized declaration | 否 |
| `src/ui/story-editor/directory-management.ts:createStoryDirectoryManagement.movable` | `src/ui/story-editor/directory-catalog-session.ts:openDirectoryCatalog.movable` | 0958 | same normalized declaration | 否 |
| `src/ui/story-editor/directory-management.ts:createStoryDirectoryManagement.selected` | `src/ui/story-editor/directory-design-draft.ts:planDirectoryDesign.selected` | 0958 | same normalized declaration | 否 |
| `src/ui/story-editor/directory-management.ts:createStoryDirectoryManagement.exclude` | `src/ui/story-editor/directory-explorer-rows.ts:possibleParents.exclude` | 0958 | same normalized declaration | 否 |
| `src/ui/story-editor/directory-management.ts:createStoryDirectoryManagement.leaves` | `src/ui/story-editor/directory-explorer-rows.ts:directoryContentRows.leaves` | 0958 | same normalized declaration | 否 |
| `src/ui/story-editor/directory-management.ts:createStoryDirectoryManagement.branch` | `src/ui/story-editor/directory-explorer-rows.ts:directoryContentRows.branch` | 0958 | same identifier, changed declaration | 否 |
| `src/ui/story-editor/directory-management.ts:createStoryDirectoryManagement.collect` | `src/ui/story-editor/directory-explorer-rows.ts:directoryParentRows.collect` | 0958 | same normalized declaration | 否 |
| `src/ui/story-editor/controller.ts:StoryEditorController.bindDirectoryInstance.currentDirectory` | `src/ui/story-editor/directory-mount.ts:bindDirectoryMount.currentDirectory` | 0921 | same identifier, changed declaration | 否 |
| `src/ui/story-editor/controller.ts:StoryEditorController.bindDirectoryInstance.prepareDirectoryFiles` | `src/ui/story-editor/directory-mount.ts:bindDirectoryMount.prepareDirectoryFiles` | 0921 | same identifier, changed declaration | 否 |
| `src/ui/story-editor/controller.ts:StoryEditorController.bindDirectoryInstance` | `src/ui/story-editor/directory-mount.ts:bindDirectoryMount` | 0921 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/ui/story-editor/controller.ts:StoryEditorController.directoryReferences` | `src/ui/story-editor/directory-reference-projection.ts:createDirectoryReferenceProjection` | 0921 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/ui/story-editor/working-entry-outcomes.ts:entryOutcomeFields` | `src/ui/story-editor/entry-field-seeds.ts:entryOutcomeFields` | 0922 | same normalized declaration | 否 |
| `src/ui/story-editor/working-entry-outcomes.ts:EntryOutcomeField` | `src/ui/story-editor/entry-field-seeds.ts:EntryOutcomeField` | 0922 | same normalized declaration | 否 |
| `src/ui/story-editor/working-entry-outcomes.ts:isEntryOutcomeField` | `src/ui/story-editor/entry-field-seeds.ts:isEntryOutcomeField` | 0922 | same normalized declaration | 否 |
| `src/ui/story-editor/authoring-view.ts:ENTRY_FIELD_SEEDS` | `src/ui/story-editor/entry-field-seeds.ts:ENTRY_FIELD_SEEDS` | 0922 | same normalized declaration | 否 |
| `src/ui/story-editor/controller.ts:StoryEditorController.clearFlagTableDrop` | `src/ui/story-editor/flag-inspector.ts:StoryFlagInspector.clearFlagTableDrop` | 0923 | same identifier, changed declaration | 是 |
| `src/ui/story-editor/controller.ts:StoryEditorController.openFlagNavi.fileNode` | `src/ui/story-editor/flag-inspector.ts:StoryFlagInspector.openNavi.fileNode` | 0923 | same identifier, changed declaration | 否 |
| `src/ui/story-editor/controller.ts:StoryEditorController.bindReadOnlyDocument.active` | `src/ui/story-editor/preview-session.ts:StoryPreviewSession.active` | 0923 | same identifier, changed declaration | 是 |
| `src/ui/story-editor/controller.ts:StoryEditorController.close` | `src/ui/story-editor/preview-session.ts:StoryPreviewSession.close` | 0923 | same identifier, changed declaration | 是 |
| `src/ui/story-editor/controller.ts:DISCRIMINATORS` | `src/ui/story-editor/property-inspector.ts:DISCRIMINATORS` | 0923 | same normalized declaration | 否 |
| `src/ui/story-editor/controller.ts:StoryEditorController.parsePropertyPath` | `src/ui/story-editor/property-inspector.ts:parsePropertyPath` | 0923 | same identifier, changed declaration | 是 |
| `src/ui/story-editor/controller.ts:StoryEditorController.acceptsWorkingInspectorProperty` | `src/ui/story-editor/property-inspector.ts:acceptsWorkingInspectorProperty` | 0923 | same identifier, changed declaration | 是 |
| `src/ui/story-editor/controller.ts:StoryEditorController.editStoryPropertyInDraft` | `src/ui/story-editor/property-inspector.ts:editStoryPropertyInDraft` | 0923 | same identifier, changed declaration | 是 |
| `src/ui/story-editor/controller.ts:StoryEditorController.editWorkingInspectorInput` | `src/ui/story-editor/property-inspector.ts:StoryPropertyInspector.editWorkingInspectorInput` | 0923 | same identifier, changed declaration | 是 |
| `src/ui/story-editor/controller.ts:StoryEditorController.removeReadonlyProperty` | `src/ui/story-editor/property-inspector.ts:StoryPropertyInspector.removeReadonlyProperty` | 0923 | same identifier, changed declaration | 是 |
| `src/ui/story-editor/controller.ts:StoryEditorController.propertyAction` | `src/ui/story-editor/property-inspector.ts:StoryPropertyInspector.propertyAction` | 0923 | same identifier, changed declaration | 是 |
| `src/ui/story-editor/controller.ts:StoryEditorController.editChoiceCondition` | `src/ui/story-editor/property-inspector.ts:editChoiceCondition` | 0923 | same identifier, changed declaration | 是 |
| `src/ui/story-editor/controller.ts:StoryEditorController.editChoiceCondition.writeWorkingChoice` | `src/ui/story-editor/property-inspector.ts:editChoiceCondition.writeWorkingChoice` | 0923 | same identifier, changed declaration | 否 |
| `src/ui/story-editor/controller.ts:StoryEditorController.bind.click` | `src/ui/story-editor/region-binding.ts:StoryRegionBindings.bind.click` | 0920 | same identifier, changed declaration | 否 |
| `src/ui/story-editor/controller.ts:StoryEditorController.bind.input` | `src/ui/story-editor/region-binding.ts:StoryRegionBindings.bind.input` | 0920 | same identifier, changed declaration | 否 |
| `src/ui/story-editor/controller.ts:StoryEditorController.packQuery` | `src/ui/story-editor/source-session.ts:StorySourceSession.packQuery` | 0919 | same identifier, changed declaration | 是 |
| `src/ui/story-editor/controller.ts:StoryEditorController.hasRuntimePackSources` | `src/ui/story-editor/source-session.ts:StorySourceSession.hasRuntimePackSources` | 0919 | same normalized declaration | 是 |
| `src/ui/story-editor/controller.ts:StoryEditorController.storyPackEntries` | `src/ui/story-editor/source-session.ts:StorySourceSession.storyPackEntries` | 0919 | same identifier, changed declaration | 是 |
| `src/ui/story-editor/controller.ts:StoryEditorController.observeWorkingSource` | `src/ui/story-editor/source-session.ts:StorySourceSession.observeWorkingSource` | 0919 | same identifier, changed declaration | 否 |
| `src/ui/story-editor/controller.ts:StoryEditorController.releaseWorkingSource` | `src/ui/story-editor/source-session.ts:StorySourceSession.releaseWorkingSource` | 0919 | same identifier, changed declaration | 是 |
| `src/ui/story-editor/controller.ts:StoryEditorController.draftInLoadedSource` | `src/ui/story-editor/source-session.ts:StorySourceSession.draftInLoadedSource` | 0919 | same identifier, changed declaration | 是 |
| `src/ui/story-editor/controller.ts:StoryEditorController.readScopedSource` | `src/ui/story-editor/source-session.ts:StorySourceSession.readScopedSource` | 0919 | same identifier, changed declaration | 是 |
| `src/ui/story-editor/controller.ts:StoryEditorController.readScopedSource.fallbackCatalog` | `src/ui/story-editor/source-session.ts:StorySourceSession.readScopedSource.fallbackCatalog` | 0919 | same normalized declaration | 否 |
| `src/ui/story-editor/controller.ts:StoryEditorController.saveWorkingDocument` | `src/ui/story-editor/working-document-save-session.ts:StoryWorkingDocumentSaveSession` | 0919 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/ui/story-editor/controller.ts:StoryEditorController.editWorkingNodeOrder` | `src/ui/story-editor/working-node-commands.ts:planWorkingNodeOrder` | 0922 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/ui/controller/controller.ts:UIController.applyUIUpdate` | `src/ui/update/map-region-updates.ts:updateMapEntry` | 0908 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/ui/controller/controller.ts:UIController.applyUIUpdate` | `src/ui/update/map-region-updates.ts:updateMapRegion` | 0908 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/ui/controller/controller.ts:UIRefreshObservation` | `src/ui/update/ui-update-executor.ts:UIRefreshObservation` | 0908 | same normalized declaration | 否 |
| `src/ui/controller/controller.ts:UIController.applyUIUpdate` | `src/ui/update/ui-update-executor.ts:UIUpdateExecutor.apply` | 0908 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/ui/components/shared/app-shell.ts:resolveAppRoute` | `src/ui/workspace/app-route.ts:resolveAppRoute` | 0890 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller.ts:UIController.openAuthorDeclaration` | `src/ui/workspace/author-file-actions.ts:AuthorFileActions` | 0918 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/ui/workspace/author-file-versions.ts:AuthorVersionDocument` | `src/ui/workspace/author-view-contracts.ts:AuthorVersionDocument` | 0904 | same normalized declaration | 否 |
| `src/ui/workspace/author-file-versions.ts:AuthorFileView` | `src/ui/workspace/author-view-contracts.ts:AuthorFileView` | 0904 | same identifier, changed declaration | 否 |
| `src/ui/workspace/author-declaration-controls.ts:AuthorDeclarationView` | `src/ui/workspace/author-view-contracts.ts:AuthorDeclarationView` | 0904 | same normalized declaration | 否 |
| `src/ui/controller/controller.ts:UIController.bindEditorWorkbench.guardCommand` | `src/ui/workspace/editor-workbench-host.ts:mountEditorWorkbench.guardCommand` | 0916 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller.ts:UIController.bindEditorWorkbench.rememberFocus` | `src/ui/workspace/editor-workbench-host.ts:mountEditorWorkbench.rememberFocus` | 0916 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller.ts:UIController.bindEditorWorkbench.middleTab` | `src/ui/workspace/editor-workbench-host.ts:mountEditorWorkbench.middleTab` | 0916 | same normalized declaration | 否 |
| `src/ui/controller/controller.ts:UIController.bindEditorWorkbench` | `src/ui/workspace/editor-workbench-host.ts:mountEditorWorkbench` | 0916 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/ui/controller/controller.ts:UIController.refreshEntityDocument` | `src/ui/workspace/entity-sources.ts:EntityWorkbenchActions` | 0918 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/ui/workspace/game-page-renderers.ts:GamePagePreference` | `src/ui/workspace/game-page-contracts.ts:GamePagePreference` | 0899 | same normalized declaration | 否 |
| `src/ui/workspace/game-page-renderers.ts:GamePageKey` | `src/ui/workspace/game-page-contracts.ts:GamePageKey` | 0899 | same normalized declaration | 否 |
| `src/ui/workspace/game-page-renderers.ts:NextPagePart` | `src/ui/workspace/game-page-contracts.ts:NextPagePart` | 0899 | same normalized declaration | 否 |
| `src/ui/workspace/game-page-renderers.ts:NextPageRefresh` | `src/ui/workspace/game-page-contracts.ts:NextPageRefresh` | 0899 | same normalized declaration | 否 |
| `src/ui/workspace/game-page-renderers.ts:NextGamePage` | `src/ui/workspace/game-page-contracts.ts:NextGamePage` | 0899 | same identifier, changed declaration | 否 |
| `src/ui/workspace/game-page-renderers.ts:GamePageRegistry` | `src/ui/workspace/game-page-contracts.ts:GamePageRegistry` | 0899 | same normalized declaration | 否 |
| `src/ui/workspace/game-page-renderers.ts:GamePageResolution` | `src/ui/workspace/game-page-contracts.ts:GamePageResolution` | 0899 | same normalized declaration | 否 |
| `src/ui/workspace/game-page-renderers.ts:isNextPlayPage` | `src/ui/workspace/game-page-policy.ts:isNextPlayPage` | 0899 | same identifier, changed declaration | 否 |
| `src/ui/workspace/game-page-renderers.ts:gamePageKey` | `src/ui/workspace/game-page-policy.ts:gamePageKey` | 0899 | same normalized declaration | 否 |
| `src/ui/workspace/game-page-renderers.ts:selectGamePage` | `src/ui/workspace/game-page-policy.ts:selectGamePage` | 0899 | same identifier, changed declaration | 否 |
| `src/ui/workspace/game-page-renderers.ts:gamePagePreferenceKey` | `src/ui/workspace/game-page-preference.ts:gamePagePreferenceKey` | 0899 | same normalized declaration | 否 |
| `src/ui/workspace/game-page-renderers.ts:preferenceStorage` | `src/ui/workspace/game-page-preference.ts:preferenceStorage` | 0899 | same normalized declaration | 否 |
| `src/ui/workspace/game-page-renderers.ts:readGamePagePreference` | `src/ui/workspace/game-page-preference.ts:readGamePagePreference` | 0899 | same normalized declaration | 否 |
| `src/ui/workspace/game-page-renderers.ts:rememberGamePagePreference` | `src/ui/workspace/game-page-preference.ts:rememberGamePagePreference` | 0899 | same normalized declaration | 否 |
| `src/ui/controller/controller.ts:UIController.prepareAuthoringSources.clear` | `src/ui/workspace/next-page-appearance.ts:NextPagePortals.clear` | 0912 | same identifier, changed declaration | 是 |
| `src/ui/workspace/next-play-scene.ts:NextPlayScene` | `src/ui/workspace/next-play-scene-contract.ts:NextPlayScene` | 0899 | same normalized declaration | 否 |
| `src/ui/components/character/next-gacha-page.ts:StoredPull` | `src/ui/workspace/page-local-state.ts:StoredPull` | 0898 | same normalized declaration | 否 |
| `src/ui/components/character/next-gacha-page.ts:KnownPull` | `src/ui/workspace/page-local-state.ts:KnownPull` | 0898 | same identifier, changed declaration | 否 |
| `src/ui/components/character/next-gacha-page.ts:GachaVisitBatch` | `src/ui/workspace/page-local-state.ts:GachaVisitBatch` | 0898 | same normalized declaration | 否 |
| `src/ui/components/character/next-gacha-page.ts:NextGachaPageState` | `src/ui/workspace/page-local-state.ts:NextGachaPageState` | 0898 | same normalized declaration | 否 |
| `src/ui/components/settings/next-settings-page.ts:NextSettingsSection` | `src/ui/workspace/page-local-state.ts:NextSettingsSection` | 0898 | same normalized declaration | 否 |
| `src/ui/components/settings/next-settings-page.ts:NextSettingsDetail` | `src/ui/workspace/page-local-state.ts:NextSettingsDetail` | 0898 | same normalized declaration | 否 |
| `src/ui/controller/controller.ts:UIController.renderApp` | `src/ui/workspace/page-mount-transaction.ts:mountWorkspacePage` | 0910 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/ui/components/shared/app-shell.ts:MapEntrySourceBinding` | `src/ui/workspace/panel-state.ts:MapEntrySourceBinding` | 0898 | same normalized declaration | 否 |
| `src/ui/components/shared/app-shell.ts:SendGatePhase` | `src/ui/workspace/panel-state.ts:SendGatePhase` | 0898 | same normalized declaration | 否 |
| `src/ui/components/shared/app-shell.ts:ActiveBanner` | `src/ui/workspace/panel-state.ts:ActiveBanner` | 0898 | same normalized declaration | 否 |
| `src/ui/components/shared/app-shell.ts:StoryGateState` | `src/ui/workspace/panel-state.ts:StoryGateState` | 0898 | same normalized declaration | 否 |
| `src/ui/components/shared/app-shell.ts:PanelState` | `src/ui/workspace/panel-state.ts:PanelState` | 0898 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller.ts:UIController.refreshCurrentSpotCards` | `src/ui/workspace/player-region-refresh.ts:refreshBoundRegion` | 0914 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/ui/controller/controller.ts:UIController.refreshCurrentAreaNav` | `src/ui/workspace/player-region-refresh.ts:refreshBoundRegion` | 0914 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/ui/controller/controller.ts:UIController.refreshMountedNextGamePage.perform` | `src/ui/workspace/retained-page-projection.ts:refreshMountedPage.perform` | 0910 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller.ts:UIController.refreshMountedNextGamePage` | `src/ui/workspace/retained-page-projection.ts:refreshMountedPage` | 0910 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/ui/controller/controller.ts:UIController.renderApp` | `src/ui/workspace/system-page-state.ts:prepareServicePageFacts` | 0915 | reviewed responsibility slice; not equivalent whole body | 是 |
| `src/ui/components/shared/workspace-frame.ts:WorkspaceSlot` | `src/ui/workspace/workspace-frame-contracts.ts:WorkspaceSlot` | 0899 | same normalized declaration | 否 |
| `src/ui/components/shared/workspace-frame.ts:WorkspaceLayoutPreset` | `src/ui/workspace/workspace-frame-contracts.ts:WorkspaceLayoutPreset` | 0899 | same normalized declaration | 否 |
| `src/ui/components/shared/workspace-frame.ts:WorkspaceComposition` | `src/ui/workspace/workspace-frame-contracts.ts:WorkspaceComposition` | 0899 | same normalized declaration | 否 |
| `src/ui/components/shared/workspace-frame.ts:WorkspaceResponsiveProfile` | `src/ui/workspace/workspace-frame-contracts.ts:WorkspaceResponsiveProfile` | 0899 | same normalized declaration | 否 |
| `src/ui/components/shared/workspace-frame.ts:WorkspaceScrollMode` | `src/ui/workspace/workspace-frame-contracts.ts:WorkspaceScrollMode` | 0899 | same normalized declaration | 否 |
| `src/ui/components/shared/workspace-frame.ts:WorkspaceScrollOwner` | `src/ui/workspace/workspace-frame-contracts.ts:WorkspaceScrollOwner` | 0899 | same normalized declaration | 否 |
| `src/ui/components/shared/workspace-frame.ts:WorkspaceSurface` | `src/ui/workspace/workspace-frame-contracts.ts:WorkspaceSurface` | 0899 | same normalized declaration | 否 |
| `src/ui/components/shared/workspace-frame.ts:WorkspaceColumnBinding` | `src/ui/workspace/workspace-frame-contracts.ts:WorkspaceColumnBinding` | 0899 | same normalized declaration | 否 |
| `src/ui/components/shared/workspace-frame.ts:WorkspaceColumnBindingResult` | `src/ui/workspace/workspace-frame-contracts.ts:WorkspaceColumnBindingResult` | 0899 | same normalized declaration | 否 |
| `src/ui/components/shared/workspace-frame.ts:WorkspaceColumnSpec` | `src/ui/workspace/workspace-frame-contracts.ts:WorkspaceColumnSpec` | 0899 | same identifier, changed declaration | 否 |
| `src/ui/components/shared/workspace-frame.ts:WorkspaceLayoutSpec` | `src/ui/workspace/workspace-frame-contracts.ts:WorkspaceLayoutSpec` | 0899 | same normalized declaration | 否 |
| `src/ui/components/shared/workspace-frame.ts:WorkspaceFrameBase` | `src/ui/workspace/workspace-frame-contracts.ts:WorkspaceFrameBase` | 0899 | same normalized declaration | 否 |
| `src/ui/components/shared/workspace-frame.ts:WorkspaceFrameSpec` | `src/ui/workspace/workspace-frame-contracts.ts:WorkspaceFrameSpec` | 0899 | same normalized declaration | 否 |
| `src/ui/components/shared/workspace-frame.ts:WorkspaceLayoutMarkupSpec` | `src/ui/workspace/workspace-frame-contracts.ts:WorkspaceLayoutMarkupSpec` | 0899 | same normalized declaration | 否 |
| `src/ui/controller/controller.ts:NextReturnSource` | `src/ui/workspace/workspace-navigation.ts:NextReturnSource` | 0909 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller.ts:UIController.workspaceRouteRef` | `src/ui/workspace/workspace-navigation.ts:workspaceRouteRef` | 0909 | same identifier, changed declaration | 否 |
| `src/ui/controller/controller.ts:UIController.currentWorkspaceRoute` | `src/ui/workspace/workspace-navigation.ts:currentWorkspaceRoute` | 0909 | same identifier, changed declaration | 是 |
| `src/ui/controller/controller.ts:UIController.returnFromMapEntry` | `src/ui/workspace/workspace-navigation.ts:returnFromMapEntry` | 0909 | same identifier, changed declaration | 是 |
| `src/ui/controller/controller.ts:UIController.returnFromAreaWorkspace` | `src/ui/workspace/workspace-navigation.ts:returnFromAreaWorkspace` | 0909 | same identifier, changed declaration | 是 |
| `src/ui/components/shared/app-shell.ts:WorkspaceReturnContext` | `src/ui/workspace/workspace-state.ts:WorkspaceReturnContext` | 0898 | same normalized declaration | 否 |
| `src/ui/components/shared/app-shell.ts:ShopReturnContext` | `src/ui/workspace/workspace-state.ts:ShopReturnContext` | 0898 | same normalized declaration | 否 |
| `src/ui/components/shared/app-shell.ts:ShopFeedEntry` | `src/ui/workspace/workspace-state.ts:ShopFeedEntry` | 0898 | same normalized declaration | 否 |
| `src/ui/components/shared/app-shell.ts:ShopWorkspaceState` | `src/ui/workspace/workspace-state.ts:ShopWorkspaceState` | 0898 | same normalized declaration | 否 |
| `src/ui/components/shared/app-shell.ts:CharacterWorkspaceState` | `src/ui/workspace/workspace-state.ts:CharacterWorkspaceState` | 0898 | same normalized declaration | 否 |
| `src/ui/components/shared/app-shell.ts:ContactsWorkspaceState` | `src/ui/workspace/workspace-state.ts:ContactsWorkspaceState` | 0898 | same normalized declaration | 否 |
| `src/ui/components/shared/app-shell.ts:StoryWorkspaceState` | `src/ui/workspace/workspace-state.ts:StoryWorkspaceState` | 0898 | same normalized declaration | 否 |
| `src/ui/components/shared/app-shell.ts:StoryReplayState` | `src/ui/workspace/workspace-state.ts:StoryReplayState` | 0898 | same identifier, changed declaration | 否 |
| `src/ui/components/shared/app-shell.ts:OperationWorkspaceState` | `src/ui/workspace/workspace-state.ts:OperationWorkspaceState` | 0898 | same normalized declaration | 否 |
| `src/ui/components/shared/app-shell.ts:WorkspaceState` | `src/ui/workspace/workspace-state.ts:WorkspaceState` | 0898 | same normalized declaration | 否 |

## 任务记录索引

- 0889：`ai/plan/task-0889-ts-atlas.md`（待验收）
- 0890：`ai/plan/task-0890-shell-direction.md`（待验收）
- 0891：`ai/plan/task-0891-num-direction.md`（待验收）
- 0892：`ai/plan/task-0892-engine-contracts.md`（待验收）
- 0893：`ai/plan/task-0893-engine-evaluation.md`（待验收）
- 0894：`ai/plan/task-0894-engine-execution.md`（待验收）
- 0895：`ai/plan/task-0895-engine-design.md`（待验收）
- 0896：`ai/plan/task-0896-data-contracts.md`（待验收）
- 0897：`ai/plan/task-0897-boundary-ratchet.md`（待验收）
- 0898：`ai/plan/task-0898-panel-contracts.md`（待验收）
- 0899：`ai/plan/task-0899-page-contracts.md`（待验收）
- 0900：`ai/plan/task-0900-view-context.md`（待验收）
- 0901：`ai/plan/task-0901-ui-host-ports.md`（待验收）
- 0902：`ai/plan/task-0902-commerce-ports.md`（待验收）
- 0903：`ai/plan/task-0903-story-ports.md`（待验收）
- 0904：`ai/plan/task-0904-service-ports.md`（待验收）
- 0905：`ai/plan/task-0905-visual-ports.md`（待验收）
- 0906：`ai/plan/task-0906-ui-composition.md`（待验收）
- 0907：`ai/plan/task-0907-ui-lifecycle.md`（待验收）
- 0908：`ai/plan/task-0908-ui-update.md`（待验收）
- 0909：`ai/plan/task-0909-ui-navigation.md`（待验收）
- 0910：`ai/plan/task-0910-ui-render.md`（待验收）
- 0911：`ai/plan/task-0911-ui-chat.md`（待验收）
- 0912：`ai/plan/task-0912-ui-visual.md`（待验收）
- 0913：`ai/plan/task-0913-ui-overlay.md`（待验收）
- 0914：`ai/plan/task-0914-ui-play.md`（待验收）
- 0915：`ai/plan/task-0915-ui-system.md`（待验收）
- 0916：`ai/plan/task-0916-editor-host.md`（待验收）
- 0917：`ai/plan/task-0917-editor-navigation.md`（待验收）
- 0918：`ai/plan/task-0918-editor-documents.md`（待验收）
- 0919：`ai/plan/task-0919-story-editor-session.md`（待验收）
- 0920：`ai/plan/task-0920-story-editor-bind.md`（待验收）
- 0921：`ai/plan/task-0921-story-editor-tree.md`（待验收）
- 0922：`ai/plan/task-0922-story-editor-model.md`（待验收）
- 0923：`ai/plan/task-0923-story-editor-inspector.md`（待验收）
- 0924：`ai/plan/task-0924-story-editor-preview.md`（待验收）
- 0925：`ai/plan/task-0925-runtime-editor-actions.md`（待验收）
- 0926：`ai/plan/task-0926-world-editor.md`（待验收）
- 0927：`ai/plan/task-0927-runtime-surface.md`（待验收）
- 0928：`ai/plan/task-0928-game-composition.md`（待验收）
- 0929：`ai/plan/task-0929-runtime-ownership.md`（待验收）
- 0930：`ai/plan/task-0930-runtime-adopt.md`（待验收）
- 0931：`ai/plan/task-0931-runtime-restore.md`（待验收）
- 0932：`ai/plan/task-0932-runtime-write.md`（待验收）
- 0933：`ai/plan/task-0933-pack-library.md`（待验收）
- 0934：`ai/plan/task-0934-pack-build.md`（待验收）
- 0935：`ai/plan/task-0935-author-sources.md`（待验收）
- 0936：`ai/plan/task-0936-world-domain.md`（待验收）
- 0937：`ai/plan/task-0937-economy-domain.md`（待验收）
- 0938：`ai/plan/task-0938-character-domain.md`（待验收）
- 0939：`ai/plan/task-0939-content-boundary.md`（待验收）
- 0940：`ai/plan/task-0940-story-entry.md`（待验收）
- 0941：`ai/plan/task-0941-story-request.md`（待验收）
- 0942：`ai/plan/task-0942-story-session.md`（待验收）
- 0943：`ai/plan/task-0943-story-node.md`（待验收）
- 0944：`ai/plan/task-0944-story-completion.md`（待验收）
- 0945：`ai/plan/task-0945-story-recovery.md`（待验收）
- 0946：`ai/plan/task-0946-story-preview.md`（待验收）
- 0947：`ai/plan/task-0947-map-boundary.md`（待验收）
- 0948：`ai/plan/task-0948-map-resolvers.md`（待验收）
- 0949：`ai/plan/task-0949-map-planning.md`（待验收）
- 0950：`ai/plan/task-0950-map-restore.md`（待验收）
- 0951：`ai/plan/task-0951-map-validation.md`（待验收）
- 0952：`ai/plan/task-0952-map-progress.md`（待验收）
- 0953：`ai/plan/task-0953-operation-boundary.md`（待验收）
- 0954：`ai/plan/task-0954-operation-transition.md`（待验收）
- 0955：`ai/plan/task-0955-operation-restore.md`（待验收）
- 0956：`ai/plan/task-0956-operation-actions.md`（待验收）
- 0957：`ai/plan/task-0957-operation-gestures.md`（待验收）
- 0958：`ai/plan/task-0958-architecture-residuals.md`（待验收）
- 0959：`ai/plan/task-0959-architecture-coverage.md`（待验收）
- 0960：`ai/plan/task-0960-architecture-change-cost.md`（待验收）
- 0961：`ai/plan/task-0961-architecture-regression.md`（待验收）
- 0962：`ai/plan/task-0962-architecture-handoff.md`（待验收）

## 退役决定

- `b1796308:src/ui/columns/authored-story-catalog.ts`（0915）：旧路径纯转发退役；真实调用者直接读取领域目录。 真实去向 `src/arona-clicker/content/story/authored-story-catalog.ts`。
- `b1796308:src/arona-clicker/runtime/story-node-playback.ts`（0943）：无跟踪消费者的旧工厂退役；正式 StoryNodePlayer 与 contract 并非新替身。

## 施工期间新增、最后退休的中间路径

- `9bc9a98d:src/ui/controller/action-ports.ts`（0902 → 0958）：原阶段的实际 capability 装配移入唯一组合入口，旧中间源码不再存在。 原责任：`src/ui/controller/controller.ts`、`0e666f00:src/ui/controller/controller-actions-inventory.ts`、`0e666f00:src/ui/controller/controller-actions-contacts.ts`；最终：`src/ui/controller/controller.ts`。
- `9bc9a98d:src/ui/controller/area-map-host.ts`（0914 → 0958）：原阶段的实际 capability 装配移入唯一组合入口，旧中间源码不再存在。 原责任：`src/ui/controller/controller.ts`、`src/ui/workspace/area-map-controller.ts`；最终：`src/ui/controller/controller.ts`。
- `9bc9a98d:src/ui/controller/author-file-actions.ts`（0918 → 0958）：原阶段的实际 capability 装配移入唯一组合入口，旧中间源码不再存在。 原责任：`src/ui/controller/controller.ts`、`src/ui/workspace/pack-working-files.ts`、`src/ui/workspace/pack-working-definitions.ts`；最终：`src/ui/controller/controller.ts`。
- `9bc9a98d:src/ui/controller/controller-service-ports.ts`（0904 → 0958）：原阶段的实际 capability 装配移入唯一组合入口，旧中间源码不再存在。 原责任：`src/ui/controller/controller.ts`；最终：`src/ui/controller/controller.ts`。
- `9bc9a98d:src/ui/controller/next-page-bindings.ts`（0902 → 0958）：原阶段的实际 capability 装配移入唯一组合入口，旧中间源码不再存在。 原责任：`src/ui/controller/controller.ts`、`src/ui/workspace/game-page-renderers.ts`；最终：`src/ui/controller/controller.ts`。
