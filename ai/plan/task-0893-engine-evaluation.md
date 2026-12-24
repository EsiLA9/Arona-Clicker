# Task 0893 · 表达式、Extra 与读取依赖分层

状态：待验收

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

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 按 0892 后剩余 SCC 定位反向引用。
- [x] 同一表达式在条件、增量更新与完整计算中结论一致。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

已完成读取链分层，并增加独立窄端口回归。

- ValueSystem 和 ConditionSystem 已直接消费 contracts/expression、contracts/extra 与 Extra 数值读取叶子，不再 import types 或 extra/index。原数字读端口 ReadResourceAmount、ValueEvaluationContext、ConditionEvaluationContext 与资源索引继续复用，值求值与条件评估不创建 GameNumSystem。GameNumEvalDeps 只接收 ValueExpressionReader.evaluate；GameNumSystem 仍负责节点缓存、失效和运行投影，计算器不自行构图。现行仓库中的 FuncletExecutor 调用语义不调整，仅改为契约直达；本片没有扩展 Funclet 行为。
- extra-navigation 是纯路径解析与 getAtPath 拥有者，只依赖基础类型/守卫；extra-path 写入和删除复用它，并仍兼容导出 parse/get。extra-read 不经写入构造模块；extra-merge 按原顺序使用同一读路径和写能力。extra-construct/core/validate 改为契约直接导入。extra/index 保留外部公共出口，不再被内层条件/数值读引用。原 stat-dsl 已经只依赖 stats 契约，保留现状；原 tag-effect 仅持路由算法，新契约路径见 0892。resource-readers 持有原有带计数的订阅表，通配符定义下沉而非复制，保留来源计数与解除挂靠校验。
- ConditionDepIndex 仍拥有依赖注册与释放，按 event 精确/宽匹配；Extra 前缀判断复用纯 navigation helper，消除 string 强制转 string[] 的伪类型。对原先保守的文本前缀（含同前缀兄弟）保持完全等效，不在架构迁移中收窄行为。状态写入、注册的实际时机及失效所有者不变。
- 独立 tests/engine/expression/read-evaluation.test.ts：两层 Extra merge 保留兄弟节点，处理缺失、非法路径；条件/值/纯 GameNum 结果一致；统计读取 null→0；父路径失效命中，注销后不命中；数字缓存由宿主置脏后增量与强制全量一致。已有 game-num-invalidation 对真实 GameInstance 资源写入与增量重算验证，engine-witness 对读取次数与短路语义验证。
- 前后命令与结果见 0892 记录：4 files / 21 tests → 5 files / 23 tests 通过。npx --no-install tsc --noEmit、既有 architecture 检查均通过。0889 复算 Engine 最大 SCC 从 32 降至仅剩 3 文件 GameNum 宿主组，具体边表见 .test-artifacts/0892-0893-engine-scc.json；0891 正在接管该组，非本片顺带改动。最终全量构建、Schema 复查与系统调用链验收留组末。
