# Task 1234 · 盘点输入持有者与丢失路径

状态：待验收

## 1. 任务目标与范围

定位每类输入从产生到被清除的实际持有者。

## 2. 当前实现与调查入口

story-editor/document-session.ts、working-list-controls.ts、world-browser-bindings.ts。基线为 acf4bda9，开工先核实最新实现、直接调用方及已有测试。已有证据有效时只补差异。

## 3. 目标设计与施工方案

沿 Story 非法次数、Item 未确认售价、集合子弹窗、配置与 Markdown 输入，分别触发切页、换实例、失焦和关闭。

## 4. 依赖与施工边界

前置任务为1233。遵循 [[ai/initiatives/author-edit-lifecycle/README|专题约定]] 和 [[ai/plan/00-index|总施工顺序]]。只建设现行职责，不提前删除旧管线。

## 5. 验收标准

输出原文、候选、已受理稿、持久值四列。区分已修复的 StoryNeoPendingField 与仍可能丢失的局部草稿。

## 6. 工作项

- [x] 盘点输入持有者与丢失路径，记录真实样本、调用方与结论
- [x] 逐项列出验证证据、失败与后续处理

## 7. 施工记录

已完成源码盘点与离开规则，见同专题 lifecycle.md。当前仅调查/设计；1236–1241 为实际修复与浏览器验证，不视为已通过。