# Task 0607 · 按真实轮次保存 CurrentRun 统计

状态：待验收

## 1. 任务目标与范围

让当轮条件和统计在切线、冷开和继续测试后保持正确。

归属 [世界轮次、资源经济与离线结算](../initiatives/world-economy/README.md) · 首批可施工。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

StatsService.selectCounters 的 currentRun 取 session.counters，重新入场会重建会话。记录还包含资源、帧及当轮剧情集合。

- [src/engine/stats/stats.ts](../../src/engine/stats/stats.ts)
- [src/arona-clicker/services/world/init-service.ts](../../src/arona-clicker/services/world/init-service.ts)
- [src/arona-clicker/runtime/runtime-checkpoint-state.ts](../../src/arona-clicker/runtime/runtime-checkpoint-state.ts)
- [src/arona-clicker/contracts/runtime/save-checkpoint.ts](../../src/arona-clicker/contracts/runtime/save-checkpoint.ts)

## 3. 目标设计

按真实轮次持有计数及完成集合，活动轮与停放轮共用一份事实。Init 保存跨轮累计，Global 只记一次。明确保留需要的会话诊断，移除以会话代替轮次的读写。

当轮统计与线上长期累计分开编码。存档中出现重复进度身份或统计与目标轮不匹配时，在切换前拒绝，不从全局总量倒推出当轮数据。

## 4. 施工方案

从统计写入到查询表达式、存档编码、恢复、回滚、提示逐一接通。先冻结时钟排除离线，后接真实补算。清除旧双写。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可先准备样本与失败用例。正式交付依赖 [[ai/plan/task-0606-progress-ownership|0606 统一玩家归属和世界轮次身份]]。直接供 [[ai/plan/task-0610-resource-flows|0610 区分资源流入、生产和实际消费]]、[[ai/plan/task-0611-run-retire|0611 分开停放、返回与彻底重启]] 使用。

A–E。统一管理玩家归属，定义、世界身份与来源修订各司其职。普通点击、支付、成长、解锁即可形成循环，不做供应链、负产出扣料、托管名额、转生倍率。离线用单次压缩，不复演休眠期间的完整玩法。详见 [结算约定](../initiatives/world-economy/settlement.md)。

## 6. 验收标准

A 获得 37，B 获得 80，回 A 当轮 37、线累计 37、全局流入 117；重开 A 后当轮 0、线累计 37，B 仍 80。冷读及失败切线不丢不重。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/engineering-modularization/engine-0567-product-checkpoint.test.ts tests/engineering-modularization/formal-init-transaction.test.ts
```

## 7. 工作项

- [x] 拆开会话与当轮计数。
- [x] 接通条件查询与快照恢复。
- [x] 记录「按真实轮次保存 CurrentRun 统计」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

在真实 GameInstance 上，新增 A 得 37 → B 得 80 → 回 A 的原版反例报 CurrentRun=0 而非 37（原八项通过）。StatsService 现以 worldProgressId 保存每轮计数和已完成剧情集合，并用 initId 验证归属。beginSession 的双重清空路径撤出，绑定活动轮只在首次建轮时创建记录。UI 和事件读取 currentRun 投影；不再有持久化的 session 统计副本。正式事务只复制活动的三个统计范围，失败丢弃工作态；彻底退休仅删除目标轮记录。

真实切换、冷读、重开和错误归属/缺少轮记录拒绝均在原 product-checkpoint 套件验证。A1 回来仍 37；A2 为 0；全局 117、A 长期 37、B1 80，已读集合也不会从 A1 泄漏至 A2。2 GiB 经 npm test 对 engine-0567-product-checkpoint、formal-init-transaction、command-commit 共 14 项通过，类型检查通过。资源来源的细分归 0610；真实浏览器留待整批。
