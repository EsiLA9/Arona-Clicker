# Task 0954 · 作战阶段、决策与路线提交

状态：待验收

## 1. 任务目标与范围

让回合与路线的每种合法转移都能独立对照其提交结果。

## 2. 当前实现

operation-runtime-service.ts 的 commitBeat、commitRouteTransition 与 operation-resolution-planner、route-evaluator、tactical-rng 协作。

主责索引 0954 共 6 条。基准路径样本 `src/arona-clicker/contracts/operation/operation-resolution.ts`、`src/arona-clicker/services/operation/operation-progress-evaluator.ts`、`src/arona-clicker/services/operation/operation-resolution-planner.ts`。

## 3. 目标设计

显式描述当前阶段允许的动作及下一状态。计算与正式变更分开，保留一个运行版本权威来源。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。按核心回合、路线、干预和结果分片。封闭阶段保留穷举，按需委托现有规划器。检查过期请求、重复提交、失败后的游标与通知。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/map-operation-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0953，只以本项实际消费的既有成果为前置。算法迁移前保留可对照样本。没有验证的高风险分支不能用主路径通过代替。不得修改规则常量、存档协议、随机策略或移除校验以简化结构。

## 6. 验收标准

用 operation-step 对照正常推进、路线切换、旧计划版本和非法跨阶段动作。阶段、回合、结果、游标及通知次数一致。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 按核心回合、路线、干预和结果分片。
- [x] 用 operation-step 对照正常推进、路线切换、旧计划版本和非法跨阶段动作。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

2026-12-25，接续 b5e4e04b。6 个主责 paths：resolution 协议不动；progress-evaluator、route-evaluator、tactical-rng 继续供实际调用者使用；新增 `operation-step-command.ts` 收拢版本/输入形状/step replay，仍调用已有 decideStep；`operation-resolution-write.ts` 收拢在候选上验证 numeric/membership/position effect 结果；`operation-run-progress.ts` 处理合法阶段、结局与失败，`operation-run-transitions.ts` 按 Beat/Scene/Route/state delta/Location complete/finish 形成 detached candidate、receipt 和按原顺序通知，真正安装仅由 original owner 的 installTransition 完成。

- `OperationRuntimeService` 2572→423 行。唯一 slot、restoreRecipient、生命周期订阅、回入禁止、active/replay guard 及调用 onProgressWrite/publish 留 owner；candidate 函数先复制 run，计算和应用候选后返回 next/result/events；不能安装、通知或持有新 Run。Route 原先先赋 slot.run 后紧邻纯 finalize，现候选先完成无外部调用的 finalize，合法状态可观察顺序不变。每步保留实际 operationId、planVersion、timeline/resolution 序号、step retry、RNG cursor、历史边界、位置/成本/卡区、事件顺序和错误分类。奖励提交 `operation-reward-claim.ts` 形成原收据并以 owner callback 提供精确 slot/run preflight+install，仍由 `OperationEntryService.claimOutcomeReward` 的 CommandCommit 与账号到账共同提交；失败不替换任何候选。
- `operation-resolution-planner.ts` 旧 `planSceneBatch` 547 行拆为五个可调用阶段：prepareSceneOffers（场景/固定选择/目标）、prepareSceneCards（物理手牌）、prepareScenePurchases（一次采购）、reserveScenePayments（先玩家再自动 Character 付费、干预）、planSceneBatch 最终整合 effects 与 receipt（113 行）。共享 decimal 累加次序、原先的 fixed 默认绑定、可用目标、顺序、RNG 与结果均不改；没有另加大型分派表。
- 原 `operation-step` 继续覆盖 Scene 正常提交、重复同输入/冲突、旧 staged draft、Scene→Route→Beat、V4 冷恢复、领取失败/通知/重放和父代理原始黄金 JSON。新增独立测试验证非法 stage/旧版本/缺选择/重复预览不写状态；固定物理 card + 显式 action + 一次采购，成本 8→2，三项作用进度=3，固定卡进入 discard、标志落地、tacticalCursor 不变，第二次购入和不足余额拒绝，原收据重放。新增 owner 直接通知测试验证 onProgressWrite 只在成功安装后调用、局部通知按 runStarted→locationEntered→locationCompleted→runFinished 顺序、失败不通知、回入写入拒绝、观察者故障隔离及重复 finish 无通知。

### 实测命令与基线

隔离 Git archive 1ea99b26（第六组 b5e4e04b 对本作战领域、协议及原测试无变更）作为原始对照。`npm test -- operation-boundary operation-step current-operation-authoring engine-0567-domain-restore --maxWorkers=1` 原始四文件 14/14（含新增独立 test 的最初三个负例），施工后中间四文件 14/14。最终在 b5e4e04b archive 加本作战源码及真实 `operation-step` 跨版样本、`operation-boundary` 新样本，四文件 **15/15 PASS**；新固定卡/一次采购/费用/冷重放用例在原始源码单独跑 `operation-boundary` 4/4。进一步加入 owner 通知样本后 `npm test -- operation-boundary --maxWorkers=1` 在原版及最终版各 **5/5**，合并去重本片验证16项通过。隔离 `npx --no-install tsc --noEmit` 无诊断；并行工作树另有 map/UI 施工的诊断，不算本项成功。对应 `.test-artifacts/0953-0955-{before,after,golden-before-explicit,final,notification-before,notification-after,isolated-ts}.log`。

范围外：未运行真实 UI 浏览器手势及完整组验收；没有新增/删除作战玩法、规则、RNG 或存档字段。
