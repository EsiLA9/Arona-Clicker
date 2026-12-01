# Task 0474 · 迁移 Init 的费用、入场效果与揭示

状态：待处理

## 1. 任务目标与范围

编辑未启用世界线的购买费用、入场效果、起始剧情与揭示设置，应用前只改工作文件。本切片对应 M04-B 的 E4a，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`world.ts` 的 `InitDef` 包含 `purchaseCost: ResourceAmount[]`、`enterEffects: EntryEffectDef[]`、`startStoryId`、`triggers`、`revealTriggers` 等。`world-browser.ts` 当前已有默认区域和部分标量，旧复杂入口经 Runtime 编辑控制。

## 3. 目标设计

复用定义实际结构，费用及有序动作归 Init 的文件声明。起始剧情引用使用作者候选，涉及游戏现行规则的校验沿用领域策略。

## 4. 施工方案

用现有 Init 表单分组接费用、入场效果、触发与揭示，补齐相关引用和来源诊断。保留默认区域已有样板。按 0479 路由处理已接管包。

## 5. 依赖与施工边界

交付依赖 [[ai/plan/task-0458-author-world-resource-open|0458]]、[[ai/plan/task-0460-author-search-reference-diagnostics|0460]]、[[ai/plan/task-0473-author-ias-shared-controls|0473]]。文件归属上线前按 [[ai/plan/task-0479-author-legacy-write-guard|0479]] 验证旧入口隔离。Area 拓扑、Spot 功能、通用主题编辑器和 Enhancement 实体各自有归属。

## 6. 验收标准

对同一 Init 两项费用维护顺序和撤销。配置起始 Story、删或更换揭示项。输入错误可恢复，应用后按原规则收费、启动和揭示。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 接管 Init 的购买费用、入场和揭示。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。登记 Init 已迁字段、控件和原写路径。
