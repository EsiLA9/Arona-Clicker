# Task 0471 · 迁移 Entry 奖励、限制与后续动作

状态：待处理

## 1. 任务目标与范围

从已有 Entry 表单编辑奖励、限制和后续动作，重进后看到实际文件中的有序规则。本切片对应 M04-B 的 E2b，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`StoryEntryBase` 有 `completionReward`、`conditionalRewards`、`branchGuards`、`revealTriggers`、`reactions`、`followUps`、`kizuna`。被动行为另有 `block` 和交互开关。现用 `authoring-view.ts` 与控制器绑定需逐项核对哪些已可编辑。

## 3. 目标设计

使用 `ConditionGroup`、`Effect[]` 及 Entry 领域的动作形状，复用既有策略验证。顶层集合或对象归声明，索引与引用候选为派生数据。新结果不自动修订任何其他 Entry。

## 4. 施工方案

迁现有奖励、限制、提示、揭示、反应和后续可写控件，按主动/被动资格接入，不给只有类型没有现用入口的字段扩 UI。精确记录文件落点与旧分支退出点。

## 5. 依赖与施工边界

交付依赖 [[ai/plan/task-0470-author-entry-activation|0470]]。文件归属上线前按 [[ai/plan/task-0479-author-legacy-write-guard|0479]] 验证旧入口隔离。抽取池成员关系归 0472，激活归 0470。

## 6. 验收标准

新增、换序、清除奖励并验证首次与重复互不影响。保留无效条件输入。检查 Area/Entry 引用缺失定位，以及返回游戏前不生效。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 接管奖励与限制，记录已迁效果、后续和引用。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。供最终验收按实际控件和支持变体验证。
