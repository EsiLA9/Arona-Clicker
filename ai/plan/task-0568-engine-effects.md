# Task 0568 · 效果来源、实例身份与定向撤销

状态：待验收

## 1. 任务目标与范围

卸下一件装备时只撤销它贡献的效果。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/task-0534|审查 0534]]。

## 2. 当前实现

AffectorEngine 已有 mount、unmount、recheck、disposeRuntime，重复建管理器只会形成第二份挂载事实。

- `src/engine/effect/affector-engine.ts`，直接引用见 `src/arona-clicker/runtime/runtime-wiring.ts`
- `src/engine/effect/effect-engine.ts`，直接引用见 `src/arona-clicker/runtime/runtime-wiring.ts`
- `src/engine/contracts/affector.ts`

## 3. 目标设计

定义只存规则。一次作用明确来源、挂载对象、目标、世界和实例身份。相同定义可由多个来源同时挂载。即时效果只有执行回执，持续实例才进入活动集合。

以既有实例集合为权威，按来源派生反查。整源撤销沿同一 unmount 清理贡献和订阅；热替换先验证新定义，失败保留旧作用。

## 4. 施工方案

迁移设施与角色两类挂点，去掉按定义名批删和消费端遍历猜来源。产品身份由装配端传入，通用引擎不导入具体服务。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0552-engine-identity|0552]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0569-engine-duration|0569]]。

## 6. 验收标准

双来源同一目标分别贡献，移除其一后只剩另一项。重复撤销、重挂、切世界与坏包替换分别核对实例、数值、监听和索引。

定向复演：`npm test -- tests/engine/effects/owned-affectors-runtime.test.ts tests/engineering-modularization/command-affector-integration.test.ts --maxWorkers=1 --minWorkers=1`。

## 7. 工作项

- [x] 统一挂载与来源反查。
- [x] 证明逐项及整源清理不会误伤。
- [x] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

已归一局内 MountId、逻辑 SourceKey、宿主与目标，贡献行以挂载、entry 与 slot 寻址。只有一套活动集合；GameNum 维护可重建的直接读投影。宿主对外 generation 不等于局内 mountEpoch。

正式 Base 装备路由证明 12→14→17→15→12，取下两件装备分别只撤本件，真实帧按 +17 入账；卸载后历史余额保持不变。独立仓物和设施来源、多入口同规则、重复通知、整源撤回、错误安装和旧局回调均有定向样本。失败命令中的所有者和贡献一起撤回。

退出按规则名批量卸载、启动时扫包猜所有者和读时重复扫描投影；合法旧挂载只在同一实例、同一局内寿命有效。其他产品授权入口仍需各自形成证据。

集成工作树复跑：0577 之后的前端改造不属本切片。实际装备、定时帧、触发与宿主跟踪，以及正式产品纵向样本合计 11 套件、44 用例通过；完整交付包另复核同一源码提交。
