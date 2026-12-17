# Task 0615 · 显示每轮真实离线收益及暂停原因

状态：待处理

## 1. 任务目标与范围

玩家能解释为什么本次获得这些收益，或为何没有补算。

归属 [世界轮次、资源经济与离线结算](../initiatives/world-economy/README.md) · 首批可施工。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

当前读档反馈处理暂停会话，普通刷新与切线还会触发多个领域事件；时钟数字本身不能证明收益到账。

- [src/ui/controller/controller-events.ts](../../src/ui/controller/controller-events.ts)
- [src/ui/controller/controller-save.ts](../../src/ui/controller/controller-save.ts)
- [src/ui/components/world/init-select.ts](../../src/ui/components/world/init-select.ts)
- [src/arona-clicker/runtime/runtime-ui-read-model.ts](../../src/arona-clicker/runtime/runtime-ui-read-model.ts)

## 3. 目标设计

在返回世界后的现有反馈入口展示有效时长、N、资源及实际增加量，明确按离开时产能估算。暂停、封顶、待核查、内容缺失各给准确结果。

让持久化核查和玩家确认分开。UI 关闭不阻止已提交的进账。上一轮的成功通知不得以同名 Init 名义出现在新轮。

离线算法和数值反例见 [结算约定](../initiatives/world-economy/settlement.md)。

## 4. 施工方案

消费正式回执，按宿主和轮次判断展示资格；复用反馈系统，避免离线弹窗阻塞聊天。账本与 UI 分开，必要报告可重看但不重付。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可先准备样本与失败用例。正式交付依赖 [[ai/plan/task-0614-offline-settle|0614 原子提交离线进账与结算截止]]。直接供 [[ai/plan/task-0630-station-proof|0630 夜班车站验证两世界经营与剧情]] 使用。

A–E。统一管理玩家归属，定义、世界身份与来源修订各司其职。普通点击、支付、成长、解锁即可形成循环，不做供应链、负产出扣料、托管名额、转生倍率。离线用单次压缩，不复演休眠期间的完整玩法。详见 [结算约定](../initiatives/world-economy/settlement.md)。

## 6. 验收标准

切回后立刻切走不污染新页面，重挂不重复入账。无收益、超上限、全局和当地同屏、恢复失败均与真实余额一致。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/engineering-modularization/runtime-ui-ports.test.ts tests/engineering-modularization/records-update-wave.test.ts
```

## 7. 工作项

- [ ] 投影实际结算明细。
- [ ] 绑定正确宿主并防止重复提示。
- [ ] 记录「显示每轮真实离线收益及暂停原因」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

待施工。
