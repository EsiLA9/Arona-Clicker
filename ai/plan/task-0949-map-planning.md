# Task 0949 · 遭遇解析、效果推演与提交计划

状态：待处理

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

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 从长函数逐段提取纯函数，给出每步输入、输出和失败结果。
- [ ] 对照多目标、空手牌、局部失败、连锁效果、实际金额和随机游标。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
