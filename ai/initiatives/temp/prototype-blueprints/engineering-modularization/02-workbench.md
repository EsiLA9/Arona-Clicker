# 02 · Workbench、玩家界面与作者工具

0485 将工作台的文件来源落到包记录自身。打开实体可准备只读视图，首次写入才创建缺失的作者基线，包的启用选择仅决定正式运行组合。见 [当前包文件合同](../../docs-830/02-data-and-state/package-io-and-source-layers.md)。

## 第一个作者样本

所有作者样本从 `/game` 进入高级编辑器。本文的 Workbench、Explorer、包管理、Story 和 World 均指该入口中的现用工作区。

在可写的测试包库导入 `datapack-dev/addition_test/`，确认 Base 已启用。用设置选择实际 addition-test 记录并应用。打开高级编辑器，Datapacks 中定位 `00-world.json` 对应的设施 `addition-test:spot:scanner`，点开后进入 World 文档。这里的资源 ID 对应领域定义，来源对应实际安装记录，标签则对应一次浏览实例。把检视面板滚到设施 Tag，记下所选标签、左栏展开和三栏滚动。点包管理，查看相同记录的元信息及启用草案，再回 Workspace。预期标签、检视、滚动和路由恢复；关掉包管理工具后活动文档继续存在。

接着建一个可编辑副本，为它保存显示名和作者。应按实际 `packRecordId` 更新包管理和 Settings 的记录显示，活动游戏定义和启用选择保持原值。若包只读或记录在保存前已被替换，保留原输入及错误，重新取得记录才继续。另一组对照使用 Task 0445 的尚未激活普通记录及有草稿的未激活编辑包。普通 Explorer 从实际运行内容建树，未激活包的草稿经恢复入口打开。显式临时加载后可以加入普通树并显示临时来源。普通渲染与读身份过程都不得加载包。

首个改动点为 `src/ui/controller/controller.ts:createEditorWorkbenchProjection` 和 `src/ui/workspace/editor-workbench.ts:project` 的包管理分支。迁出前后用 `tests/ui/workspace/editor-workbench.test.ts`、`tests/ui/workspace/editor-explorer-service.test.ts`、`tests/ui/workspace/datapack-workspace-state.test.ts` 对照。用实际 DOM 验收滚动、Ribbon、临时左栏和返回。测试样本情况下重开进程可核对持久记录；关闭工具、摧毁外部会话和卸载列是三个独立动作。

## Provider 和宿主的数据

Workbench 宿主持有外部会话、活动 Explorer、布局和共同 Ribbon。扩展现有 `BrowseInstanceManager` 管理所有已打开对象，实例包括 `document` 或 `tool`，宿主只有一个 `activeId`。切到工具就是激活该实例，原文档仍在实例列表。工具通过固定 reuseKey 默认单例，文档按资源身份复用，显式复制时另建实例。活动历史继续由同一 manager 维护，供关闭后选定回退目标。Workbench 退出时依原产品规则保留可恢复实例，需要销毁时由原所属 Provider 处理。

Manager 记录保存视图状态和内容引用。Tool Provider 持有实例选择、筛选和挂载回执，通过环境端口使用共享启用草案。Document Provider 解析来源、打开资格和共享缓冲引用，准备实例私有视图。实际字段输入由内容端口负责，包括非法或未完成的值。Explorer Provider 按领域装配左栏组件，通过结构化请求打开资源。DATAPACK-FILES、IAS 和 STORY 可以各自组合公共树、搜索或专用筛选。`EditorExplorerService` 按 Explorer 与组件标识管理展开、搜索和定位。左栏浏览只更新左栏，显式打开成功后才切换中右栏。见 [文件内容迁移合同](07-file-content-ownership.md)和[编辑器设计](06-editor-internals.md)。

```ts
// 候选签名。复用 BrowseInstance、ResourceOpenRequest、WorkspaceColumnSpec 等现有合同。
type InstanceSeed<S> = { state: S; presentation: BrowseInstancePresentation } & (
  | { kind: 'document'; sourceKey: string; resourceKey: string }
  | { kind: 'tool'; toolKey: string; reuse: 'single' | 'multiple' }
)
type PreparedChange = { install(): void; undo(): void; release(): void }
type PreparedEnter = { route: WorkbenchRouteIntent; change: PreparedChange }
interface InstanceLifecycle<S> {
  inspectLeave(instance: BrowseInstance<S>): Result<void, LeaveFailure>
  prepareLeave(instance: BrowseInstance<S>): Result<PreparedChange, LeaveFailure>
  prepareEnter(instance: BrowseInstance<S>): Result<PreparedEnter, OpenFailure>
  prepareClose(instance: BrowseInstance<S>): Result<PreparedChange, LeaveFailure>
  unmount(instance: BrowseInstance<S>): void
  dispose(instance: BrowseInstance<S>): void
  project(instance: BrowseInstance<S>): EditorWorkbenchBusinessProjection
}
interface DocumentProvider<S> extends InstanceLifecycle<S> {
  readonly key: string
  open(request: OwnedResourceRequest): Result<InstanceSeed<S>, OpenFailure>
}
interface ToolProvider<S> extends InstanceLifecycle<S> {
  readonly key: string
  readonly ribbon: ToolPresentation
  open(request: ToolOpenRequest): Result<InstanceSeed<S>, OpenFailure>
}
```

