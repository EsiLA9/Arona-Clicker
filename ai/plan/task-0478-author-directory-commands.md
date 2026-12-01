# Task 0478 · 完成 Directory 资料与可恢复结构命令

状态：待处理

## 1. 任务目标与范围

可修改已有目录资料，并预览移动、归档、层级和批量排序。跨标签或刷新恢复待确认参数，确认后一次写入。本切片对应 M04-B 的 E5，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`directory-management-state.ts` 的 `StoryDirectoryManagementState` / `StoryDirectoryWorkingState` 跟随目录实例。`story-editor/controller.ts` 已有文件提交和归档分支。`StoryDirectoryDef` 与 `StoryEntryDirectoryPlacement` 分别持有资料/层级和 Entry 位置。

## 3. 目标设计

标题、简介、封面、主题、公开资格等现有可写资料直接入文件。结构命令只保留 `recordId`、命令、对象、目标、预览修订及需要的原位置，保存到同一作者内容环境的独立参数记录，文件与 Registry 在确认前无变化。确认复核修订并提交一批同包声明。

## 4. 施工方案

复用现有管理视图和归档逻辑做结构预览，接 0463 批量提交与撤销。增加最少的参数恢复、取消和过时重算。已落盘而未确认可提示后返回，重开重算。参数未保存时报告并提供重试。

## 5. 依赖与施工边界

交付依赖 [[ai/plan/task-0459-author-story-directory-resource-open|0459]]、[[ai/plan/task-0460-author-search-reference-diagnostics|0460]]、[[ai/plan/task-0463-author-multi-file-commit|0463]]。文件归属上线前按 [[ai/plan/task-0479-author-legacy-write-guard|0479]] 验证旧入口隔离。只接现用目录结构命令。当前层级与展示规则保持。旧版目录数据迁移归 0480 的清理。

## 6. 验收标准

资料直接修改，结构预览前后对比文件。双文件移动一次撤销。取消、跨标签刷新、修订并发、跨包拒绝。返回游戏后只采用已确认文件。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 接通 Directory 可恢复预览、同包提交及撤销。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。目录结构与参数保存完成后，0481 可退出按实例维护的旧内容写入。
