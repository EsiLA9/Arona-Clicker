# Task 0932 · 状态写入、命令提交与回执

状态：待验收

## 1. 任务目标与范围

维持所有业务修改的唯一提交点和既有事件次序。

## 2. 当前实现

command-commit、game-write-gate、state-mutation-service、command-state-draft、runtime-effect-reactor 和 step-retry 决定正式写入与观察。

主责索引 0932 共 22 条。基准路径样本 `src/arona-clicker/contracts/runtime/step-retry.ts`、`src/arona-clicker/runtime/command-commit.ts`、`src/arona-clicker/runtime/game-write-gate.ts`。关联验证样本 `tests/engineering-modularization/command-affector-integration.test.ts`、`tests/engineering-modularization/command-commit.test.ts`。

## 3. 目标设计

提交顺序可追踪，领域只交变更计划或使用授权写口。事件回调、回执与重试不拥有第二套状态。明确全局、世界快照与当前轮次归属。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。用一次成功、一次拒绝和一次中途失败画清准备、提交、通知、恢复边界。收拢重复写门禁、撤销和观察规则。核实资源余额、标签和来源注销。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/runtime-composition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0931，只以本项实际消费的既有成果为前置。保持序列化格式、已采用内容身份、交易顺序、正式写入与可恢复语义。隔离测试存储。禁止为降低扇出改用万能依赖容器。

## 6. 验收标准

command-commit、command-notifications、runtime-commit-observation、step-retry 证明顺序、幂等和已提交事实不回滚。没有新增直接状态写入。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 用一次成功、一次拒绝和一次中途失败画清准备、提交、通知、恢复边界。
- [ ] command-commit、command-notifications、runtime-commit-observation、step-retry 证明顺序、幂等和已提交事实不回滚。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

- 真实 CommandCommit.execute 仍独占顺序：write gate -> event batch -> participants draft -> domain decide / owner preflight -> ordered install -> advance revision / receipt notifying -> witness committed -> publishCommittedObservations -> receipt complete。command-delivery 只处理已提交的观察回调警告，不得触及写口；准备拒绝 reverse discard + derived projection repair，安装故障或回滚失败 quarantine；不增加第二份业务状态、回执或重试机制。
- StateMutationService 的 published/draft 归 CommandStateOwner，保留原 root identity、copy-on-touch、安装与清理，授权入口仍先 assertWrite。StateMutationService 仅保留 domain 写法与 getter；与 0936 的区域入场受 CommandPreparation 约束、0937 的 shop writer 合同及 0938 装备纯计划兼容。GameWriteGate、step-retry、progress-owner、tag residue、command effect reactor 已有独立职责，不为减少 LOC 重建。
- 实测 command-commit 3/3、command-notifications 7/7、runtime-commit-observation 1/1、step-retry 1/1、command-affector-integration 1/1；观察故障、拒绝、中途 required-affector failure 与旧实例写门禁均经过真实业务测试，聚合共 70/70。
