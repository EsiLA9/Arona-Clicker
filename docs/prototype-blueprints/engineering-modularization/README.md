# AronaClicker 全工程模块化与服务重整蓝图

2026-11-29 · V2 设计评审。全工程模块化是当前工程优先主线。既有产品建设按实际使用接口改接，历史 Task 结项不构成开工前置。各施工切片按本次确认的范围推进。

### 作者入口裁定

`/game` 内的高级编辑器是工程模块化唯一的作者侧产品入口。旧 `/editor` 已弃用。文件浏览、结构化编辑、草稿恢复、预览和连接测试游戏均在 `/game` 的高级编辑器规划和验收。后续作者会话独立于运行中的游戏实例时，入口仍归此 Workbench。引用旧编辑器的历史记录仅用于追踪已经形成的底层能力。本目录的施工范围用于解释被引用原型中的作者入口与验收路径。

2026-11-30 裁定采用文件导向架构。每原始包一个可写工作副本，文件缓冲持有全部编辑内容。文件、Story 和 World 是同一内容的视角，Workbench 和 Provider 接管界面，游戏 Registry 由固定文件版本构建。[文件内容所有权与迁移验收](07-file-content-ownership.md) 是 0450–0454 和后续模块的共同行为约束，包含现状核对、M04 接线和旧写入口退出条件。

| 读者要做的事 | 入口 |
| --- | --- |
| 判断调查是否成立，决定要迁出的职责及最终边界 | [现状核实、职责地图与目标架构](01-architecture.md) |
| 在现有工作台打开资源、切换工具、恢复草稿并保存 | [Workbench、玩家界面与作者工具](02-workbench.md) |
| 拆解 Story Controller 和 World Editor 的内部会话、编辑命令与区域交互 | [Story 与 World 编辑器内部构造](06-editor-internals.md) |
| 从真实文件找到声明，编辑、检查、构建、应用或恢复 | [Content、Authoring 与 Runtime 应用](03-content-authoring.md) |
| 核对文件事实来源、迁移顺序和旧写口退出 | [文件内容所有权与迁移验收](07-file-content-ownership.md) |
| 装配游戏，将玩家操作路由给领域并安全写入状态 | [Runtime、玩法与状态提交](04-runtime-domains.md) |
| 决定先做什么，编写和分派后续 Task | [Staged Roadmap 与施工规格目录](05-staged-roadmap.md) |

第一条作者侧交付将现有数据包管理接入同一实例管理器，同时迁出元信息保存、三栏视图和选择状态。用两个不同来源下的同一资源、工具切换前后的标签/滚动，以及从 Story 预览切换失败的恢复检查 Provider 边界。Settings 与 Workbench 通过配置会话使用同一启用草案。World、Story 和 Story Directory 按各自直接的生命周期与来源端口迁接。见 [R01 与 R02](05-staged-roadmap.md)。

独立于作者 UI 的第一个运行侧样本是 Map 工作区的现有回合预览及提交。先迁只读投影，再迁调用路由和跨所有者协调。以存档恢复、重复请求及道具结算为验收依据。现有存档、命令返回和随机推进按原行为对照。见 [Map 构造](04-runtime-domains.md)。

本目录补充[原型规格总入口](../README.md)和 [M01–M14 路线](../AC-module-blueprints-v3/15-roadmap.md)的施工架构。现行机制见 [docs-830](../../docs-830/00-INDEX.md)。评审时区分首个样本、模块迁移及旧职责退出，按 [Task 工作流](../../../ai/guide/task-workflow.md)建立独立施工规格。
