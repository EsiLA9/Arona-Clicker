# Task 0470 · 迁移 Entry 接取、重读与触发条件

状态：待处理

## 1. 任务目标与范围

从现有 Entry 表单编辑接取、重读、触发和适用世界线，保存回准确的主动或被动声明。本切片对应 M04-B 的 E2a，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`story-editor/entry-activation.ts` 的 `changeEntryActivation()` 目前操作 `StoryDraft`。已有文件表单覆盖展示字段。`story-entry.ts` 定义实际激活联合类型和使用范围。

## 3. 目标设计

### 入口类型、身份和表归属

`story-entry.ts` 的 `StoryEntryBase` 持有 `id/storyId/availableInits/triggerCondition/replayable?` 等。`ActiveStoryEntry.activation` 为 `{kind:'active',fallback?}`，fallback 为 current-area 或 fixed-area 加 areaId。`PassiveStoryEntry` 分 random 与 affection。random 有 `weight/repeatable/cooldownFrames?`，affection 要求 owner，`when` 在 `{kind:'level',level}` 与 `{kind:'after-story',storyId}` 中选一。`block/interruptible/leaveArea/blocksInteraction` 只属于被动分支。

```json
{"id":"base:activestory:shiroko_drink","storyId":"base:story:shiroko_drink","availableInits":["base:init:schale_office"],"triggerCondition":{"type":"AND","conditions":[]},"activation":{"kind":"active"}}
```

切换已有 fallback 控件时，原值 `{"kind":"active","fallback":{"kind":"fixed-area","areaId":"base:area:schale_main"}}` 改为 `{"kind":"active","fallback":{"kind":"current-area"}}`。入口 ID、剧情引用和完成奖励保持原值。

测试使用仓库内可解析的实际 Story 目标。`renderEntryConfiguration` 与 `data-entry-replay-policy` 分别写 activation 和 replayable。默认重读移除该属性，允许/禁止分别存 true/false。`renderEntryConditionField` 用 0473 共用块写 `triggerCondition`，`renderStoryEntryFields` 还提供 `storyId`、`availableInits`、入口 ID、标签、Extra 和「删除入口」等实际字段与操作。


## 4. 施工方案

### Step 1 · 接取、重读和相同表内变体

接 `entry-activation.ts::changeEntryActivation` 和 `authoring-view.ts` 的现行入口，复用其 `validateStoryEntryActivation`，写文件声明后退出旧草稿提交。切换 affection.when 由等级改前置剧情时只存 storyId 分支，保留 owner 和冷却。切换 fallback 至当前 Area 时清掉 areaId。回归不完整权重、缺引用、默认重读、撤销及保存失败。成果供奖励页读取。

### Step 2 · 跨表转换与 Entry 资源操作

现用激活选择会从 `activeStories` 移至 `passiveStories` 或反向移动。确认时用一个修订移除旧行并添加新行。保留 ID 的既有规则由 `validateStoryEntryActivation` 判定，先证明现有有效组合。被动转主动清除四个专用字段。改为非随机前若仍在池中要求先解除关联。缺明确目标文件、过时或归属跨包时保留两表原值。现有新增按钮、入口 ID 和删除归本 Task，改 ID 时检查池、Story Entry 引用和目标表。只有显式确认的同包现行改名规则可联动，其他引用冲突显示并阻断。验证通用入口与当前 Entry 标签同步，删除后标签进入失效状态。池成员 UI 交 0472。

## 5. 依赖与施工边界

交付依赖 [[ai/plan/task-0459-author-story-directory-resource-open|0459]]、[[ai/plan/task-0460-author-search-reference-diagnostics|0460]]、[[ai/plan/task-0462-author-structured-field-conflicts|0462]]、[[ai/plan/task-0463-author-multi-file-commit|0463]]。触发条件复用 [[ai/plan/task-0473-author-ias-shared-controls|0473]] Step 1，跨文件批提交只用于已有跨表、改 ID 等确实跨声明的操作。文件归属上线前按 [[ai/plan/task-0479-author-legacy-write-guard|0479]] 验证旧入口隔离。奖励、限制与池成员 UI 分别由 0471、0472 处理。

## 6. 验收标准

主动 fallback、随机权重/冷却与好感等级/前置故事各验证文件形状。切换时不残留无效字段。失败及撤销不造成双声明。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 接管激活与触发，核对主动／被动声明切换。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。给其余 Entry Task 真实来源及有限变体转换合同。
