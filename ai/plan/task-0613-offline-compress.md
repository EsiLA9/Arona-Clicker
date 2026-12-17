# Task 0613 · 默认用一次压缩计算结算 N ticks

状态：待验收

## 1. 任务目标与范围

长离线一次算完，避免按离线时长逐帧跑世界。

归属 [世界轮次、资源经济与离线结算](../initiatives/world-economy/README.md) · 首批可施工。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

在线 advance(count) 逐 tick 推进并允许让出执行权，正式启动曾复用该入口。用户已选择离线近似，勿把逐帧等价设成默认交付条件。

- [src/arona-clicker/runtime/runtime-game-instance.ts](../../src/arona-clicker/runtime/runtime-game-instance.ts)
- [src/engine/system/tick-system.ts](../../src/engine/system/tick-system.ts)
- [src/engine/expression/game-num.ts](../../src/engine/expression/game-num.ts)
- [src/arona-clicker/state/state-mutation-service.ts](../../src/arona-clicker/state/state-mutation-service.ts)

## 3. 目标设计

按结算约定生成只读离线计划。基于停放时正式有效的可自动生产量，按资源合并乘 N，经现行数值与容量规则得出可提交增量。全局增益包含在停放产率里。默认不模拟中间事件、交易、点击、随机或剧情。

冻结有效产率替代逐帧推演是有意近似。速率读取须和实际自动入账口径一致，不把预测 UI、单个设施声明值或全局净余额差当作产能。

离线算法和数值反例见 [结算约定](../initiatives/world-economy/settlement.md)。

## 4. 施工方案

从现有生产计算抽出无副作用的速率读取；记录哪些限时增益参与及跳过项。保留在线 advance，离线零逐 tick 回调、不展开 N 条记录。先测纯函数再接正式写入。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可先准备样本与失败用例。正式交付依赖 [[ai/plan/task-0609-resource-payment|0609 统一产出、支付和存档的资源寻址]]、[[ai/plan/task-0610-resource-flows|0610 区分资源流入、生产和实际消费]]、[[ai/plan/task-0612-offline-window|0612 记录每个 InitRun 的有效离线区间]]。直接供 [[ai/plan/task-0614-offline-settle|0614 原子提交离线进账与结算截止]] 使用。

A–E。统一管理玩家归属，定义、世界身份与来源修订各司其职。普通点击、支付、成长、解锁即可形成循环，不做供应链、负产出扣料、托管名额、转生倍率。离线用单次压缩，不复演休眠期间的完整玩法。详见 [结算约定](../initiatives/world-economy/settlement.md)。

## 6. 验收标准

稳定产能与逐帧样本核对，变化产能按快照规则给出有意差异。N 为 0、1、万、百万及越界；同规模计数不随 N 增长，余额封顶按实入账，随机游标不动。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/engineering-modularization/engine-profile.test.ts tests/engineering-modularization/game-num-invalidation.test.ts tests/engineering-modularization/command-affector-integration.test.ts
```

## 7. 工作项

- [x] 提取只读产率与压缩计算。
- [x] 对照稳定产能并量化复杂度。
- [x] 记录「默认用一次压缩计算结算 N ticks」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

- 正式停放和运行中存档共用 `GameInstance.openActiveOfflineWindow`，读取在线 Tick 同一 effective GameNum 树和当前资源钱包，不读 UI 预测、不运行帧，不触发 AFFector/Trigger/剧情和 RNG。冻结有效速率、声明钱包和既有内容依据；已生效的定时修饰随采样纳入，未生效请求不提前应用，在线帧计时不因样本改变。
- 压缩按账户遍历一次，使用与在线生产相同的余额、实际差额和溢出算术。同币同钱包速率只保留一项；报错或绑定失效不产生部分计划。现行资源定义不声明容量，保留可传容量的算术接口；受控 97/100 + 20 实收 3，已经超出测试容量不反扣。
- 红灯：基线不存在压缩入口；正式 IndexedDB A→B→C 确实停放却没有冻结产率。对照固定 12/t 的实际三帧，冻结后升级不会回改；0/1/万/百万调用次数只随账户数，越界拒绝，并核对玩家状态/统计未被采样改写。真实入账与回执仍由 0614 处理。
