# 05 · Staged Roadmap 与施工规格

本蓝图是项目当前的工程重整主线。先建立能够承接真实需求的公共边界，再由产品原型和既有 Task 改接。历史 Task 的状态仅用于追踪责任与已有实物；它们的清理、结项和旧路线排期不构成开工前置。只有目标操作确实缺少输入、权限或已选接口时，才对该切片记录技术依赖。工作树上正在变化的代码在共享文件合并时协调，已经确认的运行语义随重整继承。

## 优先次序与交付范围

| 阶段 | 开工与目的 | 模块迁移完成 | 旧职责退出 |
| --- | --- | --- | --- |
| R01 · Workbench 宿主 | 第一优先，包管理联合切片验证同一活动实例、激活失败与原文档回退 | 包管理、World、Story、Directory 和三种 Explorer 通过实际注册、只读资格与宿主生命周期工作。工具焦点、临时栏位、实例恢复、滚动与 Ribbon 有一套宿主 | 删除中央业务类型链、独立 packManagement 活动位和旧挂载分支 |
| R02 · 作者 UI 模块 | 包管理首切与 R01 一起交付。Story 和 World 经各自直接的 Provider 接口陆续施工 | Story 接管全部现用编辑、目录、定位、恢复和预览操作。World 接管现用 Init/Area/Spot/Enhancement 编辑、恢复、应用与导出。包管理与 Settings 共用计划端口 | 按实际能力删除旧 bind/动作、旧 UI 状态及重复回执适配。旧启动器的替换跟随迁移本身 |
| R03 · Runtime 装配 | Map 读投影可独立起步。复用现有命令、存档与内容以建立可替换的装配边界 | 窄领域读写、提交与保存接线由各领域和 GameLifecycle 接管，完整装配覆盖所有部件 | 退出对应 GameInstance 算法、双写入口及 GameInstanceMutable |
| R04 · 环境所有权 | 与首批 UI 和 Runtime 并行。从实际 Package Library、配置会话、应用端口和作者能力拆开职责 | 独立装配包库、共享配置、Runtime 协调、作者会话。项目工具与游戏 UI 使用所属端口。Registry 按迁移的域组织 | 原 Runtime 作者实现、Controller 中计划真相和每个已迁域的第二份 Registry 规则退出 |
| R05 · 玩法内部结构 | Map 叶子可基于已知合同并行。版本/回执等直接前置随切片核对 | Map owner 独占运行安装，规划、牌/目标、效果/回执、恢复与投影有真实调用。Operation 和 Story Runtime 由所属子模块装配 | 移除旧 owner 内已迁算法及中央装配细节；产品预览新功能由 M08 消费 |
| R06 · 状态写面与收尾 | 跟随各域真实消费者推进，首批从 Map 专用协调及 Shop 行为取得共同证据 | 领域独立写口接真实调用方，保留中央提交、Stats 与事件纪律 | 删除全迁的宽接口及空桥。UI 或能力退役在各接管切片内验收 |

R01 的首联切片和 R03-A 可独立开工。R04-A 的包库与配置工作可先完成服务再接 R01-A 已有 UI，R01-A 也可先用现有配置端口适配并标明移交条件。Story 与 World 优先拆业务内部状态，只有相应 Provider 生命周期和来源资格是完整挂载的前置。Map 提交和库存写口由一个切片完成；世界 UI 与 Map/Operation UI 在相应窄 API 出现后逐个迁。已有编辑器字段可先通过现行草稿端口工作，M04 后续接替该数据所有者。M05/M06 的每个消费者按确实需要的草稿、字段、校验或装配端口开工。

## 首批之后的 Task 接力图

箭头表示后项需要前项的一项实际交付。每条线凭自己的接口和验收样本接续，跨线工作可以并行。

