# Task 0948 · 拆出两种遭遇算法与显式分派

状态：待验收

## 1. 任务目标与范围

在不改变算法的前提下让两种遭遇规则能够独立调用和验证。

## 2. 当前实现

resolveAg1EncounterCommitPlan 和 resolveGroupedEncounterCommitPlan 分别约 803、810 行，分派位于 map-run-service.ts 的遭遇规则选择处。

主责索引 0948 共 1 条。基准路径样本 `src/arona-clicker/services/map/map-run-service.ts`。

## 3. 目标设计

AG-1 与 E1-GROUPED-1 各有独立实现和显式输入输出。原入口只验证并选择具体实现，公共数据与错误形状由下层提供。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。先等价整体迁出两个算法，保留原运算顺序和差异。将共享读取能力移至低层，清除旧副本。此步不强行统一算法，下一片再分阶段。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/map-operation-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0947，只以本项实际消费的既有成果为前置。算法迁移前保留可对照样本。没有验证的高风险分支不能用主路径通过代替。不得修改规则常量、存档协议、随机策略或移除校验以简化结构。

## 6. 验收标准

两类有效计划、未知规则、无效草案与边界输入输出均与 0947 基准一致。两个实现可分别测试且不反向载入服务类。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 先等价整体迁出两个算法，保留原运算顺序和差异。
- [x] 两类有效计划、未知规则、无效草案与边界输入输出均与 0947 基准一致。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

组前 b5e4e04b；0947 基线保留两种正式规则及未识别规则拒绝，不把旧兼容规则移入实现。原 `map-run-service.ts` 6605 行，AG-1/E1-GROUPED-1 的结算分别约 803/810 行。在正式分割的基础上，真实接线如下：

- `map-encounter-plan.ts` 明确 switch `executionContractId`，只接受 AG-1 与 E1-GROUPED-1，否则原 InvalidMapExecutionContract；`MapRunService.previewEncounterCommit` 和 `prepareEncounterRoundCommit` 均直接消费该唯一 dispatcher。MapRunService 仍拥有正式 Run、准备票据、提交/撤销/恢复；算法模块无 MapRunService 导入，不存在第二份运行时。
- AG-1 `map-ag1-encounter-plan.ts` 12 行 composing，`map-ag1-round-preparation.ts` 95 行依现有 encounter/round/context validation→draft preview→card plan→source adapter 顺序准备，只读输入；`map-ag1-effect-ledger.ts` 439 行持有 detached HP/balance/Status/Shield/RNG/locals/facts、原 trigger/visit trace correlation、零散 natural expiry 及 receipt 冻结，其创建函数约 417 行；`map-ag1-source-schedule.ts` 351 行只持有顺序和启动时选定的来源/target、跳过、CardRef modifier、party/enemy/ability/item settlement 和 PlayerCost；`map-ag1-source-outcome.ts` 16 行仅为不可变队列输出。执行可写 state 不跨源调度/准备共享，明确父执行索引传给 effect；不把整座服务或任意可写 context 袋传递。AG1 的 interleaved 敌我顺序和 round-end 判定未改（包括封存基准中 ability 的两处 PlayerCost 增量，不趁拆分改规则）。
- E1 `map-grouped-encounter-plan.ts` 131 行编排，actions 393、ledger 140、program 180、trace 105；仍为原 grouped 规则，详细由 0949 记录。两规则独立可调用，保留 E1 不产生 AG1 executionSequence 的原始差异。
- 补充分解共享 read-only `gameplay-b-action-preview-resolver.ts`（原 684 行函数）32 行：`gameplay-b-preview-input.ts` 523 行含原输入校验索引（实际 index 函数 363 行），Party 164 / Enemy 82 / CardRef 111 行分阶段消费具体只读 facts，`gameplay-b-action-preview-contract.ts` 106 行独立类型与错误。card catalog/source adapter 实际引用 contract，resolver 不再被其反向引用；原所有验证顺序/Party 手序/Enemy 序/CardRef 双边准备后校验不变。保留 scheduler、hand/target selection、source adapter 等为既有真正职责，不重写权重/RNG/目标选择；无额外副本。

证据：
1. 组前两文件 9/9 基准通过（组主记录）；冻结 `baseline/map-rounds.json` b179 两套实际回执，AG-1 先敌后我 HP sum16 vs E1 grouped HP sum17，原区别完整保持；未知规则/旧规则/缺失规则启动拒绝并无 Run；`map-step.test.ts` 真实物品 atomic rollback、重复确认、冷恢复亦未变。首次拆后发现 ledger 内旧 resolved.unit 变量未迁移，真实提交拒绝及 TSC 报错；修复为 explicit unit 参数，而非回退掩盖。隔离 map-step 搜索 chooses distinct / stages the last mapped 两项 2/2 passes。
2. 新增 `tests/engineering-modularization/map-ag1-phase-golden.test.ts` + `baseline/ag1-status-phases.json` 与 `baseline/ag1-card-shield-phases.json`，记录自已核对 b5e4e04b 原始 monolith 的 pre-source（git blob 84419d60ff6523bd36e37a3726bdc3b961a8d471 与 git rev-parse 一致；两个 oracle 分别独立原始录制通过，而非用改后输出生成 expected）。四个已存在著者 Map/六轮：真实 statusDamageReward（party 后 enemy，实际扣血触发 holder focus）、statusExpiryReward（ability → 后两轮自然过期得 focus）、card-modifier（两实际 party source；修正治疗 4 实际 HP）、shield（focus 成本、敌方实际攻击被盾扣减 HP 仍8）。每轮全对象 previewActions、previewEncounterCommit 连续重复一致且原 Run 不变，commit 完整 receipt/顺序/HP/资源/RNG/Status/Shield/trace/round 验证，仅 UUID 做一一身份规范化，不弱化比较。物品分支另由真实 map-step 证明 rollback/consume/replay。
3. 最终组内独立 `.test-artifacts/0948-ag1-final.log` 4 files / 13 passed，exit0，9.67s：map-step6、domain-restore3、session-bindings2、两 golden2；同规则/差异、未知规则/拒绝、重复预览无写入、刀口实际费用/伤害/奖励回执均覆盖。共享预览拆后 TSC `.test-artifacts/0948-ag1-preview-tsc.log` exit0（当时源码）；组末全局 gate 再复核。
4. 未覆盖不是已通过：不是枚举所有任意作者 Map、无限多随机/卡牌/多目标组合；本次新增 golden 不提供任意多目标/空 hand 的穷尽证明，非原生浏览器动作验收。边缘行为由既有 task 套件和组末独立 verifier 补查。