以现有同步导航为基线，宿主在事务准备、提交和释放期间采用单飞锁。需要异步准备时，每次等待后核对事务、来源及目标资格。异步业务结果携带实例 ID、来源版本和发起挂载的 token。符合文档归属的结果可进入共享会话，只有当前实例与挂载匹配时才刷新 DOM、焦点或滚动。Provider 注册适配负责各实例 state 的类型，Manager 保存统一身份、presentation 和不透明业务会话引用。宿主通过 providerKey 将业务准备、投影和绑定交给拥有者。

| 字段 | 所有者及用途 |
| --- | --- |
| `instanceId` | Manager 分配，标识打开的标签或工具。重绑定时保持 |
| `providerKey + sourceKey + resourceKey` | DocumentProvider 构成复用键。sourceKey 是确切稳定记录或项目来源，resourceKey 是源内资源。临时加载只改变读取资格 |
| `revision / digest` | 数据来源给出，用于刷新与写前校验。元信息合法更新时替换凭据，复用键和活动标签保持 |
| `draftId` | 编辑会话给出，同一来源和资源的标签共享缓冲，各自保存选中节点、滚动。恢复入口以历史记录定位来源，历史冲突需要显式处理 |

恢复先定位明确的内容目标并核对资源、来源、修订及历史冲突。需要改变内容时，由内容端口执行显式恢复，Provider 随后更新实例绑定并协调已开的视图。旧 Runtime 路径可按现有规则显式重绑到运行来源，M04 工作副本独立于有效运行包。记录同一文档新凭据需依可信回执更新，未解释的摘要变化应提示重读。

### 来源资格

过渡阶段的运行内容端口返回确切记录、当前代次和 `browse / edit / recover` 规则。运行投影从实际生效内容取树，显式临时加载记录带临时标记，来源失效可从恢复入口读原因。M04 作者投影用文件版本建目录，浏览和写权限取自工作副本，在游戏未启动时照常可用。所有 lookup、列表、搜索和投影只读。源切换和临时加载使用明确命令。打开前和实际写入前重取对应资格。

### 打开、切换和失败的顺序

1. Explorer 行、引用导航或“返回当前选中项”发出结构化请求。组合处按已有请求类型与来源路由给拥有该资源的 Provider。注册表在 UI 装配入口显式提供，单元新增只触及所在实现和该装配入口。
2. 宿主捕获活动实例、路由、临时栏位及焦点。先用 `inspectLeave` 只读检查，再准备目标引用、列和路由。显式内容恢复独立提交。目标可用后才执行旧实例的 `prepareLeave`。现有 Story `beforeLeave` 拆为调用内容端口持久化和界面清理。已经成功持久化的结果继续有效。旧预览、选中节点、弹窗、焦点和 DOM 仍由旧实例持有。
3. 宿主可撤销地安装目标栏位及绑定，再提交路由、活动 ID 与历史。旧 DOM 与绑定保全至提交点，目标任意部分失败时逆序释放其监听并恢复旧快照。旧 Provider 的可逆离开变化由自身撤销，已经持久化的草稿继续有效。目标成功后以 `commitLeave` 结束旧预览及弹窗，以 `unmount` 释放挂载，以 `dispose` 最终销毁被关闭的实例。清理异常单独报告。
4. Explorer 以注册项提供树、只读资格及结构化打开请求。切树只更新左栏和定位。包管理固定业务左栏沿用 Provider 策略。临时覆盖许可关联实例与激活代次，结束或失效时由宿主恢复原树与滚动。允许挂起的场景回到实例时重新核对并签发许可。ExplorerService 持有查询、展开、树选择和定位意图，实际 DOM 滚动和焦点由宿主统一管理。
5. 关闭活动实例先准备回退目标与关闭资格，切换成功才移除实例并最终 dispose，失败时原实例仍活跃。关闭背景实例不切换路由。临时卸载与最终 dispose 各自幂等。已有草稿按各自持久化行为保留。结束外部会话时保存返回路由和主题快照，清理一次挂载。