```mermaid
flowchart LR
  W["0446 · Workbench 统一实例"] --> P["R01-B/C · World、Story 与 Directory 接管"]
  P --> E["R01-D · Explorer 与公共栏位收口"]
  P --> U["R02-B/C · Story 与 World 内部接管"]
  L["0448/0449 · 包库、共享配置"] --> C["R04-B · 内容应用与作者环境"]
  C -->|实际切换| A["R04-C · 按域迁 Registry"]
  M["0447 · Map 工作区投影"] --> T["R03-B · 回合与道具提交"]
  M --> V["R02-D · 按入口迁玩家 UI"]
  T -->|写入接线| F["R05-A/B/C · Map 规划、效果与恢复"]
  K["R03-C · 分部件装配与释放"] --> O["R05-D/E · Operation、Story Runtime"]
  U --> G["R06-B · 随迁落实边界并收口"]
  F --> G
  S["R06-A · 按域收归持久写入"] --> G
```

| 阶段 | 待开 Task 顺序与拆分 | 接力点 |
| --- | --- | --- |
| R01 · 剩余宿主接管 | **B** World 文档与恢复；**C** Story 文档生命周期、Directory 文档接入；**D** 三个 Explorer 与临时栏位/Ribbon 收口 | B、C 可各取一个真实入口。D 用它们的注册与恢复结果移除剩余中央类型分支 |
| R02 · 作者与玩家 UI | **B** Story 来源/Session → Canvas、Inspector → Directory/Relations、Preview 界面；**C** World 共用会话 → Spot、Init、Area、Enhancement 各自接管；**D** AreaMap、Map、Story/Contacts、Inventory、Operation 各按一个真实入口 | B、C 先用相应 Provider 和来源资格。D 的 Map 先接 0447，其他页面各自等待所需读写口。每次迁完删除对应旧绑定 |
| R03 · 运行装配 | **B** 回合、道具和 Stats 提交作为一个 Task；**C** 先 Foundation/状态/内容与启动连接，再分 World、Story 等领域迁装配，最后核对恢复与释放 | B 用 0447 核对真实 Map 流程。C 可独立建立首个装配样本，逐批退出 `GameInstanceMutable` |
| R04 · 内容与作者环境 | **B** 活动内容查询/应用协调 → 作者环境脱离 Runtime 并验证游戏重建后重绑；**C** World/AreaMap 首域 → Story Directory 等按域迁移 | B 接 0448/0449 的包记录与配置端口。C 的首域可提前准备，实际切换时用同一应用协调和热写回归 |
| R05 · 大型玩法 | **A** Map 牌、目标与遭遇规划；**B** 效果执行、Receipt 形状/身份、trace/replay；**C** 生命周期、终局与存档恢复；**D** Operation 入场/路线、准备/结算、观察；**E** Story 隔离 Preview Host 与玩家播放装配 | Map 纯计算可先拆，写入接 R03-B 的提交语义。D、E 只用 R03-C 已提供的相应装配能力。R02-B 负责编辑器预览界面，E 负责运行侧宿主 |
| R06 · 写入与收口 | **A** 先 Shop 或 Spot，再按 Economy、World、Character、Progression、Story 实际调用方开写入 Task；**B** 随每次接管加定向边界检查，最后核对兼容调用与模块入口 | Map 写入已经归 R03-B。每个域迁完就退出自己的宽接口和旧桥，最终按剩余真实调用逐项关闭 |

表内子项保留原 R 切片编号，实际开工时才分配 Task ID。每个施工 Task 的交接记录写明下一个子项、可直接复用的公开接口、验证过的实物样本和仍在使用的兼容入口。已有 M 系列消费关系见下文。

## 独立架构 Task 切片

表中编号用于追踪提案，正式 Task ID 由 [Task 工作流](../../../ai/guide/task-workflow.md) 分配。范围列定义正式迁移所需接管的实际能力。样本用于确认方向和较早验收。

首批施工规格已登记。R01-A 见 [0446](../../../ai/plan/task-0446-workbench-pack-management-provider.md)，R03-A 见 [0447](../../../ai/plan/task-0447-map-workspace-projection.md)。R04-A 按数据所有者分为[包库与持久化 0448](../../../ai/plan/task-0448-application-package-library.md)及[共享配置会话 0449](../../../ai/plan/task-0449-shared-pack-configuration-session.md)。0446、0447、0448 可独立起步，0449 可用现有适配开始会话和 Settings，完整接线按它实际消费的端口汇合。

