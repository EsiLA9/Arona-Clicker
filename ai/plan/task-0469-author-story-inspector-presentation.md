# Task 0469 · 迁移 Story Inspector 的表现与演出

状态：待处理

## 1. 任务目标与范围

编辑 Story 起始场景及节点的外观、呈现、节奏与定位，预览读取指定文件修订。本切片对应 M04-B 的 E1d，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`renderStoryNodeBasicProperties()` 与 `scene-view.ts` 提供现有编辑与卡片。`StoryNodeDocument.startContext`、节点 `presentation`、`appearance`、演出及节奏合同来自 `story-node.ts`。工作副本已接正文及基础字段，专用演出绑定仍待迁。

## 3. 目标设计

修改对象按合同所在层级写文件，作者临时选择与拖动预览属于视图。确认落点或输入实际字段写工作副本。试播依旧消费明确固定的修订。

## 4. 施工方案

逐项列出现有外观/演出控件与字段路径，改接发出方/资源、颜色、位置、节奏与 Story 起点。保留现有可复用验证和预览。对已转用文件的控件删除旧草稿分支。

## 5. 依赖与施工边界

交付依赖 [[ai/plan/task-0459-author-story-directory-resource-open|0459]]、[[ai/plan/task-0460-author-search-reference-diagnostics|0460]]、[[ai/plan/task-0462-author-structured-field-conflicts|0462]]。文件归属上线前按 [[ai/plan/task-0479-author-legacy-write-guard|0479]] 验证旧入口隔离。不重做画布、独立试播宿主。Story 领域其余内部重整仍属 R02-B。

## 6. 验收标准

改起点、挪动布局或清除样式覆写，核对工作文件和撤销。试播中继续编辑不会回写游戏 Registry 或改变本次试播输入。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 接管起始场景及节点外观／演出，对照固定试播输入。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。登记 Story Inspector 可接管范围和剩余 R02-B 内部职责。
