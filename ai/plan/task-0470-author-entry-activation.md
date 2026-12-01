# Task 0470 · 迁移 Entry 接取、重读与触发条件

状态：待处理

## 1. 任务目标与范围

从现有 Entry 表单编辑接取、重读、触发和适用世界线，保存回准确的主动或被动声明。本切片对应 M04-B 的 E2a，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`story-editor/entry-activation.ts` 的 `changeEntryActivation()` 目前操作 `StoryDraft`。已有文件表单覆盖展示字段。`story-entry.ts` 定义实际激活联合类型和使用范围。

## 3. 目标设计

`activation` 的 `active/random/affection` 变体以及 `triggerCondition`、`availableInits`、`replayable`、`travelToStartContext` 等写实际 Entry。若现有 UI 允许跨表转换，一次移除原表声明并写入目标表，保有业务 ID 与引用。受池成员约束时交代具体冲突。

## 4. 施工方案

接管已有触发和激活控件，先验同表变体，再核对跨表切换的真实合法性与可定位错误。使用作者引用与统一集合写入。

## 5. 依赖与施工边界

交付依赖 [[ai/plan/task-0459-author-story-directory-resource-open|0459]]、[[ai/plan/task-0460-author-search-reference-diagnostics|0460]]、[[ai/plan/task-0462-author-structured-field-conflicts|0462]]、[[ai/plan/task-0463-author-multi-file-commit|0463]]。文件归属上线前按 [[ai/plan/task-0479-author-legacy-write-guard|0479]] 验证旧入口隔离。奖励、限制与池成员 UI 分别由 0471、0472 处理。

## 6. 验收标准

主动 fallback、随机权重/冷却与好感等级/前置故事各验证文件形状。切换时不残留无效字段。失败及撤销不造成双声明。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 接管激活与触发，核对主动／被动声明切换。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。给其余 Entry Task 真实来源及有限变体转换合同。
