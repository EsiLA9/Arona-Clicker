# Task 0588 · 保存等待、关页与迟到结果

状态：待处理

## 1. 任务目标与范围

不再把同步受理误报为保存完成。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0542|审查 0542]]。

## 2. 当前实现

Story 手动保存可能在 flush 前返回 true，实体路径会等待队列，局部 inputs 清空并不等于文件已存。

- `src/ui/story-editor/controller.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/workspace/entity-workbench.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/workspace/pack-work-state.ts`，直接引用见 `src/ui/controller/controller-actions-datapack.ts`

## 3. 目标设计

输入结束、变更受理、持久化完成和运行采用分别建模。按钮按动作身份等待，界面以文档及当前输入判定脏状态。自动保存与手动提交共享队列。

关闭最后视图按用户意图保存、放弃或取消。放弃只影响确认范围，不能丢掉同包其他文档。写入失败保持原视图可重试，旧回执仅更新归属记录。

## 4. 施工方案

同步修改 Story、实体、关页和切换调用方，删除同步布尔成功、分散计时器与只看修订号的清脏分支。无修改关闭不排写入。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0562-engine-write|0562]]、[[ai/plan/task-0581-ui-document|0581]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0589-ui-history|0589]]、[[ai/plan/task-0590-ui-adoption|0590]]。

## 6. 验收标准

等待 r2 时输入 r3，r2 成功或失败都不清 r3。双击保存只写一次。后台标签迟到不抢提示，冲突时取消关闭仍能编辑。

定向回归从 `npm test -- tests/ui/story/story-editor-document-actions.test.ts tests/engineering-modularization/r1-regressions.test.ts` 开始。

## 7. 工作项

- [ ] 让保存消费者按动作等待。
- [ ] 覆盖关页与新输入交错。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
