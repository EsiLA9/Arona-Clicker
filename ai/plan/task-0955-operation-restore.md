# Task 0955 · 作战恢复校验与只读表现

状态：待处理

## 1. 任务目标与范围

让恢复校验与显示投影分别服务可靠性和表现，避免读取即写入。

## 2. 当前实现

OperationRuntimeService.validateRestoredRun 约 269 行，与 operation-save、operation-observation 和 operation-view-projector 消费相邻结构。

主责索引 0955 共 6 条。基准路径样本 `src/arona-clicker/contracts/operation/operation-observation.ts`、`src/arona-clicker/contracts/operation/operation-save.ts`、`src/arona-clicker/services/operation/operation-observation.ts`。关联验证样本 `tests/engineering-modularization/operation-step.test.ts`。

## 3. 目标设计

恢复验证分离结构、引用、阶段和跨字段不变量。只读展示从有效运行投影，不在查询中纠正或推进状态。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。迁出独立校验阶段，复用明确数据形状。按不同中间阶段保存并恢复，接回正式安装流程。复核运行服务仅保留状态转移与协调职责。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/map-operation-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0954，只以本项实际消费的既有成果为前置。算法迁移前保留可对照样本。没有验证的高风险分支不能用主路径通过代替。不得修改规则常量、存档协议、随机策略或移除校验以简化结构。

## 6. 验收标准

损坏存档、缺定义、旧版本计划拒绝与正常保存恢复均可验证。预览与实际结果一致，查询不消费随机源或写进度。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 迁出独立校验阶段，复用明确数据形状。
- [ ] 损坏存档、缺定义、旧版本计划拒绝与正常保存恢复均可验证。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
