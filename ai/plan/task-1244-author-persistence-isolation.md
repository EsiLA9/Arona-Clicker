# Task 1244 · 核对保存受理、修订与回执归属

状态：待验收

## 1. 任务目标与范围

明确回执属于哪个来源、文档和修订。

## 2. 当前实现与调查入口

working-copy.ts、AuthorViewSave 与文件提交回执。基线为 acf4bda9，开工先核实最新实现、直接调用方及已有测试。已有证据有效时只补差异。

## 3. 目标设计与施工方案

同包两实例连续提交并延迟第一次回执，核对队列合并、旧成功与新失败。按真实票据和覆盖修订更新状态。

## 4. 依赖与施工边界

前置任务为1243。遵循 [[ai/initiatives/author-persistence-isolation/README|专题约定]] 和 [[ai/plan/00-index|总施工顺序]]。只建设现行职责，不提前删除旧管线。

## 5. 验收标准

早到或迟到都不清新稿。持久化 head 与本地序号无需机械相等，重开文件与最后成功修订一致。

## 6. 工作项

- [x] 核对保存受理、修订与回执归属，记录真实样本、调用方与结论
- [x] 逐项列出验证证据、失败与后续处理

## 7. 施工记录

隔离 Chrome A 延迟保存、B 后续提交原生失败，A saved/r1/head1、B failed/r2；B 重试成功 head2，未跨实例清稿。两个 profile 实测见 `.test-artifacts/neo-isolation-proof-r6.log` 和 [[ai/initiatives/author-persistence-isolation/verification|专项记录]]。
