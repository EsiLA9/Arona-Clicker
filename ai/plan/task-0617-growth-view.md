# Task 0617 · 从玩家界面解释产能与下一个目标

状态：待处理

## 1. 任务目标与范围

玩家不用打开作者检查器就能判断能买什么、离下一次升级还有多远。

归属 [世界轮次、资源经济与离线结算](../initiatives/world-economy/README.md) · 首批可施工。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

资源提示和视图构造读取状态，实际扣费由服务确认。只读基础产量或按固定单价外推会误报。

- [src/ui/components/tooltip/tooltip-detail-resource.ts](../../src/ui/components/tooltip/tooltip-detail-resource.ts)
- [src/arona-clicker/read-model/game-view-builder.ts](../../src/arona-clicker/read-model/game-view-builder.ts)
- [src/arona-clicker/services/world/spot-service.ts](../../src/arona-clicker/services/world/spot-service.ts)
- [src/ui/controller/controller-events.ts](../../src/ui/controller/controller-events.ts)

## 3. 目标设计

在现有资源提示与设施操作处区分当前余额、有效单位时间产量、下一级费用、缺口及可证明的升级增量。仅稳定正速率提供估计时间，变化和零速率给原因。

若成本或增益依赖不能冻结的条件，显示当前可核实的部分。不得用名义基础产量倒推精确秒数。可达阈值变化后已有操作要读新报价。

## 4. 施工方案

复用报价与只读预览，不试买、不消耗随机数。已有批量路径按逐级成本处理，不新建独立商店。压缩结算后只刷新受影响字段。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可先准备样本与失败用例。正式交付依赖 [[ai/plan/task-0616-spot-growth|0616 打通无角色的基础经营循环]]。直接供 [[ai/plan/task-0629-player-wave|0629 按实际玩家变化刷新界面]]、[[ai/plan/task-0630-station-proof|0630 夜班车站验证两世界经营与剧情]] 使用。

A–E。统一管理玩家归属，定义、世界身份与来源修订各司其职。普通点击、支付、成长、解锁即可形成循环，不做供应链、负产出扣料、托管名额、转生倍率。离线用单次压缩，不复演休眠期间的完整玩法。详见 [结算约定](../initiatives/world-economy/settlement.md)。

## 6. 验收标准

零产能、刚好可买、价格突变、长数字、不同单位和多费用。重复悬停不写状态，真实购买与预览变更一致或明确拒绝。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/engineering-modularization/commerce-receipt-feedback.test.ts tests/engineering-modularization/game-num-invalidation.test.ts
```

## 7. 工作项

- [ ] 补足只读成长预览。
- [ ] 接入提示和失效刷新。
- [ ] 记录「从玩家界面解释产能与下一个目标」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

待施工。
