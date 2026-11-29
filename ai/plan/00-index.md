# ai/plan — 当前计划入口

历史 Task 与阶段 Prompt 已归档至 `ai/archive/history.zip`。按 [[ai/archive/README]] 列目录或读取所需条目；归档中未完成 Task 保留归档时的原状态，不代表验收通过。

## 当前活动 Task

| Task | 状态 | 下一步 |
| --- | --- | --- |
| [[ai/plan/task-0446-workbench-pack-management-provider]] | 待验收 | R01-A · 统一工具实例及回退，已验证浏览器和试播挂载失败 |
| [[ai/plan/task-0447-map-workspace-projection]] | 待验收 | R03-A · 领域组合工作区及关系投影，已验证运行和存档行为 |
| [[ai/plan/task-0448-application-package-library]] | 待验收 | R04-A · 应用接管包库，已验证生产启动、并发失败与重载 |
| [[ai/plan/task-0449-shared-pack-configuration-session]] | 待验收 | R04-A · 两界面共用版本化配置会话，已验证确认、应用和重开 |

工程模块化首批 0446–0449 的定向回归通过 18 个文件、271 项，另独立通过两项 Story Preview 失败恢复对照。架构与文档检查通过。仓库默认 TypeScript 检查仍报告原有的 `tests/tooling/task-manager.test.ts:89` 与 ES2020 库声明不兼容。

原型调查与设计从[蓝图目录](../../docs/prototype-blueprints/README.md)、[工程模块化蓝图 V2](../../docs/prototype-blueprints/engineering-modularization/README.md)和 [[ai/guide/prototype-blueprint-workflow]] 进入。

## 已归档 Task

2026-11-29 集中归档工作区现有 13 份 Task 文档，包括 0429、0432–0434 和 0438–0445。0433 有两份不同文件，一并按原路径保留。所有正文、状态及施工记录均原样保存，后续由负责人手动恢复和重置。用 `npm run archive:docs -- list ai/plan/task-` 找到完整包内路径，再按 [[ai/archive/README]] 读取。

Tasks 0435–0437 已验收并归档。首批交付多文件来源读取、拆合和快速层级化、独立编辑器及 CLI。最终回归 9 文件、40 项通过。现行入口见 [包 I/O 与定义来源层](../../docs/docs-830/02-data-and-state/package-io-and-source-layers.md) 和 [独立工具与 CLI](../../docs/docs-830/07-tooling/datapack-editor-and-schema.md)。归档原文按 Task 文件名读取。

Task 0431 已统一目录位置、路径与实体操作，覆盖三个生产 Explorer 和 Story 管理中的目录树。实施与验收见归档条目 `ai/plan/task-0431-editor-explorer-placement-actions.md`。

Task 0430 已完成 Datapacks、Storys、IAS 的公共 Explorer 迁移与实例聚焦接线。实施与验收记录见归档条目 `ai/plan/task-0430-advanced-editor-explorer-unification.md`。

本次集中归档包括 Task 0369、0371、0373、0374、0383–0386、0421–0427、已先行归档的 0428，以及 `upper-chat-tasks/` 中的总体合同和施工原文。Workbench 收敛按既定顺序完成；Task 0383–0385、0369、0371、0373、0374 归档时仍含待验收/待复测事项，保持原状态冻结，之后如需恢复，应先从归档读取并复核当前源码。

## 仍保留的调查和设计资料

- 跨 Init 状态 Affector 调查与批量 Init 范围设计已随对应 Task 历史归档至 `ai/archive/history.zip`。
- [[ai/plan/report-engine-performance-2026-11-12|引擎性能报告]]。
- `report-advanced-editor-framework-roadmap-baseline.md` 已随 Workbench 历史归档。