| 切片 | 目标、样本与真实消费者 | 完整边界及退出 |
| --- | --- | --- |
| R01-A · 包管理贯穿切片（合并 V1 R02-A） | 从 `EditorWorkbench.project`、`createEditorWorkbenchProjection` 与 `controller-actions-datapack.ts` 开始，包管理 Tool 保存元信息后回到同一文档 | 工具实例和应用生命周期一致，接管三栏、焦点、回执、滚动及 UI 选择。Settings 共用配置端口，显示名改摘要保留 Story 同一身份。删除包管理特殊模式和中央业务绑定 |
| R01-B · World 装配 | 从 `dispatchEditorResource` 和 World 组件接现用资源及恢复条目 | 全部已支持的 World 资源进入统一生命周期，拒绝保持活动 Story/工具。移出 World 激活与关闭分支 |
| R01-C · Story 与 Directory 装配 | 从 managed activation、directory projection 和 Story beforeLeave 开始，Story、目录及引用跳转复用 | 整体迁离开、激活、挂载、回退、关闭。预览与弹窗在失败切换时保留。退出中央 Story/Directory 分支 |
| R01-D · Explorer 与公共栏位装配 | 从 `editorExplorerProvider`、`editorExplorerTypes` 接实际三树和 Ribbon | 资格查询纯读、切树与文档解耦，临时视图有实例许可并自动复原，新增 Provider 无中央类型判断 |
| R02-B · Story Editor 内部重整 | 先 welcome 字段走 Draft、Inspector 和 Canvas 更新，再迁其余表单节点 | 按[内部构造](06-editor-internals.md)拆分来源/会话/文档、Canvas/Inspector、Directory/Relations、Preview 并分别验收，每项退对应旧 `bind` 和状态。余下动作不能以首样本验收覆盖 |
| R02-C · World Editor 内部重整（含 V1 R06-C） | 先 scanner 从同一资格查询开启、改字段和恢复，再将真实消费者接到各实体适配 | Init、Area、Spot、Enhancement 的当前编辑、条件、应用、恢复及导出逐项接管。共享结构化控件以真实 Story 和 World 用法对照。旧启动器和表单按能力同时退出 |
| R02-D · 玩家 UI 局部化 | 先 AreaMap 旅行与 Map 关系用相应查询、命令。后续 Story/Contacts、Inventory、Operation 各划真实入口 | 业务持有私有视图状态；应用仅保留导航及挂载。领域迁完后对应中央动作和 DOM 特判退出 |
| R03-A · Map 工作区读投影 | 从 `GameInstance.mapRun.getWorkspaceView` 及关系视图开始，`gameplay-b:map:minimal-battle` 快照对照 | Map 领域组合投影及读面，工作区、关系、结局、失败均消费。旧 getter 可委派，原算法离开 GameInstance |
| R03-B · 回合、道具和 Stats 跨所有者提交（合并 V1 R06-A 中的 Map） | 迁 `commitMapEncounterRound` 和现行经济准备安装发布；真实 UI 按钮 | 规划、preflight、安装补偿及发布按 [04](04-runtime-domains.md)。故障注入含部分安装与监听。规则离开 GameInstance，兼容委派指向唯一 owner |
| R03-C · 明确实例装配及释放 | 用 World 或 Story 接 `wireGameInstance`、GameLifecycle、`restoreFromSave` 验证一个独立切片 | 逐部件写出构造、所有权、监听生命周期与替换，测试 Init/Lobby/Load/失败清理。退出 `GameInstanceMutable` 及反向装配 |
| R04-A · Package Library 和配置会话 | 迁现有 Runtime 存储队列及 Controller 的启用计划，Settings/Workbench 同用 | 包记录写入、已应用配置、待应用草案分别有权威。作者工具可在无 GameInstance 下读取。去掉 Runtime 中包库、快照实现和 Controller 中共享计划数据 |
| R04-B · Runtime Content Coordinator 与独立作者环境 | 从现有 Apply target、热写/草稿及来源资格接一条真实路径，Settings、Workbench 与独立工具按端口使用 | 发布实际 generation、应用回执、显式临时加载及释放各归所有者。原 Runtime 与作者环境分离。M03-D 的候选能力在同一协调者扩展 |
| R04-C · Registry 域分区 | World 的 `tableSteps`、AreaMap 引用/热写为首例，然后迁 Story Directory 等 | 每域都有类型化读面、装载/清理、真实热改与归属，老规则随迁删除。共同规则的 M03 消费用同一个实现 |
| R05-A · Map 遭遇规划、行动与目标 | Encounter Planner 读固定输入，实际 UI 预览用同一规划语义 | 行动候选、目标、队列和状态上下文明确，从 owner 中退出相应纯计算。通过过期版本、随机游标和目标失效用例 |
| R05-B · Map Effect 和 Receipt | 从 `validateMapEffectCommitReceipt` 与 planner 开始，用真实回合回执和篡改输入 | 分离 program、执行、schema/身份、trace、replay。效果/状态安装留 owner，兼容存读档和错误路径 |
| R05-C · MapLifecycle 和恢复 | 从 Map owner 保存/恢复及终局；现有流程和存档 | 归档、终局、放弃与恢复皆跟一个 owner，查询与编解码独立，迁出大 service 对应实现 |
| R05-D · Operation 内部接线 | Admission、Route、Preparation、Resolution、Observation 用 `test:operation:office` 对照 | 迁出 GameInstance 入场和观察接线。Session 保留唯一 EventRun 和版本安装，现有玩家工作区与存档回归 |
| R05-E · Story Runtime 与 Preview Host 边界 | 从 `createStoryAuthoringPreview` 和 StoryRuntime 播放接线分开宿主、已用预览和玩家播放 | GameInstance 去掉预览装配。M08 消费实际 Preview Host 增产品能力；播放、续接和奖励分别保真 |
| R06-A · 其余专用状态写面 | Shop 交易或 Spot 交易为样本，随后按 World、Economy、Character、Progression、Story 的调用分小 Task | 真实提交通过域命令，仍走统一写入。保留全局/Init 状态与 Stats/Trigger，每域全迁时退出旧宽方法 |
| R06-B · 局部架构检查与最后的兼容收口 | 从已穿过真实消费者的 Workbench 或 Map 开始加定向静态检查 | 规则随迁落实，不积攒全仓库清理。每个宣告封装模块有公开入口、边界检查、局部探针和所有暂存调用落点 |

