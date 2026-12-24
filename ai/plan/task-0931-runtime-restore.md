# Task 0931 · 存档编解码、检查点与恢复

状态：待处理

## 1. 任务目标与范围

使存档检查、恢复准备和正式接管可以分别验证。

## 2. 当前实现

prepareCurrentRestore、restore-plan、current-save-codec、runtime-checkpoint-domains、session-restore-bindings 和 saved-progress-summary 横跨读取到恢复。

主责索引 0931 共 21 条。基准路径样本 `src/arona-clicker/contracts/runtime/save-checkpoint.ts`、`src/arona-clicker/contracts/runtime/save-codec.ts`、`src/arona-clicker/contracts/runtime/save-data.ts`。关联验证样本 `tests/engineering-modularization/boot-v4-recovery.test.ts`、`tests/engineering-modularization/engine-0567-checkpoint.test.ts`。

## 3. 目标设计

编解码与结构校验供纯读取，恢复计划验证后统一应用。角色、世界、剧情和资源绑定由各域明确交付。摘要接口不能启动恢复。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。给正常、缺失、损坏和不匹配样本建立对照。按阶段迁出恢复准备与重建，复用唯一进度槽和旧有错误类型。隔离 UI 表现恢复与正式事实。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/runtime-composition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0930，只以本项实际消费的既有成果为前置。保持序列化格式、已采用内容身份、交易顺序、正式写入与可恢复语义。隔离测试存储。禁止为降低扇出改用万能依赖容器。

## 6. 验收标准

engine-0567 系列、boot-v4-recovery 和相应恢复回归通过。失败不部分覆盖现场，连续保存读取后进度、钱包与绑定一致。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 给正常、缺失、损坏和不匹配样本建立对照。
- [ ] engine-0567 系列、boot-v4-recovery 和相应恢复回归通过。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
