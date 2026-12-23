# Initiative 与原型设计

Initiative 记录一项持续推进的工作为什么开始、希望谁最终能做什么，以及怎样判断达到了目的。玩法原型、作者体验、架构调查和工程重构共用此入口。

[玩法闭环 · 总裁定与批次](gameplay-loop.md) · [Dot 首批施工交接](gameplay-handoff.md)

[2026-12-18 阶段归档与遗留验收](../archive/README.md)

| Initiative | 入口 |
| --- | --- |
| AronaClicker · 经典三栏聊天流与世界线星图 Demo | [第四阶段 0771–0776](game-playable-ui/phase-4.md) · [第三阶段 0764–0770](game-playable-ui/phase-3.md) · [前两阶段](game-playable-ui/README.md) |
| Theme 换代复审 | [15 项施工顺序与验收边界](theme-foundation/README.md#复审后的施工顺序) |
| Theme I · 颜色本体与缺色回退 | [设计与交付](theme-foundation/README.md) |
| Theme II · 自动配色与可视性辅助 | [设计与交付](theme-derivation/README.md) |
| Theme III · 表面、图层与 DOM 输出 | [设计与交付](theme-surfaces/README.md) |
| Theme IV · 游戏双管线与首次对照 | [设计与交付](theme-switch/README.md) |
| Theme V · 现有主题转写与手动验收 | [设计与交付](theme-proof/README.md) |
| Theme VI · 控件树、主题传播与 CSS 绘制 | [设计与交付](theme-controls/README.md) |
| Theme VII · 控件视觉所有权与 CSS 边界 | [实测、裁定与施工顺序](theme-ownership/README.md) |
| 调试、容错与诊断五组接力 | [施工次序、接口归属与单份派发](author-support.md) |
| 高级编辑器无浏览器调试与隔离复现 | [范围与任务](author-debug/README.md) |
| 高级编辑器局部容错与安全恢复 | [范围与任务](author-resilience/README.md) |
| 高级编辑器统一诊断与问题定位 | [范围与任务](author-diagnostics/README.md) |
| 编辑器日志与诊断包导出 | [范围与任务](author-support-bundle/README.md) |
| 编辑器故障注入与恢复回归 | [范围与任务](author-failure-tests/README.md) |
| Gallery 多工作区与跨资源实例实验 | [七组入口、实例与交付顺序](gallery-workspaces/README.md) |
| 高级编辑器可复用组件原型与统一视觉语言 | [原型范围与顺序](authoring-components/README.md) · [Astra 单份交接](authoring-components/handoff.md) |
| 高级编辑器实体正文与检查器统一设计 | [两栏范围、设计任务与人工审阅点](entity-ui-design/README.md) |
| GALHCG 审阅整改与高级编辑器服务交接 | [审阅裁定与施工顺序](atlas-review/README.md) |
| 阶段验收与文档归档 | [Luna 分组与交接](stage-review/README.md) |
| 高级编辑器统一内容寻址、三版本选择与引擎预备 | [服务边界与任务](editor-content-versions/README.md) |
| 作者工作文件与正式采用 | [范围与任务](author-adoption-workflow/README.md) |
| 作者原文、无源分册与普通定义预设 | [范围与任务](author-output/README.md) |
| 世界轮次、资源经济与离线结算 | [范围与任务](world-economy/README.md) |
| 角色全局统计与设施 Manager 退出 | [范围与任务](character-progress/README.md) |
| 统一星图、AreaMap 美术与区域剧情 | [范围与任务](places-atlas/README.md) |
| 玩家刷新、异构样包与玩法验收 | [范围与任务](gameplay-proof/README.md) |
| 引擎修复、内容管线与运行接口成熟化及性能提升 | [目标、接口与交付顺序](engine-pipeline/README.md) |
| 前端服务整改、编辑工作台与玩家反馈 | [目标、接口与交付顺序](frontend-services/README.md) |
| 高级编辑器实体分区与逐类编辑 | [类型归属、交互和交付顺序](workbench-entities/README.md) |
| 游戏内数据包管理与验收 | [工作目标和结项依据](game-package-pipeline/README.md) |
| 高级编辑器工作台的跨项目学习 | [Luna 调查安排与结项依据](advanced-editor-framework-learning/README.md) |

每个 Initiative 用 `README.md` 保存设计，用 `initiative.json` 登记标题、状态和正式 Task ID。设计中的 Slice 可以继续讨论、合并或放弃。方向明确并获得交接授权后，才把独立成果写成 Task。任务间的先后和相互引用写在正文。

想知道当前公开焦点、全部 Initiative 或未归组 Task，运行 `npm run task -- overview`。`focus.json` 表达所选工作语境，讨论、查看和创建都不改变它。旧原型材料暂存于 `ai/initiatives/temp/`，供负责人定向审阅。

[Agent 协作与管理命令](../guide/task-workflow.md) · [GALHCG Work Monitor 文件合同](../guide/galhcg-work-monitor.md)
