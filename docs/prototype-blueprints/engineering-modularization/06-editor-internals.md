# 06 · Story 与 World 编辑器内部构造

0485 下的 Story 与 World 从包记录的作者文件投影声明，与 JSON 共用文件写入与恢复。本文涉及旧草稿服务的内容保留为迁移设计。见 [当前编辑器合同](../../docs-830/07-tooling/runtime-editor-and-project-checks.md)。

本页规定现有作者编辑器完整迁移的内部装配。宿主生命周期和来源资格见 [Workbench](02-workbench.md)，工作副本、文件编辑和全量应用见 [作者环境](03-content-authoring.md)。旧热改仅承担迁移前的入口兼容。

## Story 的装配与依赖

```text
authoring/story/
  provider.ts / workspace.ts          Workbench 适配、装配、局部区域协调
  session/                            document-session、instance-state、source-binding
  document/                           快照、节点操作、字段命令、撤销与校验
  canvas/                             节点视图、选择、拖动、剪贴板、内联操作
  inspector/                          属性、字段绑定、错误/字段定位
  directory/                          目录、Entry、放置与实体验证
  relations/                          正反引用、Flag、候选与打开请求
  preview/                            请求编译、独立试播会话、视图与清理
```

UI 装配处以来源资格、Story 来源快照、Draft、引用查询、预览启动和 Workbench 导航端口创建 `StoryProvider`。Provider 打开时取得或复用 `StoryDocumentSession`，用它与私有 view state 创建实例；活动实例挂载时由 `StoryWorkspace` 构建 Canvas、Inspector、Relations、Directory 及 Preview 的视图适配。内层叶子只接自身视图数据和命令，Workspace 负责局部挂载、订阅、焦点请求与 Ribbon。Directory 有作为独立文档的 Provider 时共用 directory 子模块，实例和关闭规则仍由宿主统一处理。

| 子模块 | 持有的状态 | 公开工作面和迁入位置 |
| --- | --- | --- |
| Source Binding | 逻辑资源、确切来源、接受的 revision/digest、draftId；观察来源失效或重绑定 | 解析打开、重取资格、明确重绑定；`pack-source.ts`、`identity.ts`、`recovery-tree.ts` 及 Controller 的来源选择/恢复 |
| Document Session | 统一文件内容的句柄、派生快照和订阅。M04 持有源、缓冲、原始字段输入和撤销 | `read/dispatch/subscribe`；迁移期复用现有 Story 草稿端口。完成切换的包退出 `persistence.ts` 旧写入口。见 [文件内容迁移合同](07-file-content-ownership.md) |
| Instance State | 当前节点、检视标签、滚动、视图模式、打开的对话框及暂定选择 | view 状态及快照恢复；`workspace-session.ts`、Controller 的 remember/restore 状态。临时拖动或输入缓存寿命随相应挂载 |
| Canvas | 指针拖动反馈、暂定坐标、节点选择意图 | 读节点投影，发送移动、删除、复制、粘贴、排序、内联编辑命令；`scene-view.ts`、`node-clipboard.ts`、`node-context-menu.ts`、`inline-text.ts` 及 `bind()` 的对应事件 |
| Inspector | 字段 DOM 绑定、未提交的编辑输入、错误焦点、局部对话框 | 读选中实体和字段模型，发送字段替换意图；`property-fields.ts`、`property-model.ts`、`property-options.ts`、`condition-*`、卡片渐变对话框 |
| Directory | 目录查找、放置、排序及 Entry 编辑面；实质定义由文档命令写 | `directory-instance.ts`、`directory-management*.ts`、`entry-activation.ts`、Controller 中目录管理和相关绑定 |
| Relations | 指定来源和草稿版本的引用投影、Flag 搜索和待定位结果 | `relations-model.ts`、`relations-view.ts`、`reference-navi.ts`、`flag-catalog*.ts`、`local-flag-navi.ts`；输出打开及字段定位请求 |
| Preview | 固定请求、独立播放器句柄、预览计时器、回到编辑区的焦点与滚动 | `preview-view.ts`，迁 `startAuthoringPreview/updateAuthoringPreview/closeAuthoringPreview`。准备失败保留当前文档，切换成功才释放旧预览及临时栏位 |

### 一个改动如何穿过子模块

```ts
type StoryEdit =
  | { kind: 'move-nodes'; positions: readonly NodePositionEdit[] }
  | { kind: 'set-field'; target: StoryFieldAddress; value: unknown }
  | { kind: 'change-directory-placement'; placement: DirectoryPlacementEdit }
  | { kind: 'undo' | 'redo' }
type StoryChange = {
  draftId: string
  revision: number
  changedNodes: readonly string[]
  changedFields: readonly StoryFieldAddress[]
  invalidated: readonly ('canvas' | 'inspector' | 'directory' | 'relations')[]
}
interface StoryDocumentSession {
  read(): StoryDocumentSnapshot
  dispatch(edit: StoryEdit, expectedRevision: number): Result<StoryChange, StoryEditFailure>
  subscribe(listener: (change: StoryChange) => void): () => void
}
```

字段地址从 storyId 或 entryId、可选 nodeId 与相对字段路径解析到实际文件、声明位置与文件修订。验证字段类型、引用、结构和期待版本。原始字段输入即使不合法也保留在同一文件缓冲，编辑、撤销、重做与诊断返回共享修订。移动操作开始和移动中只改 Canvas 的反馈坐标，放开才提交所有节点的一次移动，取消或同时发生撤销时丢弃交互反馈并重读快照。Inspector 收到局部通知，Canvas 仅在涉及投影的数据变化时更新对应节点。关系索引按文件版本刷新，迟到结果不可劫持当前焦点。关系跳转发出资源请求，成功挂载后由目标 Inspector 查字段位置并定位。已删除节点或未知字段报告具体原因。

