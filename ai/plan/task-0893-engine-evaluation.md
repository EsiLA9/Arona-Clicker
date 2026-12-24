# Task 0893 · 表达式、Extra 与读取依赖分层

状态：待处理

## 1. 任务目标与范围

让仅读取资源或评估条件的模块可以不创建整套数值系统。

## 2. 当前实现

expression/value-system、condition-system、game-num-eval 与 extra 下读、构造、合并和验证处于相邻链路。

主责索引 0893 共 15 条。基准路径样本 `src/engine/expression/condition-deps.ts`、`src/engine/expression/condition-system.ts`、`src/engine/expression/funclet-executor.ts`。

## 3. 目标设计

把表达式描述、环境读取、求值、依赖报告和 Extra 路径操作分开。只读消费者不需要构造器、写端口或完整运行对象。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。按 0892 后剩余 SCC 定位反向引用。复用 evaluation-context 与 resource-readers，提取共享的纯路径和依赖处理。缩小隐式运行依赖。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/architecture-foundation/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0892，只以本项实际消费的既有成果为前置。沿用 scripts/check-architecture-boundaries.mjs 的已有保护，基础层不依赖产品实现。不得通过忽略内部引用或清空既有基线使检查通过。

## 6. 验收标准

同一表达式在条件、增量更新与完整计算中结论一致。覆盖缺字段、嵌套 Extra、合并顺序、统计读取和失效重算。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 按 0892 后剩余 SCC 定位反向引用。
- [ ] 同一表达式在条件、增量更新与完整计算中结论一致。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
