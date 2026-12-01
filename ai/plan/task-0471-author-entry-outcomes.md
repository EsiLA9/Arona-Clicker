# Task 0471 · 迁移 Entry 奖励、限制与后续动作

状态：待处理

## 1. 任务目标与范围

从已有 Entry 表单编辑奖励、限制和后续动作，重进后看到实际文件中的有序规则。本切片对应 M04-B 的 E2b，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`StoryEntryBase` 有 `completionReward`、`conditionalRewards`、`branchGuards`、`revealTriggers`、`reactions`、`followUps`、`kizuna`。被动行为另有 `block` 和交互开关。现用 `authoring-view.ts` 与控制器绑定需逐项核对哪些已可编辑。

## 3. 目标设计

### 现有 Entry 控件与实际结构

`StoryEntryBase` 中的完成奖励是 `completionReward?:{first?:Effect[], repeat?:Effect[]}`，条件奖励为 `{condition:ConditionGroup,effects:Effect[]}[]`，`completionStrategy?:'simple'|'conditional'`。分支门控为 `BranchGuard{storyId,prerequisites:[{storyId,talkletIndex}],denialMessage}`。后续是现行有界 `StoryFollowUp`，`waitFor:{kind:'next-enter-area',areaId}` 到 `outcome:{kind:'start-story-entry',storyEntryId}`。`StoryEntryReaction` 的 `on` 为事件声明，带 id、可选 condition/once/lifetime、effects。相关数据都由 Entry 声明持有。

```json
{"completionStrategy":"conditional","completionReward":{"first":[{"op":"addResource","target":"base:resource:credit","value":1}]},"conditionalRewards":[{"condition":{"type":"AND","conditions":[]},"effects":[{"op":"addResource","target":"base:resource:credit","value":2}]}]}
```

| 控件所在 `authoring-view.ts::renderStoryEntryFields` | 动作与实际字段 |
| --- | --- |
| 「配置首次与重复奖励」与效果列表 | `data-authoring-init-rewards` 初始化 completionReward，对 first 增删效果不动 repeat。 |
| 「添加条件奖励」、上移、下移、删除 | `data-authoring-add-condition-reward` 和 `data-value-action` 操作 conditionalRewards。有多个命中规则时按现行行为发放。切到 simple 时隐藏条件列表，保留原内容供切回，现行规则只执行 simple 可用部分。 |
| 「添加详细门控字段」、触发与限制 | `data-authoring-field` 增加 branchGuards/revealTriggers/reactions/followUps 等当前暴露字段。保留未改的顺序和 ID，复用 0473 的条件/效果块。kizuna 只有真实可编辑入口经核实后才迁，不新增表单。 |


## 4. 施工方案

### Step 1 · 奖励页

把 `$authoring` 的奖励动作换成指定 Entry 文件写入。验 first 与 repeat 互不改写、重排实验、非法效果值原文、跨标签撤销、保存失败保留。交付奖励数组绑定供下一 Step 使用。

### Step 2 · 门控与后续

接现行门控列表、反应和后续块。将 Area、Story 与 Entry 选择交给作者索引，用删除目的地、改后续目标和撤销做回归。无目标的关联保留可定位错误。完成后 StoryDraft 的对应 `structuredInputs` 与直接存包路径退出。未实际暴露的字段在记录列出，池管理由 0472。

## 5. 依赖与施工边界

奖励 Step 使用 [[ai/plan/task-0473-author-ias-shared-controls|0473]] 的效果块。Entry 文件绑定可在 [[ai/plan/task-0470-author-entry-activation|0470]] Step 1 完成后复用，跨表与改 ID 可以各自验证。文件归属上线前按 [[ai/plan/task-0479-author-legacy-write-guard|0479]] 验证旧入口隔离。抽取池成员关系归 0472，激活归 0470。

## 6. 验收标准

新增、换序、清除奖励并验证首次与重复互不影响。保留无效条件输入。检查 Area/Entry 引用缺失定位，以及返回游戏前不生效。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 接管奖励与限制，记录已迁效果、后续和引用。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。供最终验收按实际控件和支持变体验证。
