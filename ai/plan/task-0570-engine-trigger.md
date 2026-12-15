# Task 0570 · 触发判定、重入与实际效果执行

状态：待验收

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

定向复演：`npm test -- tests/engine/effects/trigger-snapshots.test.ts tests/engine/effects/watch-rollback.test.ts tests/engine/effects/timed-grant-binding.test.ts --maxWorkers=1 --minWorkers=1`。

## 7. 工作项

- [x] 统一触发资格和执行结果。
- [x] 验证重入、拒绝与清理顺序。
- [x] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

必要事件入口拍摄注册票券，维护在前、候选复核在后；撤销重挂无法加入原事件。规则对工作态判断，once 在执行前预留，成功后由 StateMutationService 写一次性事实，失败与业务草稿一起丢弃。

EffectEngine 先冻结批次表达式、检查操作，再按声明顺序执行。applyAffector 的宿主与目标由内容指定，授权来源、Init、帧和 serial 由运行时派生；实际回执是 scheduled，不表示当帧增产。triggerStory 写正式请求队列而非同步启动；表现回路为提交后观察。

真实付费 Spot 升级把扣款、等级、once、待发授权合为一次提交；迟到的必要规则使 20→15 的工作态支付和等待券一起回滚，观察抛错时仍只成功一次。已覆盖触发快照、真实帧、设施命令、Story 完成和编辑草稿留存。领域 Watch 使用逻辑 subject/wake 与精确票券；里程碑 then 的后续失败会同时撤回先前发奖、里程碑事实和帧，原票券及领域 handle 保留原代供重试。真实候选会以共享模板解码器校验全局、Init、Entry reaction 的定时授权；旧实例在坏目标、坏期限或无可信持有人时不被替换。条件、实际世界、叠加和时序仍由执行决定。

集成工作树复跑：0577 之后的前端改造不属本切片。实际装备、定时帧、触发与宿主跟踪，以及正式产品纵向样本合计 11 套件、44 用例通过；完整交付包另复核同一源码提交。
