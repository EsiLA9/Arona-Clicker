# 05-conventions/testing — 测试约定

> 本文回答：如何为引擎、数据服务、产品 Runtime 和 UI 的行为变更选择测试入口。

## 组织方式

- `tests/engine/`：Engine 机制、Runtime 装配和领域协作测试。
- `tests/data/`：Datapack、Registry、包管理、资产和持久化测试。
- `tests/ui/`：组件、Controller、UIContext 与 DOM 可见行为测试。
- `tests/{engine,data,ui}/<domain>/`：先按测试层，再按领域归档；常见领域包括 `story/`、`gameplay-b/`、`area-map/`、`character/` 与 `runtime-content/`。
- `tests/engineering-modularization/current-{schema,project-layout}.test.ts`：现行 JSON 结构与 CLI/布局。

测试目录按测试主体大类组织，并不保证与每个源码文件一对一。跨层行为可在适当目录中用集成测试验证。

## 验证与审查分级

- **局部样式与文案**：已有控件的字号、间距、颜色、边框等局部调整，查看相关选择器、直接使用处和差异即可收尾。相同流程适用于局部外观问题。默认略过测试、浏览器验收、截图、Task 和独立验收记录。
- **其他普通小需求**：局部 UI 行为、Datapack 内容及边界清晰的机制调整，直接实施，按影响选择必要检查。
- **重要系统结构设计**：新增核心子系统、改变模块依赖 / 状态归属 / 写入口、跨模块契约或关键生命周期时，优先构造关键行为与边界测试，核对设计、调用方和受影响契约，并严格审查。仅讨论设计尚未施工时记录测试方案，不预建占位测试。
- **已报告 bug**：优先建立最小复现与回归测试，核对根因、修复结果和直接受影响行为。难以自动化的视觉 / 交互问题可用明确的复现步骤和修复前后验收证据；说明未补自动化测试的原因，不为形式完整搭建额外测试设施。
- 全量测试或扩大审查范围仅在影响广泛、定向验证不足或用户明确要求时执行。任务负责人按实际影响选择验证强度，不因文件数量、出现“机制”字样或模板默认项自动升级。
- 架构边界、状态写入口、Schema 生成与禁改目录等工程护栏仍按 `AGENTS.md` 路由的对应规范执行；降低流程强度不改变这些约束。

用户明确要求浏览器验收，或关键结果涉及可操作性、跨区域遮挡、滚动机制等问题且从代码与已有检查无法判断时，走查相应场景即可。

## 命令与证据

- `npm test` 执行 Vitest 一次性全量测试；完整输出写入 `.test-artifacts/latest.log`，精简计数、未归类数量与失败文件写入 `.test-artifacts/latest-summary.json`，两者每次运行覆盖更新。读取结果先看摘要，需要定位时再查完整日志。
- 引擎历史回归资产须在干净检出与 Git 跟踪、Vitest 发现及实际执行对账。在干净检出中用 `npm run check:regression-assets` 核对跟踪与发现，用 `npm run check:regression-assets -- --run` 核对实际执行。清单见 `.test-artifacts/regression-assets-*/inventory.json`。本地未入库或未执行的测试不算正式覆盖。
- 默认最多并行两个测试 worker。DOM 测试达到堆阈值时，在用例收尾后让出一个事件循环再回收内存。诊断单个文件时可以用 `npm test -- <文件> --maxWorkers=1 --reporter=verbose`。日志记录 Node 堆耗尽时，即使 Vitest 未能输出正式用例计数，摘要也会保留该信号。
- 测试需要连续替换完整 DOM 时，在切换之间用 Node 的 `setImmediate()` 让出事件循环。原有行为断言应保留，高耗时用例单独设置超时。
- 文档变化运行 `npm run check:docs`；涉及文件还应核对差异空白。
- 机制修改按上述分级选择验证；报告结果时区分已运行与未运行，不把未验证写成通过。
- Schema 源类型变化另按 [[ai/guide/conventions/schema-sync]] 执行同步与校验。
