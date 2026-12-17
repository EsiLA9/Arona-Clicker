# Task 0615 · 显示每轮真实离线收益及暂停原因

状态：待验收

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

- [x] 投影实际结算明细。
- [x] 绑定正确宿主并防止重复提示。
- [x] 记录「显示每轮真实离线收益及暂停原因」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

- Runtime 仅在候选通过核验且被发布后返回所属档案／世界线／轮次的离线状态；源对象更换、轮次不符和未确认写入均不显示收益。只消费确认的真实到账/余量回执，绝不从计时或余额差猜测。静默重复渲染不重发，离开原轮即撤下该轮通知。
- 反馈沿现有 Toast，不加阻塞聊天的弹窗；「世界线」概览按指定轮的持久回执复看：有效时间、N、全局/本轮、计划及实收。独立区分不足一个 tick、无自动产出／实收、策略裁剪、暂停、时间倒退、来源／账户失效和未核定写入。回执只读，重看不会重复领取。
- 红灯：0614 基线实际入账时玩家没有相应通知。DOM 定向验收反复渲染仅一条、离开原轮不串提示、原轮概览仍可读；受控报告对照策略裁剪和两种钱包，展示实收而不是计划。
- 2026-12-18 云端原生 Chromium 131，真实构建 `/game` 通过实际鼠标：停放，3.3 s 后确认回到该轮，真实余额 +36、正式槽只多一修订、持久帧数不变；概览复看实际 +36，离开原轮撤下 Toast，退役后新轮 ID。0 未捕获异常。未人工验收、未验证 Windows 或 Android。
