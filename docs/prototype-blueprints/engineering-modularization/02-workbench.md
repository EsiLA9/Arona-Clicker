# 02 · Workbench、玩家界面与作者工具

## 第一个作者样本

在可写的测试包库导入 `datapack-dev/addition_test/`，确认 Base 已启用。用设置选择实际 addition-test 记录并应用。打开高级编辑器，Datapacks 中定位 `00-world.json` 对应的设施 `addition-test:spot:scanner`，点开后进入 World 文档。这里的资源 ID 对应领域定义，来源对应实际安装记录，标签则对应一次浏览实例。把检视面板滚到设施 Tag，记下所选标签、左栏展开和三栏滚动。点包管理，查看相同记录的元信息及启用草案，再回 Workspace。预期标签、检视、滚动和路由恢复；关掉包管理工具后活动文档继续存在。

接着建一个可编辑副本，为它保存显示名和作者。应按实际 `packRecordId` 更新包管理和 Settings 的记录显示，活动游戏定义和启用选择保持原值。若包只读或记录在保存前已被替换，保留原输入及错误，重新取得记录才继续。另一组对照使用 Task 0445 的尚未激活普通记录及有草稿的未激活编辑包。普通 Explorer 从实际运行内容建树，未激活包的草稿经恢复入口打开。显式临时加载后可以加入普通树并显示临时来源。普通渲染与读身份过程都不得加载包。

首个改动点为 `src/ui/controller/controller.ts:createEditorWorkbenchProjection` 和 `src/ui/workspace/editor-workbench.ts:project` 的包管理分支。迁出前后用 `tests/ui/workspace/editor-workbench.test.ts`、`tests/ui/workspace/editor-explorer-service.test.ts`、`tests/ui/workspace/datapack-workspace-state.test.ts` 对照。用实际 DOM 验收滚动、Ribbon、临时左栏和返回。测试样本情况下重开进程可核对持久记录；关闭工具、摧毁外部会话和卸载列是三个独立动作。

## Provider 和宿主的数据

Workbench 宿主持有外部会话、活动 Explorer、布局和共同 Ribbon。扩展现有 `BrowseInstanceManager` 管理所有已打开对象，实例包括 `document` 或 `tool`，宿主只有一个 `activeId`。切到工具就是激活该实例，原文档仍在实例列表。工具通过固定 reuseKey 默认单例，文档按资源身份复用，显式复制时另建实例。活动历史继续由同一 manager 维护，供关闭后选定回退目标。Workbench 退出时依原产品规则保留可恢复实例，需要销毁时由原所属 Provider 处理。

每个 Provider 的状态存放在 manager 记录所引用的业务会话中。Tool Provider 收到实际实例，可持有该实例的选择、筛选、滚动和异步回执。它通过环境端口取得共享启用草案。Document Provider 持有来源绑定、数据草稿端口和实例私有视图。Explorer Provider 描述指定树，并通过结构化请求打开资源，`EditorExplorerService` 继续处理展开、搜索和定位。活动 Explorer 与活动实例各自独立。详细的 Story/World 内部构造见 [编辑器设计](06-editor-internals.md)。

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

建议先以现有同步导航为基线。保存或 I/O 可返回 Promise 并通过工具自身状态驱动刷新，异步结果携带工具或文档实例 ID 和打开时的记录版本。离开后到达的结果可更新相同记录的数据真相，不能触发旧实例的聚焦和旧 DOM 刷新。Provider 每个实例 state 的类型由注册适配负责，Workbench 管理器持有统一身份、presentation 和不透明业务会话引用。应用装配在 Provider 注册时封装类型绑定，宿主运行时用 providerKey 将记录交还其拥有者。挂载短期事件绑定使用现有 AbortController／卸载机制。

| 字段 | 所有者及用途 |
| --- | --- |
| `instanceId` | Manager 分配，标识打开的标签或工具。重绑定时保持 |
| `providerKey + sourceKey + resourceKey` | DocumentProvider 构成复用键。sourceKey 是确切稳定记录或项目来源，resourceKey 是源内资源。临时加载只改变读取资格 |
| `revision / digest` | 数据来源给出，用于刷新与写前校验。元信息合法更新时替换凭据，复用键和活动标签保持 |
| `draftId` | 编辑会话给出，两个标签可共享草稿，各自保存选中节点、滚动。恢复入口以 draftId 解析当前来源 |

草稿恢复后转到运行来源，由 Provider 执行显式 `rebind(old, acceptedSource, expectedRevision)`。校验资源、草稿及目的身份，更新实例绑定并协调已开同资源标签。如有目的实例，保留两个显式复制实例或按正常复用规则聚焦既有实例，保留当前草稿和来源确认结果。记录同一文档新凭据需依可信的元信息回执更新，未解释的摘要变化应提示重读。

### 来源资格

运行内容端口返回确切记录、当前代次和 `browse / edit / recover` 各自的允许或拒绝原因。普通 Explorer 从实际生效内容取树，显式临时加载的记录可带临时标记进入。有效内容无已知记录时可按既有产品行为浏览。已有未激活草稿从恢复入口取同一 draftId，恢复入口保留来源失效原因。未激活普通包和启用草案只出现在管理或适用的配置视图。所有 lookup、身份、列表、搜索和投影调用只读；源切换和临时加载使用明确按钮下的命令。打开前及实际写入前重取资格。未注册、失效、只读和此处只能恢复应返回不同结果供用户继续。

### 打开、切换和失败的顺序

1. Explorer 行、引用导航或“返回当前选中项”发出结构化请求。组合处按已有请求类型与来源路由给拥有该资源的 Provider。注册表在 UI 装配入口显式提供，单元新增只触及所在实现和该装配入口。
2. 宿主捕获活动实例、路由、临时栏位及焦点。先用 `inspectLeave` 只读检查，再准备目标来源、恢复数据、列和路由。目标可用后才执行旧实例的 `prepareLeave`。现有 Story `beforeLeave` 拆为草稿保存准备和界面清理。准备允许成功持久化草稿以及采集滚动，保存成功形成的持久结果继续有效。旧预览、选中节点、弹窗、焦点和 DOM 仍由旧实例持有。
3. 宿主安装目标的可逆绑定，再提交路由、活动 ID 与对应栏位。目标绑定或提交失败时，按相反顺序撤销已安装部分并释放未安装准备，恢复旧活动 ID／路由／栏位和焦点。旧 Provider 的可逆离开变化由自身 undo 恢复。确认目标可用后才卸载旧绑定、结束旧临时预览或销毁临时弹窗。卸载失败按清理错误记录，活动切换结果仍可查询。准备和撤销均不能销毁原会话。
4. Explorer 切树只更新左栏和定位，不触发文档打开。包管理临时拥有业务左栏；Story Preview 只能在拥有临时会话令牌时替换左栏。宿主根据已有作用域保存并恢复 Explorer 和列状态；退出或失效后撤销 override。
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
