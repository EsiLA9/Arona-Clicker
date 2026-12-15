# Initiative 与原型设计

Initiative 记录一项持续推进的工作为什么开始、希望谁最终能做什么，以及怎样判断达到了目的。玩法原型、作者体验、架构调查和工程重构共用此入口。

| Initiative | 入口 |
| --- | --- |
| 引擎修复、内容管线与运行接口成熟化及性能提升 | [目标、接口与交付顺序](engine-pipeline/README.md) |
| 前端服务整改、编辑工作台与玩家反馈 | [目标、接口与交付顺序](frontend-services/README.md) |
| 模块与文件关系、运行效率及职责统一性审查 | [范围、分工与判据](module-health/README.md) |
| 高级编辑器实体分区与逐类编辑 | [类型归属、交互和交付顺序](workbench-entities/README.md) |
| 游戏内数据包管理与验收 | [工作目标和结项依据](game-package-pipeline/README.md) |
| 作者数据包工程化与内容组织 | [原型和当前讨论](authoring-package/README.md) |
| 高级编辑器工作台的跨项目学习 | [Luna 调查安排与结项依据](advanced-editor-framework-learning/README.md) |

每个 Initiative 用 `README.md` 保存设计，用 `initiative.json` 登记标题、状态和正式 Task ID。设计中的 Slice 可以继续讨论、合并或放弃。方向明确并获得交接授权后，才把独立成果写成 Task。任务间的先后和相互引用写在正文。

想知道当前公开焦点、全部 Initiative 或未归组 Task，运行 `npm run task -- overview`。`focus.json` 表达所选工作语境，讨论、查看和创建都不改变它。旧原型材料暂存于 `ai/initiatives/temp/`，供负责人定向审阅。

[Agent 协作与管理命令](../guide/task-workflow.md) · [GALHCG Work Monitor 文件合同](../guide/galhcg-work-monitor.md)
