# 01 · 现状核实、职责地图与目标架构

## 核实基线

当时的 GALHCG 调查使用旧登记 `acprogram`，当前接入见 [[ai/guide/galhcg-project-map]]。调查时的 Git 分支为 `codex/story-continuation-0351`，HEAD 为 `0bfd911f90b1a5fc7022b4fdb89d0d6fd7fbf936`，与调查稿基线相同。核查时工作树已有 11 个修改，涉及 Task 0445 与索引、Runtime、UIController、Runtime Editor 和 Story Editor。下表记录读取时的实现。Task 0445 的恢复与资格判断应在首批 Task 开工时复核合入版本。

| 调查判断 | 已核实的实际链路或数据 | 对迁移的约束 |
| --- | --- | --- |
| Workbench 已具备公用骨架，业务接线仍集中 | `src/ui/workspace/editor-workbench.ts` 已组合一个外部会话、实例管理、Explorer、三栏和临时左栏。`UIController.createEditorWorkbenchProjection`、`dispatchEditorResource`、`activateEditorBrowseInstance` 仍判别 Story、World、Directory、包管理等类型 | Provider 迁移必须接管投影、路由、激活失败及返回路径。实例管理和 Explorer 继续复用 |
| 作者工具依赖实际运行来源 | `src/ui/workspace/runtime-pack-source.ts` 以及运行记录、Story overlay、Registry 归属被用于来源判断。Task 0445 工作树涉及恢复树和渲染过程中加载的区分 | 任意投影调用后记录集合和运行内容应一致。运行包、正式配置、草稿恢复各有身份 |
| M02 已有实现 | `createDefinitionCatalog` 按 `packageRef + occurrenceId` 取声明，记录 duplicate/unkeyed。`reference-index.ts` 位于 authoring。Task 0442 有独立编辑器消费及历史验收记录 | 复用 M02 规则与读面。Workbench 接线归 0432；带合并顺序的覆盖归 M03 |
| Registry 汇聚多个职责 | `registry.ts` 实读 1644 行，`tableSteps` 组织合并/清理，`load`、`applySpotMutation`、`applyAreaMapMutations` 等同时在类中。分表、引用和目录检查已有文件 | 按领域接管表及查询。候选加载顺序、引用检查、当前热写回执都进入对照 |
| 装配与业务共存 | `runtime-wiring.ts` 421 行，`wireGameInstance` 使用 `GameInstanceMutable`。`runtime-game-instance.ts` 持有 Map/Operation 私有 owner，构造 Map 查询、工作区投影、处理跨所有者提交。`runtime.ts` 还处理启用和编辑包 | 先迁真正读面和业务协调。现有公共门面在实际消费者改接之前仍需工作 |
| Map 是多个机制汇于单文件 | `map-run-service.ts` 实读 6479 行，`MapRunService` 在 5132 行。`prepareEncounterRoundCommit` 含严格命令形状、回执重放与版本检查，已有效果、状态、关系投影辅助文件 | 保留唯一 owner。提取算法时须对照顺序、版本、RNG、回执和存档 |
| Operation、Story 已有可复用分工 | Operation 已有 `prepareOperationBeat`、`planOperationResolution`、`projectOperationView`。Story 具有 node player、session、playback coordinator、action host | 补明确输入及消费者接线即可沿已有领域分工演进。按实际行为划分文件 |
| PlayerState 已有统一写入及专用提交 | `state-mutation-service.ts` 实读 1323 行，包括 `commitShopTransaction`、`commitSpotTransaction` 与 Map 道具准备/安装/发布。`event-bus.ts:emit` 通常同步派发，flush 中入队 | 写入所有者、Stats 与事件顺序要纳入接口工作合同，跨目标协调保留明确返回值 |

调查的文件体积和文件数用于标识热点。此处复数四个核心文件，以上行数按 `Get-Content` 计。调查稿所列所有模块的聚合大小与依赖数量留作原估算。本轮用专项源码、直接调用方、现有测试入口和真实包样本核实，未跑玩法测试、未生成静态依赖全图。关键实现和产物差异应以 Task 开工记录为准。

## 最终职责地图

作者侧遵守[文件内容所有权与迁移验收](07-file-content-ownership.md)。M04 管理每个原始包的唯一工作副本和全部文件缓冲。领域视图、目录、引用与诊断消费有版本的文件输入。Workbench 管界面，运行协调者从固定版本构建并应用 Registry。

