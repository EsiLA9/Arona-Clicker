# Task 0951 · 回执校验阶段与独立复核

状态：待验收

## 1. 任务目标与范围

让每类回执异常可以单独验证并被定位到具体规则。

## 2. 当前实现

map-effect-receipt-validator.ts 对外入口 validateMapEffectCommitReceipt，内部包括 validateE2PlanReplay、validateStateTrace 与 validateResourceProjection。

主责索引 0951 共 1 条。基准路径样本 `src/arona-clicker/services/map/map-effect-receipt-validator.ts`。

## 3. 目标设计

公共入口按依赖顺序组合结构、归属、轨迹、金额和规划复核。每个阶段独立验证，返回既有结果。对外不暴露验证中的可变半成品。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。先建立合法和单字段损坏用例，再切分各阶段。只共享无歧义的基础类型和纯函数，避免同一业务错误同时被生成与验证接受。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/map-operation-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0950，只以本项实际消费的既有成果为前置。算法迁移前保留可对照样本。没有验证的高风险分支不能用主路径通过代替。不得修改规则常量、存档协议、随机策略或移除校验以简化结构。

## 6. 验收标准

验证合法样本与逐项异常的判定、首错误位置、资源投影和状态轨迹。证明破坏一个不变量仍被拒绝，旧入口和恢复消费者一致。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 先建立合法和单字段损坏用例，再切分各阶段。
- [x] 验证合法样本与逐项异常的判定、首错误位置、资源投影和状态轨迹。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

- 对外真实入口 validateMapEffectCommitReceipt 保持原参数/返回/首错误顺序，src/arona-clicker/services/map/map-effect-receipt-validator.ts 由 1705 行变 157 行，仅协调 structure/Owner/header、判定顺序及归并原 diagnostics。下游阶段：map-effect-receipt-common（无歧义 shape/声明 rule 索引与基础类型）；sources（source/target/卡候选合法及 settlement shape）；e2（批次数量、target order、status apply evidence；现有 supplemental reverse-from-trusted-current replay）；state（完整声明 visit walk、guard/Counter/Flag/前后轨迹与 planned locals）；resource（费用、折扣、按账号跨源前后链、可信当前投影）；hp（HP cap、范围与当前/历史终态）。最大阶段 <366 行。没有 stage half-product 的公共可变 owner。
- 保留原独立证据：批次 hit count/顺序、声明源资格、guard 结果/reads、资源成本与收益、活跃/关闭状态范围均由各自规则校验，不能调用生产 planner 替代。现有 validateE2PlanReplay 的 planMapEffectSource 仅原本已经存在的补充一致性检查（可信 live checkpoint 回溯再比较），关闭遭遇无可信敌方 HP 不擅自声称可以完全重放；原有结构/边界投影继续校验。没有新加 planner 依赖或删去任何独立检查。AG1 历史 scheduler 仍是 0950 单独路径。
- 冻结 E1/E2 样本由施工前实际引擎提交（baseline/0951-e1-receipt.json）。11 个单字段损坏：Owner version、scope、visit count、visit path、伤害 amount、HP reverse chain、repeat count、Counter、Flag、资源成本、guard branch。每项用原 validator 的完整有序 errors 对照并通过实际 MapRun.prepareRestoreSnapshot（两镜像同字段变化，不仅测镜像不符）拒绝；合法样本也完全按原判定接受。真实 cold/warm 下一步、stale plan、缺失定义与旧局不覆盖同时对照。最终 map-restore-receipt-golden 3/3，加入原四套回归共 5 文件 25/25。组级 tsc/架构最终验收待父任务。
