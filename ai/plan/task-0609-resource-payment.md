# Task 0609 · 统一产出、支付和存档的资源寻址

状态：待处理

## 1. 任务目标与范围

让第三种资源可以真正生产、购买、解锁并重新读档。

归属 [世界轮次、资源经济与离线结算](../initiatives/world-economy/README.md) · 首批可施工。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

支付报价和状态写入口分别处理账户，恢复计划还会核对资源所在层。仅改变余额选择器不足以改变所有消费者。

- [src/arona-clicker/state/state-mutation-service.ts](../../src/arona-clicker/state/state-mutation-service.ts)
- [src/arona-clicker/services/economy/payment-service.ts](../../src/arona-clicker/services/economy/payment-service.ts)
- [src/arona-clicker/services/economy/shop-service.ts](../../src/arona-clicker/services/economy/shop-service.ts)
- [src/engine/system/tick-system.ts](../../src/engine/system/tick-system.ts)
- [src/arona-clicker/runtime/restore-plan.ts](../../src/arona-clicker/runtime/restore-plan.ts)

## 3. 目标设计

一笔命令固定档案、有效定义和轮次，解析账户后报价、预检、扣付、给予、记账共用地址。混合成本同时成功或全部拒绝，禁止从另一线或另一钱包补款。

跨钱包支付须在同一受理点同时确认，已存在的报价授权仍然有效。失败不改变统计、历史或剧情资格，外部观察错误不重放交易。

## 4. 施工方案

贯通被动产出、点击、奖励、设施、商店、条件、正式快照与冷开；淘汰旧路由。校验过期报价和跨轮写许可。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可先准备样本与失败用例。正式交付依赖 [[ai/plan/task-0608-resource-scope|0608 用资源定义决定钱包归属]]。直接供 [[ai/plan/task-0610-resource-flows|0610 区分资源流入、生产和实际消费]]、[[ai/plan/task-0613-offline-compress|0613 默认用一次压缩计算结算 N ticks]]、[[ai/plan/task-0616-spot-growth|0616 打通无角色的基础经营循环]] 使用。

A–E。统一管理玩家归属，定义、世界身份与来源修订各司其职。普通点击、支付、成长、解锁即可形成循环，不做供应链、负产出扣料、托管名额、转生倍率。离线用单次压缩，不复演休眠期间的完整玩法。详见 [结算约定](../initiatives/world-economy/settlement.md)。

## 6. 验收标准

A 有水滴 8、B 有 99、全局券 1。A 支付 9 水滴加 1 券失败且两处不动，改 8 成功。通知失败不重扣，切回和重启读数一致。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/engineering-modularization/payment-authorization.test.ts tests/engineering-modularization/shop-init-settlement.test.ts tests/engineering-modularization/engine-0567-player-facts.test.ts
```

## 7. 工作项

- [ ] 改接全部账户消费者。
- [ ] 核实事务和恢复边界。
- [ ] 记录「统一产出、支付和存档的资源寻址」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

待施工。
