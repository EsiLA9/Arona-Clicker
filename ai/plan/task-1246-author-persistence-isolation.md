# Task 1246 · 验证 Story 与 Entry 的文件保存独立性

状态：待验收

## 1. 任务目标与范围

验证当前文件式 Story 不靠旧草稿保存维持状态。

## 2. 当前实现与调查入口

Story 文档会话、working-node-commands、Entry 编辑、试播返回。基线为 acf4bda9，开工先核实最新实现、直接调用方及已有测试。已有证据有效时只补差异。

## 3. 目标设计与施工方案

沿节点修改、局部标记、Entry、试播及关闭走正式异步保存，独立核实旧 persist 调用是否仍参与当前状态捕获。发现缺口只迁当前职责。

## 4. 依赖与施工边界

前置任务为1245。遵循 [[ai/initiatives/author-persistence-isolation/README|专题约定]] 和 [[ai/plan/00-index|总施工顺序]]。只建设现行职责，不提前删除旧管线。

## 5. 验收标准

正式工作文件可独立保存和重开，未受理输入受保护。不得把 persist 改为空函数、无条件成功或清空 suspended 状态。

## 6. 工作项

- [x] 验证 Story 与 Entry 的文件保存独立性，记录真实样本、调用方与结论
- [x] 逐项列出验证证据、失败与后续处理

## 7. 施工记录

Story 现行离开准备保留行内捕获/IME，不借旧存储回执。Entry 纠正同 ID 不同记录的池引用及过时索引；历史不借当前跳转。双 profile Entry 保存/候选取消/冷重载实测；未采用 Story 试播真实返回原实例、非法节点输入保留、Entry 池及 Outcome 回归通过。最终专题回归 `.test-artifacts/neo-isolation-final.log`（10 文件、26 测试）。