文件变更、工作副本持久化和游戏应用分别返回自身结果。预览捕获固定工作版本、节点或 Entry 与启动方式，请求 [隔离试播](04-runtime-domains.md)，来源变化只标记预览输入已旧，可由作者明确重启。Canvas、Inspector 和 Relations 互不持有彼此控制器。当前 `StoryEditorController.bind` 内的事件按拥有者迁到各区域；每个模块用自身 abort/unsubscribe 清理。旧控制器在过渡期只转发挂载及公共导航，最终 UIController 只启闭 Workbench 与应用级路由。

### Story 完整接管的范围

用 `addition-test:story:welcome` 的节点属性或可编辑副本先验证编辑、撤销、只读和恢复。完整接管还覆盖节点创建、删除、移动、排序、剪贴板、内联文本、全部既有属性与条件/动作工具、Flag、Entry 和目录动作、引用定位、只读来源、暂存/恢复、实例切换、预览及局部刷新。按上述迁入表维护现有动作清单，每项给出新入口和负责模块。前后台草稿共享、独立滚动、草稿恢复、持久化失败均须在真实文档中验收。旧 `bind` 分支、状态副本和大对象注入在对应能力交付中删除。

## World 的公共工作面与实体适配

```text
authoring/world/
  provider.ts / workspace.ts          来源／实例绑定、区域装配和打开请求
  session/                            实体编辑会话、恢复、提交与回执
  entities/init/                      世界线及初始对象
  entities/area/                      区域、设施列表及关联地图
  entities/spot/                      设施购买、升级、功能与动态 Tag
  entities/enhancement/               增强和效果
authoring/shared-editors/              条件树、Effect/动作、引用选择、结构值编辑
```

World Provider 基于 `world-browser-provider.ts` 已有的资源请求和浏览 seed 扩展，打开明确 `WorldDocumentRef`。装配处为 Init、Area、Spot 和 Enhancement 提供各自实体适配器，仅在注册时依 `kind` 分派。适配器把定义投影成普通字段、结构化字段、专用区块和可用动作，拥有自身要校验的领域行为。Workspace 组合公共头、三栏、来源、草稿状态、诊断和动作反馈。同一个 Session 支持只读有效内容、显式运行编辑、恢复草稿，以及后接作者源。源身份与 mode 一并传到写入端口。

R01-B2 先迁 Init、Area、Spot 的文档身份与恢复。Enhancement 在第二批继续使用现有独立 Runtime Editor 入口，由 R02-C 将其接入 World 文档和实体适配器。World 普通文档按 Provider、稳定来源与规范资源键复用，摘要及运行版本只参与校验。恢复数据先由 Provider 准备，再提交活动实例与路由。

```ts
interface WorldEntityEditor<T> {
  read(ref: WorldDocumentRef, source: WorldSourceRead): Result<EntitySnapshot<T>, OpenFailure>
  describe(snapshot: EntitySnapshot<T>): WorldDocumentView
  plan(snapshot: EntitySnapshot<T>, intent: WorldEditIntent): Result<EntityEditPlan<T>, FieldIssue[]>
}
type WorldSave =
  | { kind: 'draft'; ref: WorldDocumentRef; expectedDraftRevision: number }
  | { kind: 'source'; draftId: string; expectedDraftRevision: number }
  | { kind: 'runtime'; target: RunningWorldBinding; expectedActiveRevision: string }
```

Session 负责预期版本、权限、脏状态、来源变动、撤销及专用回执。Init 定义接初始区域、开始剧情、条件及购买。Area 接 Init 归属、邻接、默认设施、地图落点和区域呈现。Spot 接 Area 归属、现有购买/升级、设施功能及局部回收；Enhancement 接当前合法效果及规则。跨实体打开走通用资源请求，实体编辑必须在所属适配器校验归属；跨实体事务有专用领域命令。共用条件树／Effect 编辑器接 `value + fieldContext + candidateQuery`，返回确认后的值或取消。Story Entry 和 World Area 等真实用法各用自己的 field adapter 负责合法字段、诊断及持久化。共用编辑器也可对照两边的限制和“恒为 True”语义，统一控件前先明确各域能力。

公共字段初版从 `runtime-editor/form.ts`、`definition-descriptor.ts`、`reference-options.ts` 迁。共享结构化控件以 `dsl-editors.ts`、`condition-target-editors.ts` 与 Story 条件编辑为基础。World 的运行草稿、恢复和导出从 `state.ts`、`persistence.ts`、`recovery-tree.ts`、`pack-export.ts` 接入同一会话。原 `actions.ts` 中按实体分支迁所属命令，通用打开和刷新留在 Workspace；冻结查询入口继续随现有政策管理。

首样本用 scanner 从 IAS、Datapacks 及恢复树进入。0451 验证现有编辑行为和宿主失败回退，M04 接入后进一步验证所有入口定位同一个文件缓冲，编辑与游戏应用通过 0454 固定版本衔接。完整交付覆盖四类现有实体、现用 CRUD 与字段/引用/条件、切源和只读、内容恢复、应用、导出和仍在使用的启动器动作。先盘点每个真实消费者与现有动作，按包切换写入口，退出原运行草稿及实体回写。新增第五类实体只提供领域解释、表单、导航装配及该领域测试，并凭实际位置获得共同内容能力。