| 一级职责 | 应拥有的私有实现和状态 | 提供给外部的能力 | 主要现有位置 |
| --- | --- | --- | --- |
| Application | Bootstrap、配置、创建顺序、环境会话、宿主 I/O 注入、停机与失败回收 | 应用入口、加载/切换运行世界、Workbench/设置挂载 | `src/arona-clicker/runtime/`、各客户端启动入口 |
| Engine | 表达式、Condition、Effect 执行机制、Stats、Tick、EventBus | 通用工具及能力口，领域通过白名单式规则、宿主和依赖装配参与 | `src/engine/` |
| Content | Package I/O、Definition、Composition、Validation、Assets、有效定义索引 | 文件读取、规则提取、确定组合、诊断和只读领域查询 | `src/data-services/{datapack,contracts,registry,definition,validation,assets}/` |
| Authoring | Project、Catalog、Reference、Draft、Build、Publish，作者可写宿主 | 源位置、候选引用、修改及撤销、源保存、固定输入构建、可发布产物 | `src/data-services/authoring/`，高级编辑器通过作者端口消费 |
| Game Runtime | World、Story、Economy、Character、Progression、Map、Operation，统一 PlayerState 写入和存档编排 | 按领域的命令、只读快照、投影、运行事实、受控应用入口 | `src/arona-clicker/{services,contracts,state,read-model,runtime}/` |
| UI Infrastructure | Workspace、Navigation、Update、Interaction、Presentation，挂载/清理、主题与公共控件 | 栏位、路由、刷新和交互设施 | `src/ui/{workspace,components/shared,core,css}/` 中实际公共部分 |
| Game UI | World/IAS 的玩家视图、Story、Contacts、Inventory、Map/Operation 等 | 玩家路由、业务交互、面向领域的查询/命令适配 | 分布于 `controller`、`components`、`workspace` 和 `flow` |
| Authoring UI | `/game` 高级编辑器的 Workbench、Datapack Manager、Story、World 和共用结构化编辑器 | 作者路由、工具和文档 Provider、诊断及草稿反馈 | `src/ui/{workspace,story-editor,runtime-editor}/` |

```mermaid
flowchart TD
  App[Application]
  App --> GR[Game Runtime]
  App --> AS[Authoring Services]
  App --> GUI[Game UI]
  App --> AUI[Authoring UI]
  GUI -->|领域查询与命令| GR
  AUI -->|项目、草稿、构建| AS
  GUI --> Infra[UI Infrastructure]
  AUI --> Infra
  AS -->|文件与规则| Content
  GR -->|有效定义查询| Content
  GR --> Engine
  AS -->|经宿主端口请求适用、应用、隔离试播| App
```

图中的回到 Application 是运行时调用。TypeScript 的端口由消费侧或已有共享合同声明，装配根注入实现，作者服务无需 import 应用入口。三条路径要能在调试时分别追查。内容输入从文件到构建或实际使用。玩家调用从界面到领域写入。事实事件从提交后的状态到 Trigger、UI 更新和观察记录。

## 最终物理布局候选

```text
src/
  engine/                         通用执行机制
  data-services/
    contracts/                    Datapack 线格式和共享定义
    datapack/                     目录、ZIP、读写适配、包记录
    definition/                   组合及来源合同
    registry/                     加载/索引生命周期与领域分区
    validation/                   可复用语义规则
    assets/
    authoring/                    项目读面、目录引用、草稿、构建
  arona-clicker/
    runtime/
      assembly/                  foundation、runtime parts、生命周期接入
      content/                   Runtime 内容协调、目标适配与资格
      save/                      各领域存档装配与版本核对
    contracts/                    隔离运行契约
    services/
      world/                     navigation、visibility、spot
      story/                     content adapter、entry、playback、reward、preview host
      map/                       runtime、encounter/cards/status、effects/receipt、persistence、projection
      operation/                 admission、route、preparation、resolution、session、observation
      economy/ character/ progression/
    state/                        PlayerState 提交和各领域写面
    read-model/                   跨领域聚合读面
  ui/
    infrastructure/               通用挂载、导航、更新、交互、主题
    game/                        world/ story/ contacts/ inventory/ map/ operation/
    authoring/
      workbench/                 host、instances、explorer、columns
      datapack-manager/          tool、instance view、commands
      story/                     session、document、canvas、inspector、directory、relations、preview
      world/                     session、entities/init/area/spot/enhancement
      shared-editors/            结构值、条件、Effect、引用选择
    legacy/                      已确认由替代入口承接、仍需过渡的调用
    app/                         UI 装配与应用级路由
```

这是各批次完成后可逐步达到的布局。Story Content 仍可横跨数据合同和领域校验目录，Story Runtime 与 Story Authoring 依各自生命周期组织。公共 barrel 只导出有真实调用方的契约，私有叶子留在所属域。文件迁移同时迁业务状态、绑定、刷新和验证。只要现有命名下仍有直接调用方，保留窄兼容门面，记录对应退出批次。

## 依赖如何判断

