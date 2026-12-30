# Task 1266 · 删除旧投影、恢复路由与重复绑定

状态：待验收

## 1. 任务目标与范围

移除无现行消费者的投影、路由与重复监听。

## 2. 当前实现与调查入口

已获准退役的旧列、runtime-draft、恢复树与弹窗绑定。基线为 aa7849c8，开工先核实最新实现、直接调用方及已有测试。已有证据有效时只补差异。

## 3. 目标设计与施工方案

按更新后的清单逐模块核实引用及动态入口。每个可验证单元单独提交；涉及原拒绝范围必须核实审批，不得绕过。

以 1280 清单及 [[ai/initiatives/editor-unified-retirement/protocol-exit|1263 退出记录]] 更新 1262 旧清单。逐项追踪 runtime-draft 注册、恢复树、openLegacyDraftReview 和 copy-recovery、reset-draft、delete-draft 的渲染与绑定，确保无残留空按钮。保留 prepareTransition 的组合输入保护、行内收尾及仍被调用的 captureRuntimeForm。loadWorkingCopies、saveWorkingCopy 仍有消费者，本项不删存储接口、不改库版本、不清挂起状态。

## 4. 依赖与施工边界

前置任务为1265。遵循 [[ai/initiatives/editor-unified-retirement/README|专题约定]] 和 [[ai/plan/00-index|总施工顺序]]。前置未通过不得实施退役。

## 5. 验收标准

无隐藏旧挂载、空提供者和遗留访问。当前草稿、预览、历史、引用与文档管理各有真实消费者。

## 6. 工作项

- [x] 删除旧投影、恢复路由与重复绑定，记录真实样本、调用方与结论
- [x] 逐项列出验证证据、失败与后续处理

## 7. 施工记录

移除 Classic 专属 Story 与 Runtime 投影、旧恢复路由与树、旧右键剪贴板、旧 shell 模式和历史版本汇总 Ribbon、旧通用实体表单等。保留现行作者工作、源和身份保护、实际 captureRuntimeForm、输入收尾、当前预览与目录工具。迁移实际 UI 测试时发现并修复节点转换不合法 presentation 与空 press，两个长链复验通过；当前 /game 失败重试/冷读/旧键不触及、工具与来源不可用重试均通过。类型与架构边界通过；旧文档引用与无消费者样式待 1267–1268。详细删除和测试去向见 [[ai/initiatives/editor-unified-retirement/projection-exit|1266 退出清单]]。
