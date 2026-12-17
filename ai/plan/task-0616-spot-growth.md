# Task 0616 · 打通无角色的基础经营循环

状态：待处理

## 1. 任务目标与范围

让自定义包从第一次点击走到购买、自动生产、升级与地点解锁。

归属 [世界轮次、资源经济与离线结算](../initiatives/world-economy/README.md) · 首批可施工。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

Base 的信用设施有基础产出与其他修正，声明常数不等于最终到账。现有编辑器分开配置支付和产出。

- [src/arona-clicker/services/world/spot-service.ts](../../src/arona-clicker/services/world/spot-service.ts)
- [src/engine/system/tick-system.ts](../../src/engine/system/tick-system.ts)
- [src/ui/runtime-editor/working-spot-functions.ts](../../src/ui/runtime-editor/working-spot-functions.ts)
- [src/ui/runtime-editor/working-spot-payments.ts](../../src/ui/runtime-editor/working-spot-payments.ts)

## 3. 目标设计

建立可复用的最小设施配置，支持零价首台和点击攒够首台两种开局。读取真实等级、报价、有效产能和条件。换 Area 继续生产；生产不要求角色或 Manager。

样本中给出一次能复算的真实参数，列明 tick 单位及所有有效倍率。排查同一设施经过 Area 往返被装配两次的路径。

## 4. 施工方案

以水滴演练设施创建、引用、支付、升级、存档与重开。解决写死信用、依赖人物或遗漏新资源的路径。按现有 tick 表达，不添配方或伪周期。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可先准备样本与失败用例。正式交付依赖 [[ai/plan/task-0605-author-preset|0605 用有限预设一次生成普通声明]]、[[ai/plan/task-0609-resource-payment|0609 统一产出、支付和存档的资源寻址]]、[[ai/plan/task-0610-resource-flows|0610 区分资源流入、生产和实际消费]]。直接供 [[ai/plan/task-0617-growth-view|0617 从玩家界面解释产能与下一个目标]]、[[ai/plan/task-0618-retire-manager|0618 完整撤出设施经理玩法]]、[[ai/plan/task-0631-counter-proof|0631 雾室温室与潮汐邮路验证通用性]] 使用。

A–E。统一管理玩家归属，定义、世界身份与来源修订各司其职。普通点击、支付、成长、解锁即可形成循环，不做供应链、负产出扣料、托管名额、转生倍率。离线用单次压缩，不复演休眠期间的完整玩法。详见 [结算约定](../initiatives/world-economy/settlement.md)。

## 6. 验收标准

无卡池、无人、无供应链可走通两种开局。购买后余额准确，升级提升可复算，下一区域按条件解锁。拒绝支付不改等级和产出。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/engineering-modularization/spot-tag-authority.test.ts tests/engineering-modularization/shop-init-settlement.test.ts tests/engineering-modularization/r1-regressions-world-forms.test.ts
```

## 7. 工作项

- [ ] 打通首次购买与自动化。
- [ ] 验证换地点与再次升级。
- [ ] 记录「打通无角色的基础经营循环」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

待施工。