| 使用方的需要 | 形式和返回 | 示例 |
| --- | --- | --- |
| 立刻得到事实 | 直接只读查询，说明快照所属会话或版本 | Map Admission 查角色是否可入场 |
| 立即成功或拒绝 | 调用所有者命令，返回领域结果及可恢复错误 | Story 打开、Map 行动、包元信息保存 |
| 多方状态要共同生效 | 明确协调者，准备、校验、安装和发布；失败按既有提交语义恢复 | 地图回合与道具，包应用与恢复 |
| 已经发生的事实 | 用现有事件及顺序，列出同步观察、派生效果等消费者 | 结算后 Stats、Trigger、UI 更新 |
| 消费者要渲染或检查 | 按消费场景投影，携带足够身份、版本与拒绝原因 | Map workspace、Workbench 工具栏、作者诊断 |

领域模块只接收实际所需的查询、命令、写入口、时钟/RNG 等参数，禁止通过对象参数引入完整 GameInstance 或 UIController。普通 TypeScript 工厂和构造器负责组合。无需通用 DI、全局服务定位、基于扫描的注册或通用状态路径修改。公共 Engine 的业务无关边界继续沿现行设计。具体规则见 [架构纪律](../../../ai/guide/conventions/architecture-discipline.md)。

### 装配范围和对外入口

Application 装配优先划清三类句柄。应用/档案级句柄持有 Package Library、配置会话、作者项目接入、主题与根 UI 导航。发生游戏重建时应用先准备下一代 GameInstance，交付候选内容与读档，然后切换 Runtime 端口和对应 UI 绑定，最后回收旧代。Workspace 级挂载由 Workbench 或玩家工作区拥有，Workbench 文档、工具和临时视图受实例生命周期管理。游戏关闭时应用档案继续存续。应用退出先关 UI 工作区、再停 tick 和游戏监听、最后处理存储队列与作者宿主。部分创建失败时只清理该次已创建部件。

| 所属模块 | 对外可调用面的例子 | 留作内部实现 |
| --- | --- | --- |
| Workbench | 显式 Provider 注册、实例打开/关闭、Explorer 请求、临时栏位许可信号 | Manager 记录表、Ribbon 绑定、切换准备状态、焦点和恢复实现 |
| Story / World 编辑器 | Provider 工厂、符合来源身份的文档路由、工作区必要快照 | 私有 Canvas／Inspector／规则适配、标签/草稿绑定细节 |
| Datapack Manager | Tool Provider 工厂及 Settings 需要的配置端口 | 工具选择、Inspector、表单 DOM 和各栏渲染 |
| Package / Authoring | Library、配置、项目、草稿、构建和实际资格端口 | 存盘队列、源合并内部计划、草稿及引用缓存实现 |
| Map / Operation | 指定运行的查询、命令、保存或内容装配合同 | Map owner/Effect 证明过程，Operation Session 安装及结算助手 |

已迁模块随首个真实消费者在 `scripts/check-architecture-boundaries.mjs` 增加局部规则。用小型公开路径清单匹配解析后的相对路径与项目别名，检查静态导入、类型导入与可解析的重导出，诊断写明源、目标及可用公开入口。先限制 Workbench 业务对完整 UIController、Map UI 对私有结算口和跨业务工具的私有视图访问。原过渡 import 保持文件级例外，标出剩余消费者和删除切片，禁止添加目录级豁免。另由局部变体测试证明新增真实 Provider 只须装配登记。GameInstance 兼容 API 的新增逻辑须在评审确认是委派；领域算法随所在模块迁走。现有宏观检查继续执行，无需引入独立分析平台。

## 检查局部施工是否成立

每个成熟模块在现有机制页或就近入口给出职责、状态所有权、公开符号、真实装配位置、直接依赖及几个常见改动的起点。由 Task 的 Read Set 抽查一名未参与设计的施工者，记录所需入口、必须理解的相邻合同及实际读写链，比较同一个需求从旧入口和新入口进来各需要理解什么。

| 探针 | 目标首读与应掌握的状态 | 应能独立解释的拒绝 |
| --- | --- | --- |
| 改编辑包显示名 | Datapack Manager 命令、记录身份、保存回读，Settings 共享启用草案的关系 | 选中的包已变化或记录只读 |
| 加一种 Story 节点属性 | Story Content 合同/规则、Story 作者面板及草稿写入口；如影响运行再读 action host | 字段非法、引用缺失、当前内容只读 |
| 改 Map 卡牌目标选择 | Cards & Actions、Encounter 快照和版本、目标选择合同与测试 | 死亡目标、超出范围或过期草案 |
| 增加作者工具 | Tool Provider 接口、静态装配、工具栏/退出情形 | 打开或离开拒绝时如何回到原文档 |

文件行数可用于定位调查，交付以真实消费者改接与以上可解释范围为证据。沿现有 [Read Set](../../../ai/guide/task-read-set-routing.md) 更新入口。
