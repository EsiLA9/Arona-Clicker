# Task 0473 · 复用 IAS 的引用、条件与效果控件

状态：待处理

## 1. 任务目标与范围

在两个不同 IAS 实体上用同一方式编辑引用、条件或效果并保存，同时保留领域各自的字段定义。本切片对应 M04-B 的 E3，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`content-policy.ts` 与相关领域策略、`world-browser.ts` 已提供标量、默认列表和标签路径。`collection-prototypes.ts`、`collections.ts` 提供既有集合控件，部分读取旧 Runtime 编辑状态。

## 3. 目标设计

领域按照 `InitDef/AreaDef/SpotDef` 提供字段和可用选项，共享控件适配现有 `ConditionGroup`、`Effect[]` 和作者引用。条件错误原文遵循 0462 的修订机制。

## 4. 施工方案

以 Area `enterCondition` 和一个 Spot 升级条件作为共享绑定的实际入口，同时用一个已迁标量确认旧保存路径不会回来。把通用显示/变更绑定留在共用控件，业务限制留原策略。

## 5. 依赖与施工边界

交付依赖 [[ai/plan/task-0458-author-world-resource-open|0458]]、[[ai/plan/task-0460-author-search-reference-diagnostics|0460]]、[[ai/plan/task-0462-author-structured-field-conflicts|0462]]。文件归属上线前按 [[ai/plan/task-0479-author-legacy-write-guard|0479]] 验证旧入口隔离。专用进入/升级行为仍由下面的领域任务验收。不建设覆盖所有未来实体的表单语言。

## 6. 验收标准

两个实体使用同一控件边界。编辑、清除、恢复错误输入与撤销能验证。不同领域的允许选项各自正确。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 在两个 IAS 实体上接通共享条件、效果及引用。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。0474–0477 直接复用条件、效果、引用和文件写入基础。
