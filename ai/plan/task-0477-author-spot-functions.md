# Task 0477 · 迁移 Spot 的功能、揭示和卡池

状态：待处理

## 1. 任务目标与范围

在文件版 Spot 表单切换功能类型、挑选地图或商店等目标并维护揭示和抽取池。本切片对应 M04-B 的 E4d，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`SpotFunctionalityDef` 在 `world.ts` 定义 `kind`、`requiresOwned`、条件与各类型引用。`SpotDef` 有 `revealTriggers`、`gachaPools` 等。现有 `runtime-editor/collection-prototypes.ts` 和 `actions.ts` 涉及 Runtime 草稿集合。

## 3. 目标设计

按 `kind` 计算合法字段及现有选项，实际持久化是 `functionalities`、`revealTriggers` 和 `gachaPools`。功能以稳定 ID 重定位，索引只用于当前修订。相关主题／表现／Extra 若为现有同一 Spot 表单的一部分，登记明确接管或交回 R02-C。

## 4. 施工方案

从现用功能集合改接，逐项核对 `flow`、`linearYield`、各重启操作、`gacha`、`shop`、`operationEntry`、`mapEntry`、`variantTrainingEntry` 的允许字段。接回索引与原规则。只迁现有揭示和池入口。

## 5. 依赖与施工边界

交付依赖 [[ai/plan/task-0458-author-world-resource-open|0458]]、[[ai/plan/task-0460-author-search-reference-diagnostics|0460]]、[[ai/plan/task-0462-author-structured-field-conflicts|0462]]、[[ai/plan/task-0473-author-ias-shared-controls|0473]]。文件归属上线前按 [[ai/plan/task-0479-author-legacy-write-guard|0479]] 验证旧入口隔离。本任务不改功能执行、引擎事件规则或 Enhancement。

## 6. 验收标准

变化只写 Spot 原声明。场景转换掉用不到的字段，旧引用删失时报明确位置。跨标签撤销，未启用目标的作者可见性与应用资格分别验证。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 按 Spot 功能类型接管参数、目标、揭示和卡池。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。为 0481 提供 Spot 功能旧入口退出证据。
