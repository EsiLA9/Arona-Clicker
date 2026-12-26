# ai/guide/conventions/testing — 测试约定

> 本文回答：如何为引擎、数据服务、产品 Runtime 和 UI 的行为变更选择测试入口。

## 组织方式

- `tests/engine/`：Engine 机制、Runtime 装配和领域协作测试。
- `tests/data/`：Datapack、Registry、包管理、资产和持久化测试。
- `tests/ui/`：组件、Controller、UIContext 与 DOM 可见行为测试。
- `tests/{engine,data,ui}/<domain>/`：先按测试层，再按领域归档；常见领域包括 `story/`、`gameplay-b/`、`area-map/`、`character/` 与 `runtime-content/`。
- `tests/engineering-modularization/current-{schema,project-layout}.test.ts`：现行 JSON 结构与 CLI/布局。

测试目录按测试主体大类组织，并不保证与每个源码文件一对一。跨层行为可在适当目录中用集成测试验证。

## 验证与审查分级

- **已有控件的局部样式或文案**：核对选择器、使用处和差异。涉及交互或跨区域布局时按实际影响扩大检查。
- **普通变更**：按受影响行为选定向检查。影响广泛、定向验证不足、阶段验收或用户要求时运行全量测试。
- **重要结构调整**：新增核心系统、改变依赖、状态归属、写入口、跨模块契约或关键生命周期时，优先构造行为与边界测试，严格审查设计、调用方和契约。仅讨论时说明验证方案。
- **已报告缺陷**：优先最小复现和回归测试，核对根因与相邻行为。视觉或交互问题难以自动化时，给出复现步骤、修复前后证据及未自动化原因。
- **浏览器验收**：用户要求时执行。操作、遮挡、滚动等关键结果无法通过代码和已有检查判断时，走查对应场景。

用户指定的检查和专项规范的验收要求优先于上述默认分级。

## 命令与证据

- `npm test` 执行 Vitest 一次性全量测试；完整输出写入 `.test-artifacts/latest.log`，精简计数、未归类数量与失败文件写入 `.test-artifacts/latest-summary.json`，两者每次运行覆盖更新。读取结果先看摘要，需要定位时再查完整日志。
- 引擎历史回归资产须在干净检出与 Git 跟踪、Vitest 发现及实际执行对账。在干净检出中用 `npm run check:regression-assets` 核对跟踪与发现，用 `npm run check:regression-assets -- --run` 核对实际执行。清单见 `.test-artifacts/regression-assets-*/inventory.json`。本地未入库或未执行的测试不算正式覆盖。
- 默认最多并行两个测试 worker。DOM 测试达到堆阈值时，在用例收尾后让出一个事件循环再回收内存。诊断单个文件时可以用 `npm test -- <文件> --maxWorkers=1 --reporter=verbose`。日志记录 Node 堆耗尽时，即使 Vitest 未能输出正式用例计数，摘要也会保留该信号。
- 测试需要连续替换完整 DOM 时，在切换之间用 Node 的 `setImmediate()` 让出事件循环。原有行为断言应保留，高耗时用例单独设置超时。
- 文档变化运行 `npm run check:docs` 和 `git diff --check`。若已有错误，对比变更前后明细，分别报告新增和遗留问题。
- 机制修改按上述分级选择验证；报告结果时区分已运行与未运行，不把未验证写成通过。
- Schema 源类型变化另按 [[ai/guide/conventions/schema-sync]] 执行同步与校验。
