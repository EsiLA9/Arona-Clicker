# Task 0614 · 原子提交离线进账与结算截止

状态：待验收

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

- [x] 替换启动与回线补算入口。
- [x] 绑定发放、截止与恢复回执。
- [x] 记录「原子提交离线进账与结算截止」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

- 冷启动和正式切回以同一个 `GameInstance.applySelectedOffline` 在未发布候选内按有效旧轮次、窗口截止、内容来源和真实钱包预检。冷启动只处理该档当时选择的轮；停放轮仍各自等待返回。在途切线原 Area、进度、计时和会话仍归原所有者；候选失败且存储确认未提交则恢复原对象。
- `StateMutationService` 一次写实收、生产流量、截止、毫秒余量和该轮回执；合法不足一 tick 或零增量仍消费有效区间，不推进帧、随机、战斗、剧情、交易，不重放生产事件与有关奖励。正常换线仍走原正式入口；有结算才等待现有采用存储的 CAS。跨窗口先写者赢；回执丢失先核对最新槽同样的操作号和摘要。已写但未能启动或结果无法确认时阻止旧实例继续写。
- 来源变化时关闭旧的采样窗口而不消费，仍保留到变化为止的证据。同名替代或钱包不能绑定则不给钱、不推进旧截止，保留待核查提示。继续已经停放的轮次保留合法的原 Area，不重新定位默认区域。
- 红灯：不同结束时刻两窗口都报告进入、写前故障不阻止进入、冷开的余额为零，三项均在 0613 基线复现。定向验收含不同 ID 两窗口竞争、可确认写前失败、提交后应答丢失、同刻冷开不重领、正式运行样本仅消费当前轮。第 0615 项投影玩家回执。
- 未验：进程/电源真实中断（目前用事务及通信故障注入）、Windows/Android、人工验收。

跨 0616 联验：`scripts/check-browser-offline-competition.mjs` 使用两个同源 Chromium 标签页、各自的正式运行实例和原生 IndexedDB 连接。在 r2 读同一停放端点，分别提出 84／96，两种先后作过实测；始终只有一份可到 r3，败者被判过期，重开读取胜者金额、截止及回执且没有逐帧推进。离线双钱包用例现在使用 AreaMap 正式的商场指南定义，不再在夹具内重复声明；仍验证访问的 Area、正式流量、事件与帧数。