对 `dispatchEditorResource`、`activateEditorBrowseInstance`、`closeEditorBrowseInstance` 的真实调用做入口盘点，分别改到通用宿主操作或拥有者命令。目录视图可保留独立 Provider，即使它与 Story 共用静态数据能力。完成后中央类型判断应只表达通用 Provider 查找、未知权限和宿主状态，Story/World/包管理分支和暂存条件应消失。使用已有 Workbench 状态做短期适配，避免同时引入第二个 BrowseInstanceManager。

## 业务模块的接管顺序

| 业务模块 | 接管的数据和动作 | 第一个实际迁移入口 | 兼容和退出 |
| --- | --- | --- | --- |
| Datapack Manager | 三栏视图、筛选与记录选择、元信息输入及回执、启用草案读写；工具模式、活动滚动由 Tool 实例生命周期维护 | `createWorkbenchDatapackManagement`、`refreshDatapackWorkspace`、`datapack-workspace-state.ts` | Settings 与 Workbench 对同一启用草案读写，共用 narrow PackCatalog 查询/命令。工具选择和 Settings 选项各守原语义 |
| Story Authoring UI | 文档会话、选中节点、字段、草稿/恢复、Story Directory 与预览状态 | 现有 `storyEditor.businessProjection`、`prepareManagedBrowseActivation`、`storyEditor.explorerProvider` | 原演出/播放器通过预览端口复用。实例和资源打开只保留 Provider 接线；旧只读入口迁出后再退役 |
| World Authoring UI | IAS 浏览、Init/Area/Spot/Enhancement 表单、归属和恢复定位 | `createWorldEditorBusinessProjection`、Controller World 激活分支、`src/ui/runtime-editor/actions.ts` | 先迁一个真实 World 文档及恢复。仍有用的热写和导出维持相同入口语义，分能力退出 |
| Game World / Story / Contacts | 各自路由、玩家读面、动作、焦点和信息回顾。AreaMap 相机及交互归 Game World | `src/ui/workspace/area-map-controller.ts`，Story、Contacts 现有 workspace | 保持全局协调的移动限制和 Story 通道焦点，由 Game Runtime 提供事实并经应用栏位投影 |
| Game Map / Operation | 工作区状态、卡牌动作、关系展示、计划版本和拒绝投影 | `controller-actions-operation.ts`、`components/map/`、`map-relation-interaction.ts` | R03 先供窄 Runtime 端口。现有玩家入口从 `UIContext.game` 大面切换成专用读写适配 |
| Game Inventory 与其他工具 | 库存、动作触发和可用性。UI 私有选择和 Runtime 消耗分开 | 按实际 Navigation 与视图查直接调用，先迁一个有真实消费者的页面动作 | 遵守领域写入和 Stats 契约。共享组件只接受渲染和动作所需输入 |

公用设施按寿命装配。应用级负责根导航、主题、前景互斥、公告与公共弹窗宿主。Workspace 级负责列实例、区域失效及挂载调度、栏位宽度和 Explorer。实例级拥有绑定 AbortController、焦点/滚动、临时栏位许可与传入的局部刷新能力。业务模块提供投影、动作和订阅需求。Workspace 卸载时回收其列和监听，应用关闭时再释放应用设施。保留 DOM 稳定性，在主列重新渲染前验证 caret、滚动和弹窗卸载。游戏内 UI 按现有宽屏鼠标场景施工。

元信息动作可首先包装现有 `AronaClickerRuntime.updateEditingPackMetadata`，发出 `packRecordId`、编辑值及可用的源版本凭据。读取身份和权限发生在提交时，成功结果用保存后读面回显。现有 `controller-actions-datapack.ts` 在保存前读取旧 `contentDigest`，成功后调用 `storyEditor.reconcilePackMetadata`。迁接时让包管理返回原记录和更新后的身份/摘要，由应用显式调用 Story 的来源刷新端口，确保文档已经编辑的内容及恢复项跟随合法摘要变化。同样身份重新保存或失败时分别沿已有草稿保留规则。包应用和源文件写回有各自的入口。Content/Authoring 的合同见 [03](03-content-authoring.md)，旧编辑能力的退出证据见 [R06](05-staged-roadmap.md)。

现有元信息命令会去除输入首尾空白，以记录 ID 排除同时保存，将 manifest 的 name/author 和 Datapack.name 一起更新，清空旧摘要以便重算。`queuePackSnapshotWrite` 串行调用存储，失败时现有命令按记录是否已被后续更新选择恢复原记录或只补偿元信息。迁移 UI 时复用它，并继续按完成后选中记录与实例判断刷新。作者只切到其它包时，成功回执仍归原记录。作者同一位置已经输入另一份值时，保留较新的输入。记录被替换时显示需核对的失败状态并刷新列表。
