# Task 1242 · 逐个核实保存调用与返回值

状态：待验收

## 1. 任务目标与范围

重新核实现行和旧协议调用。

## 2. 当前实现与调查入口

main.ts、runtime.ts、story-editor/document-session.ts、runtime-editor/actions.ts。基线为 acf4bda9，开工先核实最新实现、直接调用方及已有测试。已有证据有效时只补差异。

## 3. 目标设计与施工方案

区分正式启动 retireLegacyAuthoring、测试构造、预览与旧恢复。逐个追 persist、flush、schedule、close 到最终消费者及返回值用途，记录存储读写。

## 4. 依赖与施工边界

前置任务为1233，可先只读调查；实施等 1241。遵循 [[ai/initiatives/author-persistence-isolation/README|专题约定]] 和 [[ai/plan/00-index|总施工顺序]]。只建设现行职责，不提前删除旧管线。

## 5. 验收标准

给出调用清单与可达性证据。同步 true 不能当作文件保存回执，不根据名字认定死代码。

## 6. 工作项

- [x] 逐个核实保存调用与返回值，记录真实样本、调用方与结论
- [x] 逐项列出已有验证证据、未验证范围与后续处理

## 7. 施工记录

已按 `acf4bda9` 只读调查产品启动与测试构造差异、Story 同步 `persist/save`、Runtime `schedule/flush/load`、实际离场和现行作者文件保存消费者。完整清单见 [[ai/initiatives/author-persistence-isolation/consumer-inventory|保存入口、调用方与回执清单]]。同步 true 不代表文件已保存；现行输入结束、视图记忆与作者队列的真实职责必须保留。本项仅记录源码和已有证据，未执行新增测试；本轮基线仍在验证中。旧协议退出保持阻塞，不修改源码、不操作存储、不申请退役。
