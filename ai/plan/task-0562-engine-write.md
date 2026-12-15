# Task 0562 · 按包提交变更集与可等待的保存结果

状态：待处理

## 1. 任务目标与范围

消除按修订数字猜测一次编辑是否落盘的做法。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/task-0533|审查 0533]]。

## 2. 当前实现

PackWorkingCopies.write 以 expectedRevision 防冲突，flush 按记录排队，现有 persisted 数值不足以解释合并和替换。

- `src/data-services/datapack/working-copy.ts`，直接引用见 `src/data-services/datapack/working-definitions.ts`
- `src/data-services/datapack/author-file-merge.ts`，直接引用见 `src/data-services/datapack/working-copy.ts`
- `src/data-services/datapack/working-definitions.ts`，直接引用见 `src/ui/runtime-editor/world-browser.ts`

## 3. 目标设计

一个用户动作形成包含文件前置条件、操作、逆操作和动作身份的变更集。受理先核对源、目标和旧值，全部通过才更新工作模型；一次移动同时包含删、增与关联更新。

按包串行持久化，防抖仅改变启动时刻。合并写入保存包含的动作集合；等待某动作明确返回已存、冲突、失败或已被替代。旧承诺不能清除后续输入。并发无关字段仅在能证明旧值未变时重放。

## 4. 施工方案

让字段修改、文件操作、手动保存与撤销使用同一队列。取消各工具自有保存计时、吞异常及仅按 savedRevision 大小判断完成的分支。编辑期不依赖链接成功。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0552-engine-identity|0552]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0576-engine-accept|0576]]、[[ai/plan/task-0581-ui-document|0581]]、[[ai/plan/task-0587-ui-fields|0587]]、[[ai/plan/task-0588-ui-receipt|0588]]。

## 6. 验收标准

r2 失败后 r3 能写；r3 覆盖或包含 r2 时两个等待结果有别。源文件删除成功而目标写入失败的注入必须整批不见；跨包提交互不阻塞。

定向回归从 `npm test -- tests/engineering-modularization/author-roundtrip.test.ts tests/engineering-modularization/r1-regressions.test.ts` 开始。

## 7. 工作项

- [ ] 接管多文件变更与逆操作生成。
- [ ] 分辨覆盖、合并、冲突和失败后的重试。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
