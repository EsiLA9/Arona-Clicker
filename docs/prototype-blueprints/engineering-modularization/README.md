# AronaClicker 全工程模块化与服务重整蓝图

2026-11-29 · V2 设计评审。全工程模块化是当前工程优先主线。既有产品建设按实际使用接口改接，历史 Task 结项不构成开工前置。各施工切片按本次确认的范围推进。

| 读者要做的事 | 入口 |
| --- | --- |
| 判断调查是否成立，决定要迁出的职责及最终边界 | [现状核实、职责地图与目标架构](01-architecture.md) |
| 在现有工作台打开资源、切换工具、恢复草稿并保存 | [Workbench、玩家界面与作者工具](02-workbench.md) |
| 拆解 Story Controller 和 World Editor 的内部会话、编辑命令与区域交互 | [Story 与 World 编辑器内部构造](06-editor-internals.md) |
| 从真实文件找到声明，编辑、检查、构建、应用或恢复 | [Content、Authoring 与 Runtime 应用](03-content-authoring.md) |
| 装配游戏，将玩家操作路由给领域并安全写入状态 | [Runtime、玩法与状态提交](04-runtime-domains.md) |
| 决定先做什么，编写和分派后续 Task | [Staged Roadmap 与施工规格目录](05-staged-roadmap.md) |

第一条作者侧交付将现有数据包管理接入同一实例管理器，同时迁出元信息保存、三栏视图和选择状态。用两个不同来源下的同一资源、工具切换前后的标签/滚动，以及从 Story 预览切换失败的恢复检查 Provider 边界。Settings 与 Workbench 通过配置会话使用同一启用草案。World、Story 和 Story Directory 按各自直接的生命周期与来源端口迁接。见 [R01 与 R02](05-staged-roadmap.md)。

独立于作者 UI 的第一个运行侧样本是 Map 工作区的现有回合预览及提交。先迁只读投影，再迁调用路由和跨所有者协调。以存档恢复、重复请求及道具结算为验收依据。现有存档、命令返回和随机推进按原行为对照。见 [Map 构造](04-runtime-domains.md)。

本目录补充[原型规格总入口](../README.md)和 [M01–M14 路线](../AC-module-blueprints-v3/15-roadmap.md)的施工架构。现行机制见 [docs-830](../../docs-830/00-INDEX.md)。评审时区分首个样本、模块迁移及旧职责退出，按 [Task 工作流](../../../ai/guide/task-workflow.md)建立独立施工规格。
