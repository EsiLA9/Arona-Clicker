# Task 0611 · 分开停放、返回与彻底重启

状态：待处理

## 1. 任务目标与范围

玩家清楚知道离开世界和重开一轮各会失去什么。

归属 [世界轮次、资源经济与离线结算](../initiatives/world-economy/README.md) · 首批可施工。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

restartInit 实际软退出，hardRestartInit 清活动轮，hardResetInit 清指定快照。resumeInit 可从另一活动世界直接进入。

- [src/arona-clicker/services/world/init-service.ts](../../src/arona-clicker/services/world/init-service.ts)
- [src/arona-clicker/state/init-savepoint.ts](../../src/arona-clicker/state/init-savepoint.ts)
- [src/arona-clicker/runtime/runtime.ts](../../src/arona-clicker/runtime/runtime.ts)
- [src/arona-clicker/runtime/restore-plan.ts](../../src/arona-clicker/runtime/restore-plan.ts)
- [src/ui/components/world/init-select.ts](../../src/ui/components/world/init-select.ts)

## 3. 目标设计

把公开命令按行为命名并收束所有调用。预览列出保留、清除、未领离线区间和阻断项，确认绑定档案、目标轮与版本。硬重启只退役目标轮，下次进入生成新身份。

明确区分彻底重开指定轮与删除整个档案。允许确认后回到大厅再建下一轮，禁止仅因渲染选择页就隐式创建轮次。

## 4. 施工方案

统一活动与停放轮退出路径；未决交易或必要会话未处理时拒绝并给原因。失效旧计时、投送、异步回执。失败时恢复原轮，不送纪念或倍率。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可先准备样本与失败用例。正式交付依赖 [[ai/plan/task-0606-progress-ownership|0606 统一玩家归属和世界轮次身份]]、[[ai/plan/task-0607-run-stats|0607 按真实轮次保存 CurrentRun 统计]]。直接供 [[ai/plan/task-0612-offline-window|0612 记录每个 InitRun 的有效离线区间]]、[[ai/plan/task-0627-area-hero|0627 在 AreaHero 汇集地点与可公开入口]] 使用。

A–E。统一管理玩家归属，定义、世界身份与来源修订各司其职。普通点击、支付、成长、解锁即可形成循环，不做供应链、负产出扣料、托管名额、转生倍率。离线用单次压缩，不复演休眠期间的完整玩法。详见 [结算约定](../initiatives/world-economy/settlement.md)。

## 6. 验收标准

预览取消零写，双确认只退役一次。重开 A 不动 B 和 Global；读整份旧档不混入新全局余额。切线候选失败旧局仍可继续。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/engineering-modularization/formal-init-transaction.test.ts tests/engineering-modularization/engine-0567-domain-restore.test.ts tests/engineering-modularization/adoption-atomicity.test.ts
```

## 7. 工作项

- [ ] 收束进出与退役命令。
- [ ] 实现清单预览及失效处理。
- [ ] 记录「分开停放、返回与彻底重启」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

待施工。
