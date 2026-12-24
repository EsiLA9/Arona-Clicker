# Task 0954 · 作战阶段、决策与路线提交

状态：待处理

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

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 按核心回合、路线、干预和结果分片。
- [ ] 用 operation-step 对照正常推进、路线切换、旧计划版本和非法跨阶段动作。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
