# Task 0889 · 全仓 TS 清单、依赖基线与可复跑审计

状态：待验收

## 1. 任务目标与范围

把网页的单次报告转成可以对照两个提交、定位真实依赖边的仓库能力。

## 2. 当前实现

现有 check:architecture 检查部分目录边界。d645bce8 有 1175 条主责记录，原始图只覆盖 src 非声明文件。

本项按跨文件调用链或大文件内部职责分片，与路径主责清单交叉核对。

## 3. 目标设计

建立一个基于仓库 TypeScript 配置的可复跑结构审计入口。输出每文件行数、函数与类规模、直接扇入扇出、值与混合 SCC、跨层边、整对象转交线索和可定位的环路径。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。扩展既有检查脚本或其配套模块。按真实解析区分 type、混合导入、重导出、别名、动态加载、未解析和外部依赖。导出机器可比数据与简短 Markdown，保存基准版本、样本、统计定义和排除理由。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/architecture-foundation/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。以工作树和原始审计为起点。沿用 scripts/check-architecture-boundaries.mjs 的已有保护，基础层不依赖产品实现。不得通过忽略内部引用或清空既有基线使检查通过。

## 6. 验收标准

基准能定位两条值环、最大 UI 与 Engine 混合环及十个大文件。测试别名、目录入口、同名文件、纯类型回路和非环高扇入。记录与 917 文件口径的差额。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 扩展既有检查脚本或其配套模块。
- [x] 基准能定位两条值环、最大 UI 与 Engine 混合环及十个大文件。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

已完成独立复算与工具接线，待负责人验收。

- 新入口 npm run report:architecture；scripts/architecture-atlas.mjs 负责 CLI 和对比报告，scripts/architecture/atlas.mjs 负责 TS 解析、AST 尺度、依赖身份、SCC 与可定位环证据。既有计数工具保留为简单统计入口，不再作为架构审计权威。该工具只读源码，不持有产品状态、也不依赖任何产品实现。
- 隔离快照 b1796308daea81670ababd5aca2b7be8748257f6 复算：全仓 1175 TS，src 917 非声明，完整产品 21 个静态混合 SCC，其中 UI 102/Engine 32；值环 2。可定位 UI app-shell → game-page-renderers → controller-actions-next-area → app-shell 与 Engine game-num-build ↔ game-num-tag。十个物理行最大文件及全量机器数据保存在 [[ai/initiatives/architecture-foundation/baseline/README|基准与复跑说明]]。同一 917 口径零差额；声明、测试、原型及工具另分图，不冒充产品。
- 基准 npm run check:docs 实际为 193 条 R3 已有错误（docs 142、ui-style 51），逐条保存，未宣称通过。
- npm test -- tests/tooling/architecture-atlas.test.ts --maxWorkers=1：1 文件 3 用例通过。覆盖 alias、目录入口、同名文件、类型/混合/动态、资源/声明、纯类型环、高扇入非环、值环与跨层阻断。
- 未验项：静态整对象传递只作为候选，未逐一作语义判定；动态计算路径只能原样指示；非 TS 产品源码不进入 TS SCC。行为顺序、运行时副作用由后续模块测试负责。
