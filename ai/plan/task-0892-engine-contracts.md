# Task 0892 · Engine 协议与工厂的反向引用

状态：待处理

## 1. 任务目标与范围

让一个新表达式数据类型的定义无需反向载入实现它的工厂。

## 2. 当前实现

engine/contracts、types、def-factory、core 之间存在包含 expression、affector、witness 与聚合入口的混合环。

主责索引 0892 共 53 条。基准路径样本 `src/engine/contracts/affector.ts`、`src/engine/contracts/chat-flow.ts`、`src/engine/contracts/chat-presentation.ts`。

## 3. 目标设计

最小表达式与效果数据结构可脱离工厂和求值器使用。契约与构造函数各有明确来源，内部不经 index 回到自身实现。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。从 0889 的 Engine SCC 生成边表，追最短回路。优先替换内部聚合导入，按实际共用含义下沉值形状或窄读取契约。核对外部导出、类型推导与声明生成。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/architecture-foundation/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0891，只以本项实际消费的既有成果为前置。沿用 scripts/check-architecture-boundaries.mjs 的已有保护，基础层不依赖产品实现。不得通过忽略内部引用或清空既有基线使检查通过。

## 6. 验收标准

列出实消的回路及剩余边。构造器默认值、事件形状、公共类型导入和 Schema 一致。无为降指标增加的大型 types 聚合文件。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 从 0889 的 Engine SCC 生成边表，追最短回路。
- [ ] 列出实消的回路及剩余边。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
