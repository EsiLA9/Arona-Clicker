# Task 0466 · 迁移 Story Operation 节点及动作列表

状态：待处理

## 1. 任务目标与范围

在 Story Canvas 插入、编辑、排序和删除 Operation 节点，Inspector 即时显示同一文件的行为与状态动作列表。本切片对应 M04-B 的 E1a，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`story-node.ts` 的 `StoryOperationNode` 和 `story-node-actions.ts` 的 `StoryAction` 已描述节点与动作。`story-editor/controller.ts` 只把部分 Canvas 新建和更新动作接入工作文件，其他控件依靠旧草稿路径。

## 3. 目标设计

### 文件形状和控件责任

`story-node.ts::StoryOperationNode` 是 `{id, type:'operation', requiresFlag?, action:StoryAction}`，没有 `stageId`。`story-node-actions.ts` 的 `StoryAction` 包括 `localFlag / clearNode / state / travel / overlay / presentation / entryRequest`。一个节点只拥有一个 `action`。`state.effects` 是有序的 `StoryStateAction[]`，元素由 `op` 决定命名参数，与引擎 `Effect {op,target,value}` 形状不同。

```json
{"before":{"id":"operation-001","type":"operation","action":{"kind":"localFlag","op":"set","name":"welcome","value":true}},"after":{"id":"operation-001","type":"operation","action":{"kind":"localFlag","op":"remove","name":"welcome"}}}
```

| 现有控件入口 | 读取和写入 |
| --- | --- |
| Canvas 插入菜单及节点动作，`story-editor/controller.ts` 的节点类型与行操作绑定 | 在 `stories[].nodes` 中按已选前驱插入或删除 Operation。重排保留节点 ID。已有 Talklet/Click Stage 保持原样。 |
| `property-fields.ts::actionEditor` 的行为类型、局部标记、目标节点、移动通知与 Entry 请求 | 写 `action`。`localFlag` 从 set 到 remove 保留 name，移除 value。变为 travel 时清掉 op/name/value，写 areaId 与可选 notice。`clearNode` 选择显示节点的 Story 与 nodeId，只改当前节点声明。 |
| `stateActionRow` 的增加、换序、删除与操作种类 | 写 `action.effects`。例如 `{"op":"addResource","resourceId":"base:resource:credit","amount":1}` 改为 setResource 后可保留同一 resourceId 和 amount。换成其他 op 时只保留新分支定义的字段。 |
| `overlayEditor`、`presentationActionEditor` 和 Entry 请求区 | 写 `action.command` 或 `action.request`。show → clearId 保留目标 id，移除内容与位置。Entry 切换主动/被动时重新核对目标 ID 与 intent，`card` 只属于主动类型，owner 可为 null。 |


## 4. 施工方案

### Step 1 · Canvas 与标记操作

接现有插入及删除绑定，增加、换序后检查文件和 Stage 字典。按节点 ID 写 `requiresFlag`、局部标记及其值。另一个标签改节点时拒绝过时位置。以本步形成的 `nodes` 写入接续其他行为；复合命令只涉及一个 Story 声明。

### Step 2 · 状态动作和入口／移动目标

接状态动作行增删换序，复用 0473 的 `ConditionGroup` 和表达式编辑积木时仍输出 `StoryStateAction`。Entry、Area、目标节点经 0460 读取。用本地 Story 回归验证非法表达式、目标删除、撤销和保存失败回执；当前文件保留已输入内容。下一步可从同一 action 地址修改演出分支。

### Step 3 · 覆盖层与表现动作

接 show/clear 及主题、实体表现、开幕标题的现用块，验证切换时只持久化所选分支、重复标签刷新、失败保存可重试以及固定试播。接完退出这些绑定的 StoryDraft 编辑、直接存包和热改回路。Click 演出外观由 0469 接续。

## 5. 依赖与施工边界

交付依赖 [[ai/plan/task-0459-author-story-directory-resource-open|0459]]、[[ai/plan/task-0462-author-structured-field-conflicts|0462]]、[[ai/plan/task-0460-author-search-reference-diagnostics|0460]]。文件归属上线前按 [[ai/plan/task-0479-author-legacy-write-guard|0479]] 验证旧入口隔离。Travel 专用节点、Click 选项和外观归相邻 Task。

## 6. 验收标准

从 Canvas 新增 Operation，处理多个动作变体、重排、删除及撤销。Operation 的插入、编辑和删除不生成或清理 Stage。坏输入可恢复，Registry 只在应用成功后变化。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 在文件版 Canvas 和 Inspector 接管 Operation 节点与动作。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。为 0467 和 0469 提供可复用的节点定位与现有 Inspector 接线。
