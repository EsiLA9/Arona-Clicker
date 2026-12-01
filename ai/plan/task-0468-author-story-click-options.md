# Task 0468 · 迁移 Story Click 的选项及入口交互

状态：待处理

## 1. 任务目标与范围

在现有 Click Inspector 编辑普通按钮、选择列表及入口类交互，通过 JSON 可看到同一份内容。本切片对应 M04-B 的 E1c，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`StoryClickInteraction`、`StoryChoiceOption` 在 `story-node.ts`。当前文件路径有普通 Click 建立及基础文案样板。复合属性仍需从 `property-fields.ts` 和 Story 控制器的现用绑定接管。

## 3. 目标设计

在节点的 `interaction` 上按当前类型编辑，保持 choice 选项次序、条件、局部标记和关联字段。保存未完成字段的真实输入。变体切换遵守现有不相容字段规则，普通按钮共用 0465 文案诊断。

## 4. 施工方案

从真实 Click Inspector 接普通按钮配置、选项增删换序、入口卡及现行 `areaContinue` 控件。选用 0460 引用，登记并退出这些控件的旧写口。

## 5. 依赖与施工边界

交付依赖 [[ai/plan/task-0459-author-story-directory-resource-open|0459]]、[[ai/plan/task-0460-author-search-reference-diagnostics|0460]]、[[ai/plan/task-0462-author-structured-field-conflicts|0462]]、[[ai/plan/task-0465-author-click-validation|0465]]。文件归属上线前按 [[ai/plan/task-0479-author-legacy-write-guard|0479]] 验证旧入口隔离。完整演出控制归 0469。未向用户开放的游戏专用变体不新建编辑 UI。

## 6. 验收标准

跨 JSON 与专用标签编辑、换序、移除两种交互。未完成条件等原文可恢复。无效普通按钮阻止采用，合法默认文案仍可运行。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 接管 Click 的选项／入口类编辑和引用。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。Story Click 功能族按控件结项，保留当前格式样本供 0482。
