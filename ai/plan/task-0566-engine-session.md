# Task 0566 · 地图与行动的重试识别和冲突拒绝

状态：进行中

当前进度：行动确认窗口已接线。

## 1. 任务目标与范围

阻止同一基础版本下的不同选择被误认成重试。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/task-0538|审查 0538]]。

## 2. 当前实现

commitSceneActionBatch 在 runId 与 latest.basePlanVersion 命中时可直接返回 latest；地图商店还比较请求输入。

- `src/arona-clicker/services/map/map-run-service.ts`，直接引用见 `src/arona-clicker/runtime/runtime-game-instance.ts`
- `src/arona-clicker/services/operation/operation-runtime-service.ts`，直接引用见 `src/arona-clicker/runtime/runtime-game-instance.ts`

## 3. 目标设计

重试依据为会话、步骤版本、命令类型和规范化的业务输入。有序行动保留次序，纯展示字段排除。已提交同输入返回原回执；同版本异输入拒绝并附当前版本，超过保留窗口明确过期。

判断必须发生在随机取样、扣款和推进游标之前。会话持有最近一次可核对的输入和结果，存档按 0567 的现行格式保存。禁止只按请求号或版本号猜测成功。

## 4. 施工方案

用同一组反例先约束地图商店和行动批次，再收敛判别函数。保留独立规划器，删掉只比较 runId 与版本的提前成功。

## 5. 依赖与施工边界

可独立启动。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0567-engine-resume|0567]]。

## 6. 验收标准

同输入重复、同版换目标、步骤乱序、切会话复用旧请求和下一版本分别试验。拒绝不消耗资源或随机数；读档后重放结果一致。

定向回归从 `npm test -- tests/engine/gameplay-b/gameplay-b-map-cards.test.ts tests/engine/operation/operation-runtime-service.test.ts` 开始。

## 7. 工作项

- [ ] 确定规范输入与有限重试窗口。
- [ ] 两种玩法共同验证冲突和随机游标。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。

阶段证据：行动正式入口对同一 run + basePlanVersion 的实际选择逐项比较。终局自动判定与已接受批次按同一个版本发布；新的 operation-run-v2 存档只保存一份 run，恢复以受验证的最近决定与原 operationId 回执为准。暂存操作有独立 draftId，A→B→A 各不同；过期控件不再合成空批次。真实 GameInstance 场景测试确认首批 Cost 5→2、完成同一步，等价重发不再扣费、不前进随机游标；改选、换为 Beat、替换暂存、跨保存重发以及损坏步骤拒绝各有断言。地图接线、行动奖励跨 owner 联合提交和真实浏览器验收继续施工。

地图商店首件通过正式 GameCommands：队伍端成本 3，到账 2、余额 5→4，治疗声明 4 但实际 1；同输入换跟踪号返回原决定，原跟踪号改草稿版本或商品均明确冲突。存读后重复仍只付一次，离店后上一购买过期。MapRun 加入独立 step 窗口，移动与活动切换覆盖上一决定，商店绑定到控件显示的 baseStep。遭遇确认和终局存档继续并入同一个窗口。

地图遭遇与终局存档接入：旧 requestId 旁路替换为 MapRun 主步+遭遇草稿+实际选择（角色覆盖、主要/附加目标、卡实例作用域、能力、道具）的有序键；AG-1 恢复时经重建的结算前证据重新校验该键。规则计算和随机仅在新确认发生，键冲突不进规划器。终局保留一个关闭的 owner 记录，不保留活动规划器；同一请求在严格读档后仍返回原回执，同图新局更换 UUID。正式 GameCommands 和当前存档验证包括终局成功、改动输入、换跟踪号及终局重启。尚需把背包跨 owner 贯穿 0563、测试战败与真实道具末件、校验历史 AG-1 全样本，并处理固定演练的终局绑定和结束状态。

跨 owner 联合提交：主地图最后一件有效道具与终局步骤现在进入 CommandCommit。同一条必需库存规则失败时地图、库存与统计均留在原步；提交后观察者抛错仍留到账事实，后一观察者读到当前终局，只重发原回执。行动领奖用带 runId 和 PlanVersion 的明确请求，和正式资源账本接受的实付凭据同时安装；没有奖励不伪造已领。源码不再保存 rewardClaimed 布尔，UI 从 rewardClaim 决定可看/可领。实际 v4 终局 checkpoint 验证 Map/Operation 重开都沿原指纹和操作号查询；确认旧操作不对新局生效。固定演练终态延用实际绑定验证，暂未走完整浏览器演练。定向 tests/engineering-modularization/{map-step,operation-step,engine-0567-product-checkpoint,command-commit}.test.ts 共 15 个通过，tsc 通过。待做：普通 Route/移动按钮全角度重试回归、领域专用事件警告统一、显式 AG-1 与分组规则清理。

地图移动、离店和手动完成现携带玩家实际看到的主步骤。UI 选地点时保存 baseStep，旧选卡不会改签成当前按钮；手动完成绑定活动、轮次及已看到的草稿。移动到终局仍能查询最后一步，同一步替换目标/轮次冲突；重发不前进 v4 进度修订。地图和行动独立 owner 的真实修改会前进宿主检查点修订，恢复/预览不发放新一步。定向 Map 与实际 adopted-product/恢复测试通过。

调度合同不再由缺字段暗示。十份真实示例显式迁入 E1-GROUPED-1，原来明确 AG-1 的保持。当前构建、手牌读取、提交和恢复都要求同一已声明合同，当前回执始终明示；旧 E1-COMPAT-1、未知和缺失值不启动。极简实际战斗黄金夹具：同一慢速击杀，AG-1 让高速敌袭先结算（合计 HP 17→16）；分组规则先走玩家侧，让击倒的敌人没有反击（仍 17）。分组结果可严格重开，显式无效合同没有生成 Run。生成 Schema 留由合并后的统一产物更新。
