# Task 0473 · 复用作者引用、条件、效果与资源量控件

状态：进行中

## 1. 任务目标与范围

在两个不同 IAS 实体上用同一方式编辑引用、条件或效果并保存，同时保留领域各自的字段定义。本切片对应 M04-B 的 E3，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`content-policy.ts` 与相关领域策略、`world-browser.ts` 已提供标量、默认列表和标签路径。`collection-prototypes.ts`、`collections.ts` 提供既有集合控件，部分读取旧 Runtime 编辑状态。

## 3. 目标设计

### 可复用的实际类型与边界

| 现有合同 | 合适的复用单位 | 真实首批消费者 |
| --- | --- | --- |
| `expression.ts::ConditionGroup={type:'AND'|'OR', conditions:(Condition|ConditionGroup)[]}`，叶子有 target/key/comparator/value | 组与条件值的编辑、校验和引用。领域仍选择允许目标和含义。 | `authoring-view.ts::renderEntryConditionField` 的 triggerCondition，与 `AREA_ENTER_CONDITION_EXTENSION` 的 enterCondition。Choice showWhen 与 Spot 升级 condition 在自身 Task 接入口。 |
| `expression.ts::Effect` 有 op/target/value，以及只在特定操作下可用的 owner/notice | 以实际 Effect 编辑器复用数组和效果叶子。Story Operation 的 `StoryStateAction` 用不同命名参数，只共用能证明相同的表达式／引用。 | `renderStoryEntryFields` 的 completionReward，与 `collection-prototypes.ts::LEVEL_UPGRADE_PROTOTYPE` 的 effects。 |
| `resource.ts::ResourceAmount={resourceId,amount:number}` | 资源查找与数字输入。Spot 的 `CostItem.amount:ValueExpression` 和 item 分支保留自身控件、校验、业务语义。 | Init 的 `resource-amount-list` 与 Spot 费用共用资源选择，分别提交不同形状。 |
| 0460 的作者引用结果 | 共享候选读取、坏引用显示和选择动作。各领域仍定义引用表、ID 与资格。 | `story-editor/property-options.ts`、IAS 拓扑/默认对象选择。 |

```json
{"type":"AND","conditions":[{"target":"area","key":"base:area:schale_main","comparator":"==","value":1}]}
```


## 4. 施工方案

### Step 1 · 条件和引用

先接 Entry triggerCondition 与 Area enterCondition 到同一控件或最小共用部件。对照 Entry 结构化字段模板、Runtime 集合子弹窗的 `renderConditionEditorList()`／`readConditionEditor()` 以及 Area 扩展现在的 JSON 值控件。把 AND 改 OR 保留叶子，选 Area 只写条件 key。验证未启用目标、断链、重排、保存失败与撤销。公共控件只收发条件值和候选，各消费方提交本字段。交付可用条件块后，0468、0470、0475 可以继续自己的专用行为。

### Step 2 · 效果及资源量

使用 Entry 奖励与 Spot 升级验证相同 Effect 数组的增删换序。可复用的资源选择在 Init 数量和 Spot 费用各核对一次。Init 金额错误留字段原文，Spot 表达式错误按其合同定位。更换 Effect op 时清除旧 op 专属字段，保留对应的新分支合法参数。这一步完成即可交 0471、0474、0476，不等待所有 IAS 控件迁完。领域控件的文件来源、保存队列、撤销与应用分别走 0461、0462、0464。

## 5. 依赖与施工边界

交付依赖 0458（已完成）、0460（已完成）、0462（已完成）。文件归属上线前按 [[ai/plan/task-0479-author-legacy-write-guard|0479]] 验证旧入口隔离。专用进入/升级行为仍由下面的领域任务验收。不建设覆盖所有未来实体的表单语言。

## 6. 验收标准

两个实体使用同一控件边界。编辑、清除、恢复错误输入与撤销能验证。不同领域的允许选项各自正确。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 在两个 IAS 实体上接通共享条件、效果及引用。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

2026-12-02 · Step 1 已交付。Entry 详细门控的 `triggerCondition` 和 Area 的 `enterCondition` 使用同一条件树、AND/OR 切换与作者引用选择。两处按实际文件声明提交，核对原字段的变化及未完成输入。Area 可移除可选条件，并按世界内容合同校验；Entry 使用自己的目标范围。工作台回归通过，覆盖未启用 Area 引用、保持叶子、保存失败重试、撤销以及运行 Registry 隔离。Step 2 接续效果和资源数量控件。
