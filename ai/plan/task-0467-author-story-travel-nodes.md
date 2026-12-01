# Task 0467 · 迁移 Story Transfer 与移动节点

状态：待处理

## 1. 任务目标与范围

从 Canvas 新建 goto／insert Transfer、移动区域和移动角色节点，目标可以是未应用的新定义。本切片对应 M04-B 的 E1b，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`story-node.ts` 定义 `StoryTransferNode`、`StoryMoveToAreaNode`、`StoryMoveToCharaspaceNode`，`StoryTransfer` 在 `story-node-actions.ts`。`scene-view.ts` 的卡片沿运行查询显示场景信息，未覆盖作者文件的选择与写入。

## 3. 目标设计

节点及其 Stage 继续是 `StoryDef` 的同包数据。显示标题由选中声明投影，文件只存合同规定的引用与模式。源集合有歧义时提示选择，未启用目标能选但候选缺少依赖时另给诊断。

## 4. 施工方案

按现用节点变体接创建、Inspector 变更和删除。把卡片的作者目标摘要接到 0460。复用公共事务和 Stage 引用检查。

## 5. 依赖与施工边界

交付依赖 [[ai/plan/task-0459-author-story-directory-resource-open|0459]]、[[ai/plan/task-0460-author-search-reference-diagnostics|0460]]、[[ai/plan/task-0462-author-structured-field-conflicts|0462]]、[[ai/plan/task-0463-author-multi-file-commit|0463]]。文件归属上线前按 [[ai/plan/task-0479-author-legacy-write-guard|0479]] 验证旧入口隔离。Operation 中的 travel 动作归 0466。不改玩家移动行为和独立试播构建。

## 6. 验收标准

未应用 Area 或 Story 可选、可定位。删除引用目标后有断链诊断。变体切换和撤销保留其他节点与数组次序。确实受影响的 Stage 一次提交。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 接管 Transfer 和两类移动节点及目标引用。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。Story Preview 可继续消费具体修订的作者定义。
