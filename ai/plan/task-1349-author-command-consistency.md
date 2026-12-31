# Task 1349 · 调查编辑命令与实际受理路径

状态：待人工验收

## 1. 任务目标与范围

建立跨页面可比较的操作基线，定位重复判断和行为差异。

## 2. 当前实现

沿 StoryEditorController、World bindings、entity-document.ts、Markdown 提供者，追踪到 working-members、working-definitions、PackWorkingCopies 及 AuthorViewSave。

## 3. 目标设计

区分页面原文、命令受理、工作修订、持久化 head 与通知对象。直接调用 flush 只是调查入口。

## 4. 施工方案

取 Story 节点修改、IAS 默认区域增删、普通字段清除、Markdown 编辑各一例。补一条集合操作和改 ID 多声明事务。逐例记录输入收尾、命令、首次副作用、票据、刷新及失败去向。

## 5. 依赖与施工边界

无前置。复用分层审查和 1348 结果，仅补实际源码差异。 遵循 [[ai/initiatives/author-command-consistency/README|专题约定]]。

## 6. 验收标准

交付路径与符号对照表，分别标明已共享、必要特化、疑似分叉和反例设计。每项风险指定后续验证任务。

## 7. 工作项

- [x] 取 Story 节点修改、IAS 默认区域增删、普通字段清除、Markdown 编辑各一例
- [x] 回写修订、验证证据、未覆盖项及后续处理

## 8. 施工记录

六类真实调用和第一处副作用见 [[ai/initiatives/author-command-consistency/command-paths|编辑命令对照]]。本项仅建立基线，迟到反馈与特殊字段的疑点分别交给 1350 和 1353–1355，不当成已复现缺陷。
