# Task 1231 · 追踪五层职责与真实组件复用

状态：待负责人验收

## 1. 任务目标与范围

从页面追到实际数据来源，核查共享的深度。

## 2. 当前实现与调查入口

EditorApplication、AuthorFileView、working-copy、neo-world-document 与 neo-enhancement-document。基线为 acf4bda9，开工先核实最新实现、直接调用方及已有测试。已有证据有效时只补差异。

## 3. 目标设计与施工方案

沿 Entry 引用、Spot 支付和强化挂载追踪读取、校验、提交、版本及释放，核查作者索引覆盖不足时删除保护。

## 4. 依赖与施工边界

前置任务为1229。遵循 [[ai/initiatives/neo-acceptance-baseline/README|专题约定]] 和 [[ai/plan/00-index|总施工顺序]]。以调查和核验为主，产品偏差返回对应建设任务。

## 5. 验收标准

逐项标明唯一责任人、重复路径与真实差异。运行 A 同 ID 不能替代作者 B，缺覆盖不得断言无引用。

## 6. 工作项

- [x] 追踪五层职责与真实组件复用，记录真实样本、调用方与结论
- [x] 逐项列出验证证据、失败与后续处理

## 7. 施工记录

待施工。

已按 Entry、Spot 动态费用、Enhancement 挂载/表现，追踪领域、声明、管理、公共 UI、业务页五层实际入口与写入、版本、失败、释放证据。见 current-baseline.md；不提前删除现行服务。