## 已有产品建设的承接关系

下列工作以同一实际实现为权威。若原草案内容冲突，产品 Task 采用本蓝图的端口和装配边界。何时接实际消费者由它的技术输入决定。

| 既有入口 | 承接的架构要求 |
| --- | --- |
| M01，Task 0435–0437 | 复用现行源读入、来源定位、物理布局和输出。作者环境通过宿主端口组合 |
| M02，0440–0442 与 0432（归档条目 `ai/plan/task-0432-editor-entity-relations.md`） | 保持重复声明、缺键与未查范围，Workbench 的关系消费由 0432 承接。V1 R04-A 的引用产品交付并入此处 |
| M03-A/B/C 与 0439（归档条目 `ai/plan/task-0439-datapack-pipeline-convergence.md`） | 从 Registry 与既有工具共享规则及固定组合，Base 和独立工具接共同构建。V1 R04-D 的产物输出沿原建设 |
| M03-D | 共享 R04-B 的实际 Coordinator 和 GameContent target。R04-B 迁所有权和原消费者，M03-D 在该实现扩候选组合、准入、发布和恢复合同 |
| M04 与 0438（归档条目 `ai/plan/task-0438-datapack-source-save.md`） | 按配置好的 Draft、Project Source 和写回端口交付实际双实体保存、持久恢复。V1 R04-C 的草稿及写回由原项承接 |
| 0443（归档条目 `ai/plan/task-0443-workbench-datapack-management.md`）、0444（归档条目 `ai/plan/task-0444-workbench-datapack-authoring-ui.md`）、0445（归档条目 `ai/plan/task-0445-editor-runtime-pack-explorer-recovery.md`） | 保留已确认的包管理、实际运行资格和恢复行为。由 R01/R02 推进新结构。原 Task 的完成状态不改变工程主线优先权 |
| M05/M06 | 按具体 Provider、草稿、字段及诊断接口迁真实消费者。共有条件树和 Effect 编辑至少接两个实际用途 |
| M07/M08 | 语言与正式预览模式归已有规划；接 R05-E 的 Preview Host 和 R02-B 的作者装配。复用固定版本与隔离效果 |
| M09–M14 | 使用本蓝图的运行、写入和作者服务。其原型尚未落地的功能不构成架构迁移的前置 |

