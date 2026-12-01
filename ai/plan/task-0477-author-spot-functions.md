# Task 0477 · 迁移 Spot 的功能、揭示和卡池

状态：待处理

## 1. 任务目标与范围

在文件版 Spot 表单切换功能类型、挑选地图或商店等目标并维护揭示和抽取池。本切片对应 M04-B 的 E4d，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`SpotFunctionalityDef` 在 `world.ts` 定义 `kind`、`requiresOwned`、条件与各类型引用。`SpotDef` 有 `revealTriggers`、`gachaPools` 等。现有 `runtime-editor/collection-prototypes.ts` 和 `actions.ts` 涉及 Runtime 草稿集合。

## 3. 目标设计

### 现用功能、揭示和池的真实形状

`world.ts::SpotFunctionalityDef` 共有 id、requiresOwned?、condition?、kind，可带 `resource/amount/amountPerLevel/startLevel/shopId/operationEventId/mapId/mapEntryLabel/extra`。合同的 kind 有 flow、linearYield、restartInit、hardResetInit、gacha、shop、operationEntry、mapEntry、variantTrainingEntry。`SpotDef` 另外持有 `revealTriggers?:RevealTrigger[]` 及 `gachaPools?:GachaPoolId[]`。

```json
{"before":{"id":"base:flow:base","kind":"flow","resource":"base:resource:credit","amount":5},"after":{"id":"base:flow:base","kind":"linearYield","resource":"base:resource:credit","amountPerLevel":2,"startLevel":1}}
```

| 入口 | 写入 |
| --- | --- |
| `collection-prototypes.ts::FUNCTIONALITY_PROTOTYPE` 的 `data-runtime-item-field` 和条件弹块 | 变体重写选择字段并保留 id、requiresOwned、condition。flow 用 resource/amount，linearYield 用 resource/amountPerLevel/startLevel，shop 用 shopId，operationEntry 用 operationEventId。无目标载荷的重启、招募等类型不沿用旧目标。以现用下拉和验证为范围，已有 mapEntry/variantTrainingEntry 文件值在修改其他行时保持，缺专用输入改用通用入口。 |
| 同文件 `REVEAL_TRIGGER_PROTOTYPE`、`GACHA_POOL_PROTOTYPE` | 改 revealTriggers 的目标和条件；池只写 gachaPools 的 ID 顺序。不反向修改池、角色或功能声明。 |


## 4. 施工方案

### Step 1 · 产出和入口功能

接现用功能类型、条件/要求持有和目标选择。保持合法的表达式、明确的零值与其他未编辑行。类型转换移除上一分支字段。回归 flow 与 linearYield 示例、目标失效、排序、撤销和失败保存。交付兼容当前类型集合的 Spot 绑定给下一 Step。

### Step 2 · 揭示、池和 Spot 资源操作

接现用揭示和池，核对实际 `revealTriggers/gachaPools`。现有「新建设施」和删除归本 Task，在明确包、文件和 Area 后创建 Spot。删除时展示作者侧引用；仍受默认设施或其他有效引用约束时按现行可支持行为处理，跨声明未明确接管时阻断。「保留/清理玩家数据」属于旧运行删除，文件版删除不即时改玩家数据，按正式应用的既有恢复规则确认。验标签失效、相同 ID 的其他来源及撤销，退出该组到 `applyRuntimeSpotMutation` 的正常作者写路径。

## 5. 依赖与施工边界

交付依赖 [[ai/plan/task-0458-author-world-resource-open|0458]]、[[ai/plan/task-0460-author-search-reference-diagnostics|0460]]、[[ai/plan/task-0462-author-structured-field-conflicts|0462]]、[[ai/plan/task-0473-author-ias-shared-controls|0473]]。文件归属上线前按 [[ai/plan/task-0479-author-legacy-write-guard|0479]] 验证旧入口隔离。本任务不改功能执行、引擎事件规则或 Enhancement。

## 6. 验收标准

变化只写 Spot 原声明。场景转换掉用不到的字段，旧引用删失时报明确位置。跨标签撤销，未启用目标的作者可见性与应用资格分别验证。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 按 Spot 功能类型接管参数、目标、揭示和卡池。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。为 0481 提供 Spot 功能旧入口退出证据。
