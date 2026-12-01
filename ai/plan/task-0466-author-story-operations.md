# Task 0466 · 迁移 Story Operation 节点及动作列表

状态：待处理

## 1. 任务目标与范围

在 Story Canvas 插入、编辑、排序和删除 Operation 节点，Inspector 即时显示同一文件的动作列表。本切片对应 M04-B 的 E1a，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`story-node.ts` 的 `StoryOperationNode` 和 `story-node-actions.ts` 的 `StoryAction` 已描述节点与动作。`story-editor/controller.ts` 只把部分 Canvas 新建和更新动作接入工作文件，其他控件依靠旧草稿路径。

## 3. 目标设计

`nodes` 与关联 `stages` 属同一个 `StoryDef`。动作数组保有顺序，状态、旅行、入口、浮层、表现和局部标记等变体遵守现有联合类型。节点地址以稳定 ID 重定位，动作变体切换写入当前字段并移除旧分支残留。

## 4. 施工方案

沿已有 Talklet/Click 文件绑定扩展 Operation。复用现有动作控件和投影，领域负责生成节点和 Stage 的一批改动。迁完移除这些动作针对文件包的旧草稿提交分支。

## 5. 依赖与施工边界

交付依赖 [[ai/plan/task-0459-author-story-directory-resource-open|0459]]、[[ai/plan/task-0462-author-structured-field-conflicts|0462]]、[[ai/plan/task-0463-author-multi-file-commit|0463]]。文件归属上线前按 [[ai/plan/task-0479-author-legacy-write-guard|0479]] 验证旧入口隔离。Travel 专用节点、Click 选项和外观归相邻 Task。

## 6. 验收标准

从 Canvas 新增 Operation，处理多个动作变体、重排、删除及撤销。节点和 Stage 同一修订。坏输入可恢复，Registry 只在应用成功后变化。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 在文件版 Canvas 和 Inspector 接管 Operation 节点与动作。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。为 0467 和 0469 提供可复用的节点定位与现有 Inspector 接线。