## 两个首批规格的落点

**包管理贯穿切片。** 用 `addition-test:spot:scanner` 打开 World 文档并记录树展开、滚动和焦点。工具经同一 manager 激活后保存编辑包元信息。Settings 观察到相同计划及记录数据。关闭工具回原文档。注入目标激活失败，现有 Story 预览、路由及滚动保持，持久化成功的旧草稿不反向覆盖。按 [02](02-workbench.md) 迁 `packManagement` 的活动、投影、关闭和业务绑定，测试实际只读及摘要刷新。首联完整交付包括真实 Tool 接管和中央特殊状态退出，配置 owner 的交接以 R04-A 的被调用端口为准。

**Map 工作区读投影。** 先确定 `getMapWorkspaceView` 所需 run、定义、卡牌与预览信息，将读取来源及投影分别组给 Map。用 `gameplay-b:map:minimal-battle` 逐段对照入场、遭遇、目标、关系、失败及结局。保留现行查询返回及刷新，预览不得推进 RNG。完成时真实 UI 与兼容 getter 均引用新投影，原 GameInstance 视图实现删除。提交和跨 owner 安装合同由 R03-B 承接。

## Task 验收必须标记三个层次

| 状态 | 必须给出的证据 |
| --- | --- |
| 首个样本通过 | 最小真实输入、新旧入口、正常、失败恢复与实际回执。允许开始迁同类消费者 |
| 模块迁移完成 | 规格中所有已列现用能力和真实调用者已经改接；核对谁持有数据、事件、缓存与解绑。旧版恢复或旧档按当前行为走查 |
| 旧职责退出完成 | 原分支、状态副本、无用途接口、挂载和更新规则移除。具名兼容入口有剩余消费者和后继退出条件。静态依赖边界、局部 Read Set 与实际行为对齐 |

批准后从已有工作流登记 Task。先固定直接接口与真实样本，再建设并改接。每份 Task 列出受影响状态、正常和可恢复失败、调用者迁出及独立切换条件。在 Task 施工记录记录 Git 版本、测试、剩余消费者、接口变更和下一首步。测试通过 `npm test -- <tests>` 并落在 `.test-artifacts/`，按影响加宽屏实际操作和前后对照。架构边界按 [01](01-architecture.md) 随当前切片生效。涉及领域存档线格式变更、正式 Base 权威或持久写宿主能力时，分别给负责人实物和变更判断，不拖延独立的重整。

## 尚需实物裁定的细节

- Workbench 先沿当前同步导航准备和提交。真正需要阻塞导航的宿主 I/O 出现时，再评估准备阶段 await 与版本复核。先用包管理失败与正在预览的 Story 切换验证现有设计。
- 0438 的目标宿主须验证原子替换能力、扫描隔离、崩溃恢复与部分提交。首试为真实可写目录副本。
- Runtime Apply 从已有 reload、恢复、资源注册和异步快照写注入故障。内存和重启的可见结果决定新回执的持久态语义。
- Map 提交先证实 Stats 本次 delta 的安全前镜像与恢复边界。若宿主无法安全恢复异常状态，则按挂起与重新加载语义处理。旧档保持当前格式，必要的格式变更另按仓库存档策略裁定。
