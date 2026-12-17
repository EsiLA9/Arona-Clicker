# Task 0614 · 原子提交离线进账与结算截止

状态：待处理

## 1. 任务目标与范围

让切回与冷启动使用同一结算，崩溃重试不重领。

归属 [世界轮次、资源经济与离线结算](../initiatives/world-economy/README.md) · 首批可施工。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

Runtime 恢复候选时会调用 game.advance，再更新 clock。采用头、进度与持久化回执已有一致性保护。

- [src/arona-clicker/runtime/runtime.ts](../../src/arona-clicker/runtime/runtime.ts)
- [src/arona-clicker/runtime/runtime-checkpoint-state.ts](../../src/arona-clicker/runtime/runtime-checkpoint-state.ts)
- [src/arona-clicker/state/state-mutation-service.ts](../../src/arona-clicker/state/state-mutation-service.ts)
- [src/arona-clicker/runtime/restore-plan.ts](../../src/arona-clicker/runtime/restore-plan.ts)
- [src/data-services/datapack/adoption-store.ts](../../src/data-services/datapack/adoption-store.ts)

## 3. 目标设计

以档案、轮次、前一截止与固定结束时间识别区间。一次提交当地与允许的全局实收、对应统计和新截止；旧端点失效即拒绝重算。合法零收入也消费时间。

切线时先确认原世界可停放，再在候选中处理目标轮。两边同时成功才发布。对结果未知的操作先查已存状态，不能从头再发一次。

离线算法和数值反例见 [结算约定](../initiatives/world-economy/settlement.md)。

## 4. 施工方案

替换启动旧补算，接通切线与冷开；候选对外可见前完成核定。提交前失败保留旧局，回执丢失按原动作核查；提交后表现失败只重发表现。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可先准备样本与失败用例。正式交付依赖 [[ai/plan/task-0613-offline-compress|0613 默认用一次压缩计算结算 N ticks]]。直接供 [[ai/plan/task-0615-offline-feedback|0615 显示每轮真实离线收益及暂停原因]]、[[ai/plan/task-0629-player-wave|0629 按实际玩家变化刷新界面]] 使用。

A–E。统一管理玩家归属，定义、世界身份与来源修订各司其职。普通点击、支付、成长、解锁即可形成循环，不做供应链、负产出扣料、托管名额、转生倍率。离线用单次压缩，不复演休眠期间的完整玩法。详见 [结算约定](../initiatives/world-economy/settlement.md)。

## 6. 验收标准

A、B 交替返回，关闭再冷启，重复请求、两窗口竞争、提交前断开、提交后丢回执。每段最多领一次，失效身份不入账，B 不弹 A 提示。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/engineering-modularization/adoption-atomicity.test.ts tests/engineering-modularization/engine-0567-product-checkpoint.test.ts tests/engineering-modularization/command-commit.test.ts
```

## 7. 工作项

- [ ] 替换启动与回线补算入口。
- [ ] 绑定发放、截止与恢复回执。
- [ ] 记录「原子提交离线进账与结算截止」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

待施工。
