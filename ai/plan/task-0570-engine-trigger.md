# Task 0570 · 触发判定、重入与实际效果执行

状态：待处理

## 1. 任务目标与范围

新增条件效果只声明规则并接入必要的领域写入。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/task-0534|审查 0534]]。

## 2. 当前实现

TriggerSystem.processType 的 key 与 token 快照保护注销重挂，RuntimeEffectReactor 承担产品反应。

- `src/engine/effect/trigger-system.ts`，直接引用见 `src/arona-clicker/runtime/runtime-wiring.ts`
- `src/engine/effect/event-driven-reactor.ts`，直接引用见 `src/arona-clicker/services/runtime/runtime-effect-reactor.ts`
- `src/arona-clicker/services/runtime/runtime-effect-reactor.ts`，直接引用见 `src/arona-clicker/runtime/runtime-wiring.ts`

## 3. 目标设计

事件桶只调度有效注册，取出候选后复核身份、一次性资格与条件。条件结果携带拒绝原因。一次性占用要先于递归触发，准备期拒绝和提交后通知异常分别处理。

同步改变游戏的规则在领域提交链中执行。表现层只能观察回执。保留 Gameplay B 自己的计划和随机语义，复用上下文、条件结果与来源表达。

## 4. 施工方案

用已有事件组合一次临时增益，迁掉重复条件解释。禁止为新增样本改 Tick 分支、引入全局监听器或删除 token 保护。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0563-engine-command|0563]]、[[ai/plan/task-0569-engine-duration|0569]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0571-engine-trace|0571]]。

## 6. 验收标准

同键注销重挂不进入旧遍历，once 重入不双发，条件未过无写入。提交后监听抛错不会恢复一次性资格，整源撤销后下帧无残留。

定向回归从 `npm test -- tests/engine/core/trigger-system.test.ts tests/engine/core/event-driven-reactor.test.ts` 开始。

## 7. 工作项

- [ ] 统一触发资格和执行结果。
- [ ] 验证重入、拒绝与清理顺序。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
