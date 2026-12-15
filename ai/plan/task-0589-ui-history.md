# Task 0589 · 同包历史、跨文件移动与冲突

状态：待处理

## 1. 任务目标与范围

一次用户操作只产生一次撤销，不按标签复制历史。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0542|审查 0542]]。

## 2. 当前实现

工作副本已具批写和历史，标签切换与文件位置变化会使旧逆操作失去目标。

- `src/ui/workspace/author-save-conflicts.ts`，直接引用见 `src/ui/workspace/pack-working-files.ts`
- `src/ui/workspace/pack-working-files.ts`，直接引用见 `src/ui/controller/controller-actions-datapack.ts`
- `src/ui/story-editor/workspace-session.ts`，直接引用见 `src/ui/controller/controller.ts`

## 3. 目标设计

工作副本持有按动作组织的正逆变更。历史记录包括作用范围、前后条件、原声明和视图锚点，不保存 DOM。局部未结束输入先明确提交或取消，再进入文档历史。

移动同时变更源、目标和必要的组织信息。撤销重做都重新核对当前值，冲突展示基线、当前和意图，不能强行覆盖第三方新值。新编辑截断重做分支。

## 4. 施工方案

将工具栏和菜单接到同一历史，退出各标签持久化副本。跨包操作明确拒绝或分成独立可见动作，不宣称跨包原子性。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0561-engine-semantics|0561]]、[[ai/plan/task-0588-ui-receipt|0588]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0591-ui-diagnostics|0591]]、[[ai/plan/task-0600-ui-accept|0600]]。

## 6. 验收标准

同名双来源只移动选中项，切标签一次撤销复原两文件，重做后重开正确。冲突不移动历史游标，不留半次写入。

定向回归从 `npm test -- tests/engineering-modularization/r1-regressions.test.ts tests/ui/story/story-editor-document-actions.test.ts` 开始。

## 7. 工作项

- [ ] 统一历史作用域及逆变更。
- [ ] 验证移动、冲突与重做。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
