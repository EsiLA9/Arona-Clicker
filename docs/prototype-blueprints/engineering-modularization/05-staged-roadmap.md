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

各切片按 [文件内容所有权与迁移验收](07-file-content-ownership.md) 施工。Runtime 局部热改、临时编辑包覆盖和运行回写暂停扩展。0450–0453 的宿主和视图、0454 的全量构建与恢复、0455 的工作副本已经交付。R02-B/C 的真实消费者按文件读写能力切换。

M04-B 的 0456 转为 [交付索引](../../../ai/plan/task-0456-authoring-form-save-apply-restart.md)，其 0457–0482 以独立消费者和可执行的验收划分。先接工作文件读取、收口返回游戏和封住旧写口，随后迁公共修改、领域控件和作者目录。按 [交付台账](../../../ai/plan/m04-b-authoring-delivery-ledger.md) 核对已交付与待迁控件。未来 R02-B/C 接手真实控件前以台账核对，已交付切片直接复用。现行路线仅支持当前格式，历史草稿导入及旧内容自动兼容退出范围。

箭头表示后项需要前项的一项实际交付。每条线凭自己的接口和验收样本接续，跨线工作可以并行。

```mermaid
flowchart LR
  W["0446 · Workbench 统一实例"] --> P["R01-B/C · World、Story 与 Directory 接管"]
  P --> E["R01-D · Explorer 与公共栏位收口"]
  P --> U["R02-B/C · Story 与 World 内部接管"]
  L["0448/0449 · 包库、共享配置"] --> C["0454 / R04-B · 内容应用与测试往返"]
  E -->|完整入口验收| C
  DRAFT["M04 · 唯一工作副本"] -->|完整文件输入验收| C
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
| R01 · 剩余宿主接管 | **B1** 宿主事务和首个 World；**B2** World 文档与恢复；**C** Story 和 Directory 生命周期；**D** Explorer、栏位及工具绑定 | B1 通过后 B2、C 并行建设各自 Provider。中央接线先 B2 后 C。D 用两者结果收口 |
| R02 · 作者与玩家 UI | **B** Story 来源/Session → Canvas、Inspector → Directory/Relations、Preview 界面；**C** World 共用会话 → Spot、Init、Area、Enhancement 各自接管；**D** AreaMap、Map、Story/Contacts、Inventory、Operation 各按一个真实入口 | B、C 先用相应 Provider 和来源资格。D 的 Map 先接 0447，其他页面各自等待所需读写口。每次迁完删除对应旧绑定 |
| R03 · 运行装配 | **B** 回合、道具和 Stats 提交作为一个 Task；**C** 先 Foundation/状态/内容与启动连接，再分 World、Story 等领域迁装配，最后核对恢复与释放 | B 用 0447 核对真实 Map 流程。C 可独立建立首个装配样本，逐批退出 `GameInstanceMutable` |
| R04 · 内容与作者环境 | **B** 0454 先接暂停及应用协调，再用 M04 工作快照验证重建、续接和回退；**C** World/AreaMap 首域 → Story Directory 等按域迁移 | B 接 0448/0449 的包记录与配置端口。C 用同一全量装载协调能力验收，旧热写只做过渡回归 |
| R05 · 大型玩法 | **A** Map 牌、目标与遭遇规划；**B** 效果执行、Receipt 形状/身份、trace/replay；**C** 生命周期、终局与存档恢复；**D** Operation 入场/路线、准备/结算、观察；**E** Story 隔离 Preview Host 与玩家播放装配 | Map 纯计算可先拆，写入接 R03-B 的提交语义。D、E 只用 R03-C 已提供的相应装配能力。R02-B 负责编辑器预览界面，E 负责运行侧宿主 |
| R06 · 写入与收口 | **A** 先 Shop 或 Spot，再按 Economy、World、Character、Progression、Story 实际调用方开写入 Task；**B** 随每次接管加定向边界检查，最后核对兼容调用与模块入口 | Map 写入已经归 R03-B。每个域迁完就退出自己的宽接口和旧桥，最终按剩余真实调用逐项关闭 |

表内子项保留原 R 切片编号，实际开工时才分配 Task ID。每个施工 Task 的交接记录写明下一个子项、可直接复用的公开接口、验证过的实物样本和仍在使用的兼容入口。已有 M 系列消费关系见下文。

## 独立架构 Task 切片

表中编号用于追踪提案，正式 Task ID 由 [Task 工作流](../../../ai/guide/task-workflow.md) 分配。范围列定义正式迁移所需接管的实际能力。样本用于确认方向和较早验收。

首批已结项。R01-A 是 0446，R03-A 是 0447，R04-A 由包库与持久化 0448、共享配置会话 0449 共同交付。验收记录按编号从 [Task 索引](../../../ai/plan/00-index.md) 和本地归档查阅。下一步从 R01-B 接 World 文档与包管理现用 Tool，建立同时承接两者的宿主事务；R01-C、R01-D 用真实切换逐步退出中央控制器的特判。

已登记 [0450 宿主事务与首个 World 文档](../../../ai/plan/task-0450-workbench-host-world-first-document.md)。施工分支先核实 0446 的完整活动历史恢复修订，再验收 scanner 与包管理双消费者。之后 [0451 World 文档与恢复](../../../ai/plan/task-0451-workbench-world-document-recovery.md)和 [0452 Story 与 Directory](../../../ai/plan/task-0452-workbench-story-directory-lifecycle.md)可并行实现各自 Provider。中央资源分发、标签激活／关闭及路由依次合入 0451、0452，随后验证双向 Story／World 切换。两条线通过后进入 [0453 Explorer、公共栏位与工具绑定](../../../ai/plan/task-0453-workbench-explorer-columns-bindings.md)。

| 切片 | 目标、样本与真实消费者 | 完整边界及退出 |
| --- | --- | --- |
| R01-A · 包管理贯穿切片（合并 V1 R02-A） | 从 `EditorWorkbench.project`、`createEditorWorkbenchProjection` 与 `controller-actions-datapack.ts` 开始，包管理 Tool 保存元信息后回到同一文档 | 工具实例和应用生命周期一致，接管三栏、焦点、回执、滚动及 UI 选择。Settings 共用配置端口，显示名改摘要保留 Story 同一身份。删除包管理特殊模式和中央业务绑定 |
| R01-B · World 装配 | 用 `dispatchEditorResource` 的 World 资源和包管理 Tool 验证宿主激活事务和原子挂载，移交后继选择与活动历史回退 | Init、Area、Spot 的现用 World 文档及恢复入口进入统一生命周期，退出中央激活与关闭分支。Enhancement 沿用独立 Runtime Editor 入口，Workbench 文档接入由 R02-C 承接 |
| R01-C · Story 与 Directory 装配 | 将 Story 的离开准备、成功清理和挂载端口交给各自 Provider；迁 managed activation、目录投影及引用跳转 | 失败切换保留预览与弹窗。挂载、恢复和关闭走共用宿主，实际作者动作由 Provider 绑定，删除中央 Story/Directory 类型分支 |
| R01-D · Explorer 与公共栏位装配 | 收口 `editorExplorerProvider`、`editorExplorerTypes`、三树、Ribbon、焦点与栏位滚动。用包管理迁走剩余中央活动记录查询和动作接线 | 资格查询纯读，切树与活动文档解耦，临时视图有实例许可并自动复原。新增 Provider 经注册即可绑定动作与声明宿主能力 |
| R02-B · Story Editor 内部重整 | 先 welcome 字段走 Draft、Inspector 和 Canvas 更新，再迁其余表单节点 | 按[内部构造](06-editor-internals.md)拆分来源/会话/文档、Canvas/Inspector、Directory/Relations、Preview 并分别验收，每项退对应旧 `bind` 和状态。余下动作不能以首样本验收覆盖 |
| R02-C · World Editor 内部重整（含 V1 R06-C） | 先 scanner 从同一资格查询开启、改字段和恢复，再将真实消费者接到各实体适配 | Init、Area、Spot、Enhancement 的当前编辑、条件、应用、恢复及导出逐项接管。共享结构化控件以真实 Story 和 World 用法对照。旧启动器和表单按能力同时退出 |
| R02-D · 玩家 UI 局部化 | 先 AreaMap 旅行与 Map 关系用相应查询、命令。后续 Story/Contacts、Inventory、Operation 各划真实入口 | 业务持有私有视图状态；应用仅保留导航及挂载。领域迁完后对应中央动作和 DOM 特判退出 |
| R03-A · Map 工作区读投影 | 从 `GameInstance.mapRun.getWorkspaceView` 及关系视图开始，`gameplay-b:map:minimal-battle` 快照对照 | Map 领域组合投影及读面，工作区、关系、结局、失败均消费。旧 getter 可委派，原算法离开 GameInstance |
| R03-B · 回合、道具和 Stats 跨所有者提交（合并 V1 R06-A 中的 Map） | 迁 `commitMapEncounterRound` 和现行经济准备安装发布；真实 UI 按钮 | 规划、preflight、安装补偿及发布按 [04](04-runtime-domains.md)。故障注入含部分安装与监听。规则离开 GameInstance，兼容委派指向唯一 owner |
| R03-C · 明确实例装配及释放 | 用 World 或 Story 接 `wireGameInstance`、GameLifecycle、`restoreFromSave` 验证一个独立切片 | 逐部件写出构造、所有权、监听生命周期与替换，测试 Init/Lobby/Load/失败清理。退出 `GameInstanceMutable` 及反向装配 |
| R04-A · Package Library 和配置会话 | 迁现有 Runtime 存储队列及 Controller 的启用计划，Settings/Workbench 同用 | 包记录写入、已应用配置、待应用草案分别有权威。作者工具可在无 GameInstance 下读取。去掉 Runtime 中包库、快照实现和 Controller 中共享计划数据 |
| R04-B · Runtime Content Coordinator 与高级编辑器作者环境 | [0454 测试往返](../../../ai/plan/task-0454-editor-game-test-roundtrip.md) 接现有 Apply target 与测试会话。Settings 与 Workbench 按责任使用各自端口 | 输入未变直接续接，有效包变更时显式应用并全量重建；兼容进度恢复，失败可回旧测试。协调者发布真实 generation 和回执，M03-D 在同一入口扩展 |
| R04-C · Registry 域分区 | World 的 `tableSteps`、AreaMap 引用和全量装载为首例，然后迁 Story Directory 等 | 每域都有类型化读面、装载/清理与归属，老规则随迁删除。共同规则的 M03 消费用同一个实现 |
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
| M03-A/B/C 与 0439（归档条目 `ai/plan/task-0439-datapack-pipeline-convergence.md`） | 复用已有校验和固定组合规则，Base 导出与 `/game` 高级编辑器接共同构建。V1 R04-D 的产物输出沿已确认的格式 |
| M03-D | 共享 R04-B 的实际 Coordinator 和 GameContent target。R04-B 迁所有权和原消费者，M03-D 在该实现扩候选组合、准入、发布和恢复合同 |
| M04 与 0438（归档条目 `ai/plan/task-0438-datapack-source-save.md`） | 每原始包保留一个可恢复工作副本，文件与实体编辑共享缓冲。通过已有 Draft、Project Source 和写回端口验证多实体保存、持久恢复，并向 0454 提供确定版本的工作快照 |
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

### 第二批统一验收矩阵

0450 建立同一套 Workbench 集成验证入口。后续 Task 在该入口累积各自场景，0453 在整合后的同一代码基线上完整复跑。证据覆盖身份、失败原子性、状态与监听的所有权、注册扩展四项。

| 场景 | 必须观察的结果 | 首次交付 |
| --- | --- | --- |
| World → Package → World | 同一来源、资源、标签、滚动及焦点恢复。 | 0450 |
| Provider 绑定部分完成后报错 | 目标部分监听释放，旧栏位、焦点、监听及后继历史仍有效。 | 0450 |
| 连续打开、切换与关闭 | 请求遵循单飞策略，旧候选无迟到提交，失败后可重试。 | 0450 |
| World A → World B → World A | 两个不同资源并存，同源同资源复用，异源同资源区分。 | 0451 |
| 恢复项准备／挂载失败 | 原文档继续可工作，实例记录与路由无半提交。 | 0451 |
| 同源同资源的两份历史恢复记录 | 保全两条数据，由用户确认换入同一编辑目标。 | 0451 |
| Story → Package → Story | 草稿保存，旧 Preview 仅在成功提交后结束。 | 0452 |
| Story → World → Story | 双向使用同一事务，任一侧拒绝均保留来源和原活动实例。 | 0452 合入后 |
| 同一 Story 的 A、B 标签 | 内容与草稿共享，选择、Inspector、局部输入和历史独立。 | 0452 |
| 背景 Directory 取消／确认关闭 | 当前活动实例和路由保持，确认仅销毁目标目录。 | 0452 |
| 活动 Directory 关闭 | 以活动历史选后继，失败保留原目录。 | 0452 |
| 异步回执迟到 | 正式写入结果进入相应会话，已卸载的旧 DOM、焦点或滚动保持释放状态。 | 0452，0453 复验工具 |
| 临时左栏获取、释放与恢复 | 还原原 Explorer 和滚动，旧激活代次的许可无法重新生效。 | 0453 |
| 切换 Explorer、筛选、搜索、展开和选择树行 | 左栏按组件更新，原活动业务投影、路由和中右栏挂载继续工作。 | 0453 |
| 新 Explorer 和测试 Tool 注册 | 仅经注册完成打开、挂载、动作绑定、局部刷新和卸载，中央业务类型分支保持原状。 | 0453 |

## 尚需实物裁定的细节

- Workbench 先沿当前同步导航准备和提交。真正需要阻塞导航的宿主 I/O 出现时，再评估准备阶段 await 与版本复核。先用包管理失败与正在预览的 Story 切换验证现有设计。
- 0438 的目标宿主须验证原子替换能力、扫描隔离、崩溃恢复与部分提交。首试为真实可写目录副本。
- Runtime Apply 从已有 reload、恢复、资源注册和异步快照写注入故障。内存和重启的可见结果决定新回执的持久态语义。
- Map 提交先证实 Stats 本次 delta 的安全前镜像与恢复边界。若宿主无法安全恢复异常状态，则按挂起与重新加载语义处理。旧档保持当前格式，必要的格式变更另按仓库存档策略裁定。
