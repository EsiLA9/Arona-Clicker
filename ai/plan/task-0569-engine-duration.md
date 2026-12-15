# Task 0569 · 游戏时钟上的效果叠加与到期

状态：待处理

## 1. 任务目标与范围

同一增益在正常推进、批量推进和重启后得到相同结果。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/task-0534|审查 0534]]。

## 2. 当前实现

现有挂载可触发局部 GameNum 更新，业务各自管理计时会绕开失效与恢复。

- `src/engine/effect/affector-engine.ts`，直接引用见 `src/arona-clicker/runtime/runtime-wiring.ts`
- `src/engine/expression/game-num.ts`，直接引用见 `src/arona-clicker/runtime/runtime-wiring.ts`
- `src/engine/system/tick-system.ts`，直接引用见 `src/arona-clicker/runtime/runtime-wiring.ts`

## 3. 目标设计

以游戏帧定义生效区间，起帧有效、终帧失效。帧开始先处理到期，再按确定顺序提交新作用。刷新更新期限，替换撤旧建新，独立叠加各计期限。无期限显式表示。

批量推进跨越到期点必须分段，不能用末帧倍率乘全程。保存必要的剩余帧、来源和策略，恢复从当前局重建活动索引。只在允许离线推进时消耗相应时间。

## 4. 施工方案

让限时增产贯通挂载、求值、读档和禁包，撤销重复倒计时和私有清理。同步现行声明、生成规则与测试，消除相同到期回调。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0567-engine-resume|0567]]、[[ai/plan/task-0568-engine-effects|0568]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0570-engine-trigger|0570]]、[[ai/plan/task-0576-engine-accept|0576]]。

## 6. 验收标准

有效三帧的增益逐帧推进与一次推进五帧总量一致。到期同帧刷新、暂停、读档与卸载重挂后检查贡献及依赖数量。

定向回归从 `npm test -- tests/engine/core/affector-reconcile.test.ts tests/engine/core/game-num-hot-spot.test.ts` 开始。

## 7. 工作项

- [ ] 确定时钟和叠加的可观察顺序。
- [ ] 交付分段推进与读档等价测试。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
