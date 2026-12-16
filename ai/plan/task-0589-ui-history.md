# Task 0589 · 同包历史、跨文件移动与冲突

状态：待验收

## 1. 任务目标与范围

一次用户操作只产生一次撤销，不按标签复制历史。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0542|审查 0542]]。

## 2. 当前实现

工作副本已具批写和历史，标签切换与文件位置变化会使旧逆操作失去目标。

- `src/ui/workspace/author-save-conflicts.ts`，直接引用见 `src/ui/workspace/pack-working-files.ts`
- `src/ui/workspace/pack-working-files.ts`，直接引用见 `src/ui/controller/controller-actions-datapack.ts`
- `src/ui/story-editor/workspace-session.ts`，直接引用见 `src/ui/controller/controller.ts`

## 3. 目标设计

PackWorkingCopies 仍是同包历史的唯一所有者，沿用批写的正逆操作和前提，不保存 DOM 或标签副本。视图选区及本地输入与历史分离。移动会令在原地址上未确认的输入保留原文本、要求重新定位；显式还原不能自动让旧输入变成另一个声明。没有完整来源证据时拒绝覆盖。

0561 在现有 Story 变更审核里允许同一改名计划指定包内目标 JSON。签发前核对原声明、唯一有效键、所有相关强引用和作用域；执行前检查工作向量、文件令牌及原值；在内存写入保护下同时改写引用、从原文件搬到目标、更新定义清单，由 0562 受理一笔。普通未改名的移动保留连续性；改名是明确的新业务地址。无法同事务验证的组织锚点或跨包修改仍被拒绝。

## 4. 施工方案

两个已有工作文件入口以同一 AuthorViewSave 和历史适配绑定撤销/重做。受理只更新工作视图；只有逆操作的确切结果才显示保存成功、推进历史。遇上一正向操作正在写，按既有队列受理逆提案，逆操作不能超车；未决时不能再重做，发生故障可显式重试原提案。新操作截断旧重做分支，其他包的头、历史及未提交输入不变。Story 标签自身的浏览前进/后退不是撤销。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0561-engine-semantics|0561]]、[[ai/plan/task-0588-ui-receipt|0588]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0591-ui-diagnostics|0591]]、[[ai/plan/task-0600-ui-accept|0600]]。

## 6. 验收标准

同名双来源只移动选中项，切标签一次撤销复原两文件，重做后重开正确。冲突不移动历史游标，不留半次写入。

定向回归从 `npm test -- tests/engineering-modularization/author-editor-history.test.ts tests/engineering-modularization/working-content-query.test.ts tests/ui/workspace/entity-document-views.test.ts` 开始。

## 7. 工作项

- [x] 统一历史作用域及逆变更。
- [x] 验证移动、冲突与重做。
- [x] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

联合场景：两个实体标签打开同一 Item，A 的名称未提交，B 的单批显式同 ID 替换保留原 name、换其他字段；同包随后以一份签发计划同时搬迁+改名 Story 并改写另一文件中的 Entry 强引用。先卡正向保存，受理部分不改变存储，排入逆操作且拒绝此时重做；放开后依次检查头 n+1（移动/改址/引用齐全）、n+2（整体恢复）、n+3（重做），重开读取已持久化的路径和引用；A 的旧文字仍在但拒写替换 Item。独立负对照让 A 正挂着被确证搬迁的声明，路径改变及撤销都不误写，显示原文字。另验配额拒绝不落空头或半笔状态、原提案可重试、不同包隔离、新操作断开重做。与真实 Chromium 页面回归在冻结候选汇合，不进入 0590。
