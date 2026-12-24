# Task 0953 · 作战内容、准入与准备

状态：待处理

## 1. 任务目标与范围

分离作战创建前的各类事实查询与实际创建动作。

## 2. 当前实现

operation-entry-service、participant-admission、plan-preparation、registry-operation-content-resolver 与 OperationRuntimeService.createRun 共同建立作战。

主责索引 0953 共 21 条。基准路径样本 `src/arona-clicker/contracts/operation/operation-action.ts`、`src/arona-clicker/contracts/operation/operation-beat.ts`、`src/arona-clicker/contracts/operation/operation-content-resolver.ts`。

## 3. 目标设计

内容验证、角色事实、准入和初始计划各只读必要数据。创建运行仅接收已经确认的输入，并由运行服务统一认领。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。沿真实入口追踪候选、阵容、内容规则和准备结果。抽离重复解析，保留拒绝原因及预览限制。区分静态定义检查和当前状态检查。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/map-operation-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0952，只以本项实际消费的既有成果为前置。算法迁移前保留可对照样本。没有验证的高风险分支不能用主路径通过代替。不得修改规则常量、存档协议、随机策略或移除校验以简化结构。

## 6. 验收标准

有效队伍、缺少角色、非法组合、内容错误与重复进入分别覆盖。失败不创建运行，成功计划和原先一致。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 沿真实入口追踪候选、阵容、内容规则和准备结果。
- [ ] 有效队伍、缺少角色、非法组合、内容错误与重复进入分别覆盖。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
