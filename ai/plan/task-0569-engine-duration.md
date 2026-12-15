# Task 0569 · 游戏时钟上的效果叠加与到期

状态：待验收

## 1. 任务目标与范围

同一增益在正常推进、批量推进和重启后得到相同结果。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/task-0534|审查 0534]]。

## 2. 当前实现

现有挂载可触发局部 GameNum 更新，业务各自管理计时会绕开失效与恢复。

- `src/engine/effect/affector-engine.ts`，直接引用见 `src/arona-clicker/runtime/runtime-wiring.ts`
- `src/engine/expression/game-num.ts`，直接引用见 `src/arona-clicker/runtime/runtime-wiring.ts`
- `src/engine/system/tick-system.ts`，直接引用见 `src/arona-clicker/runtime/runtime-wiring.ts`

## 3. 目标设计

以游戏帧定义生效区间，起帧有效、终帧失效。帧开始先处理到期，再按确定顺序提交新作用。刷新更新期限，替换撤旧建新，独立叠加各计期限。无期限显式表示。

批量推进以同一逐帧结算为准，不能用末帧倍率乘全程，也不能只按到期点分段就假定产量恒定。保存必要的剩余帧、来源和策略，恢复从当前局重建活动索引。只在允许离线推进时消耗相应时间。

## 4. 施工方案

让限时增产贯通挂载、求值、读档和禁包，撤销重复倒计时和私有清理。同步现行声明、生成规则与测试，消除相同到期回调。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0567-engine-resume|0567]]、[[ai/plan/task-0568-engine-effects|0568]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0570-engine-trigger|0570]]、[[ai/plan/task-0576-engine-accept|0576]]。

## 6. 验收标准

有效三帧的增益逐帧推进与一次推进五帧总量一致。到期同帧刷新、暂停、读档与卸载重挂后检查贡献及依赖数量。

定向复演：`npm test -- tests/engine/effects/frames-runtime.test.ts tests/engine/effects/hosted-frame.test.ts tests/engine/effects/timed-affectors.test.ts --maxWorkers=1 --minWorkers=1`。

## 7. 工作项

- [x] 确定时钟和叠加的可观察顺序。
- [x] 交付逐帧批量推进与读档等价测试。
- [x] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

每世界 F 表示已完成整数帧；单帧以 F+1 运行，先撤到期项，再按 serial 受理 pending，逐资源按正式顺序求值并入账，再处理 tick、持续动作、统计和观察。有效区间 [s,e)，remainingFrames=0 暂存到下一帧首撤；null 表示不自动到期。

手动、定时、分批和候选离线使用同一个 tick 入口。在资源 X 影响 Y 或触发发奖时，不能用末帧乘帧数。验证 +15,+15,+15,+10,+10 得 65，6 帧得 75；同帧 X 影响 Y 的三帧结果 (3,6)，第 4 帧失败保留前 3 帧；保存待发券、停放与恢复、无产出、取消和宿主换局阻断均有测试。

正式 V4 的当前和停放世界保留来源规则证明、期限和 serial，不保存 MountId。仅真实离线重启可按时间锚推进，由 0567/0560 正式提交后发布。此处没有旧手动加载计时和离线乘法回退；不承诺旧存档迁移。

集成工作树复跑：0577 之后的前端改造不属本切片。实际装备、定时帧、触发与宿主跟踪，以及正式产品纵向样本合计 11 套件、44 用例通过；完整交付包另复核同一源码提交。
