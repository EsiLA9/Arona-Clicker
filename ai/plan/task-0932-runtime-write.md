# Task 0932 · 状态写入、命令提交与回执

状态：待处理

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

待施工。
