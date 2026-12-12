# 高级编辑器工作台的跨项目学习

作者从 AronaClicker 的「游戏」进入高级编辑器，能从目录或搜索结果定位到对象，在几个浏览实例之间切换，回到先前打开的位置，并清楚知道改动会写回哪个包和文件。现在 GALHCG 和 KivoWiki Independent Manager 两条本地实现各自发展出了工作台机制。本 Initiative 用实际操作和源码查清哪些机制能帮助 AronaClicker，供负责人选定首个验证场景。

范围是工作台框架和接入方式，重点看入口、工具与面板注册、布局、浏览实例、导航、状态持久化和生命周期。读写能力用来核对状态边界。AronaClicker 的对象身份、工作文件所有权、修订与保存冲突沿用[游戏内数据包管理与验收](../game-package-pipeline/README.md)的合同。内容归类、作者资料和高级 Navi 的产品方向由[作者数据包工程化与内容组织](../authoring-package/README.md)跟踪。

## 调查材料

| 工作树 | 已核对的入口 |
| --- | --- |
| AronaClicker · D:/dev/AronaClicker | 从 /game 的高级编辑器进入。代码先读 src/ui/workspace/editor-workbench.ts、editor-browse-instances.ts 和 browse-instance-manager.ts，再沿实际调用找到前端控制器、作者会话和领域测试。 |
| GALHCG · D:/dev/GALHCG | 从 src/project_preview/static/codegraph.html、codegraph-workspace.js 开始，沿 workbench-controls.js、workbench-layout.js、browse-instances.js 追踪到真实目录、图和 Work Monitor 消费者。已有基线提交 2fca154，当前工作树另有本地改动。 |
| KivoWiki Independent Manager · D:/dev/baMananger/kManager | 从 web/workbench/index.html、workbench.js 和 src/launch-workbench.mjs 开始。跟踪 workbench-session.js、workbench-state.mjs、shared/workbench-instances.js，以及故事、实体、集合等实际消费视图。已有基线提交 2ea2109，部分工作台源码和测试当前是未跟踪文件。 |

绝对路径用于定位本机源码，报告中的证据使用仓库相对路径加符号或行号。每位 Luna 开工时记录三个仓库的 HEAD，并注明证据来自已提交版本、修改过的本地文件或未跟踪的新文件。参考工作树保持原状。需要动态检查时使用独立样例、临时数据根和设置文件。无法实际运行的行为标为源码推断。

## 后续 Luna 调查

两位 Luna 可并行，各自跟踪一个参考项目，再用同一个 AronaClicker 场景核对。第一轮以调查和学习为交付。

| 分工 | 要追踪的真实操作 | 要回答的问题 |
| --- | --- | --- |
| Luna · GALHCG | 从项目目录、文件或概念列表打开两个实例，切换和关闭其中一个，再回到原入口。选择一个真实消费者跟踪 UI 事件到工作台状态和视图渲染。 | 控制、布局、实例和视图各由谁管理？切换项目或对象时，选中项、滚动和返回位置跟随哪个状态？哪些组件可以由领域外的消费者接入？ |
| Luna · kManager | 从故事或实体列表打开详情，再打开另一个实例，切换后刷新或重开。跟踪一次读取 snapshot 与一次写入用户设置或编辑记录的路径。有故障样例时核对重连和恢复。 | 实例状态、可恢复布局、连接状态和领域编辑各归谁所有？恢复记录如何识别工作区、对象和版本？哪些行为依赖 kManager 的服务合同？ |

共同对照用例是在 AronaClicker 打开一个可编辑包，从目录定位两个对象，切换后回到首个对象，然后核对关闭重开、换包以及存在未保存改动时的行为。各报告交付一份操作轨迹、与 AronaClicker 对应的入口及状态所有权、两至三条可借鉴机制及接入代价，并记录一项需要实测的风险。对相似模块核对提交、共享代码或调用证据，能够证明来历时才写传承方向。

## 汇总与裁定

由主 Agent 复核两份报告，为每项候选记录来源证据、AronaClicker 接入点、要保留的作者行为、最小验证方式和失败恢复。优先裁定一个能从 /game 观察差异的试点，例如两个对象实例切换和恢复时保留各自定位，同时核对对象身份与保存目标。若发现差异主要来自领域合同，则将该项留作参考并写明理由。

结项以两条调查都有可复查证据、差异和适配成本得到复核、负责人确认试点或记录暂缓理由为准。试点按实际范围另行登记施工 Task。

## 调查记录与试点建议

- [GALHCG 工作台调查](galhcg-workbench-survey.md)记录分隔条、折叠、独立滚动、浏览实例、项目换根和过期请求隔离。
- [kManager 工作台调查](kmanager-workbench-survey.md)记录从 GALHCG 引入的布局与控件，以及 kManager 新增的拖动取消、布局持久化、会话合并和断线恢复。

| 可借鉴的行为 | AronaClicker 接入点与代价 | 最小验证 |
| --- | --- | --- |
| 拖动只预览，释放才提交；取消可以立即回退 | 沿用 editor-workspace.ts 的 EditorLayoutService。现有左右分隔条已经在 pointerup 持久化、在 pointercancel 或失去捕获时回退。若体验需要显式 Escape 或折叠，补齐对应分支与中栏宽度约束即可。 | 拖动时左右栏与中央区可预期。按 Escape 或切换布局后恢复之前宽度。双击复位，刷新后仍保留最后一次完成的调整。 |
| 每个实例恢复自己的阅读锚点，并限制迟到读取 | 沿用 BrowseInstanceManager 的 prepare / commit 合同。由一个现有业务 provider 保存选中项和定位锚点，异步读结果核对当前实例与包身份。目录共用的展开状态和实例自己的内容位置各有持有者。 | 同一包从 /game 打开 A、B，在 B 留下草稿后快速往返。强制让 A 的读取迟到，B 仍显示自己的内容。回到 B 时定位、草稿和保存目标一致。换包后验证同 ID 对象仍归属原包。 |
| 跨页面恢复已打开的稳定目标 | kManager 可用工作区级会话和增量合并来重建目标。AronaClicker 需先界定包与声明身份、失效修订、草稿归属和公开行为，才适合评估跨刷新恢复。 | 先验证同一工作台打开期间的恢复。若另立跨刷新试点，覆盖原包离线、声明移动、冲突修订和不可恢复目标的提示。 |

首个产品试点建议选一个已经可按实例打开对象的 provider，验证 A/B 切换、定位与保存目标，顺带记录该场景的真实分隔条体验。布局操作是独立的验证项。kManager 的服务端合并和 GALHCG 的项目根管理依赖各自的领域数据，调查证据保留在报告中，等待负责人裁定试点。

## 综合增强 Task

[Task 0492 · 高级编辑器工作台的实例恢复与交互增强](../../plan/task-0492-advanced-editor-workbench-enhancements.md) 已完成顶部工具栏握把、实例栏横向滚动与中键关闭、布局记忆和三栏折叠。Story 目录试点暂缓，后续从同一包 A/B 切换、草稿和保存归属开始。跨刷新实例会话恢复留待试点后裁定。
