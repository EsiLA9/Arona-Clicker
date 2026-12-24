# Task 0949 · 遭遇解析、效果推演与提交计划

状态：待验收

## 1. 任务目标与范围

拆开两套超长结算算法，使规则调整可以定位到具体阶段。

## 2. 当前实现

0948 拆出的计划仍集中大量算法。现有 gameplay-b-ag1-scheduler、hand-resolver、target-selection、map-effect-planner 及 RNG 可复用。

主责索引 0949 共 12 条。基准路径样本 `src/arona-clicker/services/map/gameplay-b-action-preview-resolver.ts`、`src/arona-clicker/services/map/gameplay-b-ag1-scheduler.ts`、`src/arona-clicker/services/map/gameplay-b-ag1-source-adapter.ts`。

## 3. 目标设计

两种算法各自按输入、目标、调度、行动、效果和结果组织明确阶段。真正同义的计算只保留一次，计划与执行边界可见。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。从长函数逐段提取纯函数，给出每步输入、输出和失败结果。保留已有读取顺序与溢出语义。避免创建可任意改写全部中间结果的上下文袋。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/map-operation-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0948，只以本项实际消费的既有成果为前置。算法迁移前保留可对照样本。没有验证的高风险分支不能用主路径通过代替。不得修改规则常量、存档协议、随机策略或移除校验以简化结构。

## 6. 验收标准

对照多目标、空手牌、局部失败、连锁效果、实际金额和随机游标。重复预览无副作用，提交一次。原超长算法已按真实阶段拆解。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 从长函数逐段提取纯函数，给出每步输入、输出和失败结果。
- [x] 对照多目标、空手牌、局部失败、连锁效果、实际金额和随机游标。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

### 第七组实施（基线 b5e4e04b）
- **E1-GROUPED-1**：原 resolveGroupedEncounterCommitPlan 约 810 行，先由 0948 提取至 861 行文件，再改为 131 行输入/阶段组装。具体 `map-grouped-encounter-trace.ts` 105 行承载同一 program visit/trace/资源条目对应；`map-grouped-encounter-ledger.ts` 140 行独立持有四余额、共同支付 preflight、扣费再加效果、敌方应答成本；`map-grouped-encounter-program.ts` 180 行独立持有 HP、locals、状态、源规划、最后 tick；`map-grouped-encounter-actions.ts` 393 行含 party、Ability/Item、actorless HP、敌方 4 个明确阶段。各阶段接收具体读写资源，而非整个阶段可任意读写所有字段的 context。保持 party 所有意图先于共同费用，费用前不得把收入计入可支付余额，Enemy 逐个判断并逐个应用；状态 tick 仍在终结判断之后，retained 状态、局部失败及安全整数判定原样。
- **AG-1**：协作者实拆原 803 行算法为 `map-ag1-encounter-plan.ts` 12 行，round-preparation 95 行（来源/预览/卡片/顺序），effect-ledger 439 行（独立 HP/余额/status/local/facts/shield/RNG 及 receipt），source-schedule 351 行（交错跳过、目标、行动/队列/卡片改写、结算），source-outcome 16 行。保留原有两次 ability PlayerCost 加法、AG-1 与 E1 排序语义，不统一不同规则。两模式共同的 preview 684 行主函数改为约 32 行组合，输入索引、party/enemy/card/contract 分片；原校验顺序及 CardRef 最终化不变。
- **正式提交前边界**：`map-encounter-commit-assembly.ts` 185 行从同一 detached plan 构造 receipt、支付后账户/HP、完成或下一 round draw、terminal result 与 slot。MapRunService 保持命令结构/step/version/draft/choiceKey 资格核验、唯一 WeakMap token 及原子 install，仍由真实 GameInstance 跨拥有者命令协调 Item 及库存；重复请求 replay 分支不规划，成功 token 仅安装一次，不提前写当前 run。无新增原始值引用环。
- **公共 effect planner**：原 1237 行文件（root 1006 嵌入 apply 519）缩至 680 行，主函数约 500、apply 约 150；新增 hit-instruction 219 行（单条指令一次选目标、按原顺序 hits/防护/减伤/shield/HP，明确 next expansion 与 hit-group），status-instructions 222 行（Apply/Remove/RemoveCategory/Consume，原排序与次序），trigger-planning 104 行（完成指令后相同 FIFO action/status 触发及 ledger），target-set 61 行（纯选择与 detached RNG next state，caller 单点采纳）；共享错误和身份 helper 36 行是叶模块（保持 MapEffectPlanError 的旧 export）。保留条件/表达式门控、访问预算、递归 forTargets 的词法 binding、简单 HP/local/fact/resource 指令调度于同一根，原因是它们互相读取同一临时执行状态，不再抽成通用上下文袋。没有更改规则常量、存档、RNG 算法、trace 顺序。
- **真实对照**：组起点已有 map-step/operation-step 原 9/9；后加入原始双模式完整冻结 receipt 样本，10/10。另 `map-effect-phases-golden.test.ts` 的两份 snapshot 通过临时复制 exact b5e4e04b 已提交的原 planner 运行写入，旧文件随即删除；新 planner 2/2 精确匹配多目标随机地址/重复攻击、shield、status apply/consume/category remove、资源 intent、访问顺序，以及真实 damage/defeat 触发。使用局部失败的 `map-grouped-phase.test.ts` 2/2：同一 frozen 0951 E1 存档重复预览无变化、同时准备两 token，安装首个后另一个 stale，余额/随机/trace 与原样本一致；后一个 Source 负资源效果失败时前一个 Source 的计划副作用不发布。AG1 两份新 frozen oracle（b5e4e04b 原始真实地图、六轮）通过，同步核对 card modifier 4HP、Shield、focus、Ability、damage/expiry triggers 及 RNG receipt；此前 4 文件 13/13。
- **最新组内定向回归**：`node node_modules/vitest/vitest.mjs run tests/engineering-modularization/{map-step,operation-step,map-effect-phases-golden,map-restore-receipt-golden,map-grouped-phase,map-ag1-phase-golden}.test.ts --maxWorkers=1 --silent --reporter=dot`，6 文件 19/19；含独立恢复验证旧 E1/E2 receipt 11 种篡改和 AG-1 v6 六项篡改。尚未逐一枚举任意用户 authored map 的组合空间，亦未做真人本机 UI 点按；组级全量回归及人工验收由本夜整合/后续处理。
