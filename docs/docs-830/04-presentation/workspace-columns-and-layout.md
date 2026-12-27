# Workspace 栏：复用、装配与实例更新

本文回答：如何在另一工作区或普通容器中使用已有栏，配置顺序、宽度和返回行为，并保持显示实例隔离。页面路由与单层返回位置见 [[workspace-route-lifecycle]]。

## 装配入口

共享工作台通过 `WorkspaceFrameSpec.columns` 声明有序栏数组。数组顺序决定位置，每项的 `width` 是一个标准 CSS Grid track，支持固定长度、百分比、fr、minmax、calc 等；缺省为 `minmax(0, 1fr)`。多 track 字符串、repeat 和声明分隔符不作为单栏宽度接受；需要多栏时增加数组项。隐藏栏连同其 track 一起过滤，零栏输出空态。

原来的三栏宽度变量仍用于现有页面的默认设计，Operation 保持原有三段比例。调用方可以覆盖任意栏的 width；超出容器的最小总宽通过 Frame 横向滚动承载。`slot` 保留作旧外观与 `refreshPanels()` 的语义别名，不是实际位置。

`renderWorkspaceLayout()` 仍是内容工具的纯布局入口，不生成游戏主题宿主。`renderWorkspaceFrame()` 负责有主题的栏外壳，并可向 `UIContext.workspaceColumns` 收集装配定义。旧 left/center/right 对象只在共享 Frame 的兼容边界转换，Next 区域页独立维护三栏。

## 页面尺寸与栏结构

`renderWorkspace()` 的 Shell 依次容纳 topbar、`.workspace-page-content` 和页脚。页面内容区负责剩余高度、最小尺寸与顶栏下的 16px 间距；Frame 仅负责网格几何和超宽滚动，嵌入普通定尺寸容器时不增加页面间距或视口高度。Map / Map Entry 的业务 wrapper 保留路由及更新身份，沿用页面内容区提供的尺寸。

每个栏根是唯一的 Panel / Presentation 表面。背景与 `.presentation-host-content` 继续保持直接子层；content 内的 `.workspace-column__slot` 按纵向组合可选 `header`、`content` 正文与可选 `footer`。头部和固定操作区在正文滚动范围外，无内容时不生成空插槽。`actions` 仍是事件回调字典，与 `footer` 内容无关。

需要在正文视口上固定定位的内容可提供 `bodyOverlay`：共享 `.workspace-column__viewport` 包住原有滚动 body，并将该层作为其同级节点；标题、页脚仍在视口外。该包装层不拥有滚动，不改变原 body 的滚动身份。Story 编辑器用此入口承载逐节点开启的演出编辑层，未提供该字段的栏保持原结构。

`scroll: 'auto'` 让正文自身滚动；`content` / `none` 让正文作为可收缩宿主，由内容中的专用区域滚动或处理交互。队伍、资源等多个滚动区可共存，动态增删或排序时应各自提供稳定的 `data-scroll-key`；Map 的既有 `data-map-region-key` 也可作身份。快照按栏实例与区域身份恢复，父栏不接管嵌套子栏的滚动区；聊天阅读与贴底继续由 FlowScroll 管理。

## 定义、业务绑定与实例

| 字段 / 标识 | 含义 |
| --- | --- |
| `definitionId` | 可复用栏的种类，例如 chat、contacts、character |
| Frame `id` | 工作区设计和样式标识 |
| Frame `instanceId` | 可选挂载命名空间；缺省使用 id。同一设计同时出现两份时应分别指定 |
| 栏 `key` | 当前装配内的稳定 key；重复会报错，不因换序而改变 |
| `columnInstanceId()` | 命名空间和编码后的 key 组成的 DOM/更新身份 |
| `bindingKey` | 当前业务绑定身份，例如角色 owner；更换后旧挂载 token 失效 |
| `hostId`、`themeScope`、`workspaceOwner` | 表现查询、继承与来源；不是 DOM 实例身份 |

栏根节点已有 `data-column-instance`、`data-column-key`、`data-column-binding` 等元数据，没有增加额外面板 wrapper。`data-column-origin` 让来源工作区的栏样式可在另一宿主中保持；背景、几何和标题仍复用原 Presentation 入口。宽度变化可能自然引起换行，不承诺不同宽度下逐像素一致。

## 复用真实内容

工作台通过 `src/ui/workspace/workspace-columns.ts` 挂载栏实例。聊天正文由 `src/ui/columns/chat-content.ts` 提供，联系人对话使用 `src/ui/components/character/contacts.ts`。宿主提供业务数据与动作，并在退出时释放绑定。可运行的双栏、重排与回调示例见 `tests/ui/workspace/content-columns.test.ts`。

Next 玩家页由 `src/ui/components/world/next-area-page.ts` 装配区域导航、聊天与设施。切换右栏时保留聊天流，打开通讯录后返回原区域。相关测试见 `tests/ui/controller/controller-tab-linkage.test.ts`。

## 导航与 DOM 生命周期

`onBack` 的优先级为单栏挂载显式覆盖、栏自身回调、Frame 默认回调。`null` 明确禁用返回。`data-column-back` / `data-workspace-back` 由实例捕获处理，一次点击只执行一个结果；没有动作时隐藏对应按钮。`backSelector` 可指定已有栏的其他返回入口。栏内退一级和退出 Workspace 使用不同回调，不新增 history stack。

游戏 Controller 收集原页面的默认返回适配，继续通过 `disposeWorkspace()`、Area/Map Entry 原返回入口执行会话与主题清理。跨工作区复用时可以覆盖这些结果，不需要先进入栏原所属页面。

`WorkspaceColumns.mount()` 以 key 协调 DOM。换序移动原列根，改宽度只更新 grid。内容变化且定义和绑定键一致时，更新栏内 DOM，沿用列根和挂载 token。定义或绑定键变化时更换列根并分配新 token。`bind(root)` 可返回清理函数。替换、移除、dispose 时释放对应监听或订阅。调用方通过绑定和 token 管理实例自己的异步工作，共享业务流不随某份显示卸载而取消。

`adopt()` 把字符串渲染出来的 DOM 接入相同的实例生命周期，不再创建第二套渲染调度器。`ColumnToken` 包含实例与 generation；旧挂载/旧绑定的 update 不能覆盖新实例。

## Controller 更新与兼容边界

普通页面统一通过实例更新，不再为 Character、Contacts、Story、Settings、Inventory 各维护一套 region 替换方法。`requestColumnRefresh(instanceId)` 仍走现有 UIUpdateDispatcher；请求携带 Surface token 与 Column token。`refreshPanels()` 将旧语义别名转为当前栏实例，Datapack 合并栏通过 `panelAliases` 声明旧 center 刷新应交给哪一栏。

目标缺失先恢复所属栏，Frame 缺失再在当前 shell 中恢复工作区；启动或 shell 不可用时才退回全页渲染。替换前关闭范围内浮层，替换后绑定动作并恢复焦点/滚动，范围外 DOM 保持。

App 重绘只释放其替换范围内的栏，外部容器中仍连接的栏继续登记；Controller 销毁时再释放全部实例。

`updates: 'external'` 标识专用 keyed 更新路径：Shop、Map、Map Entry、Area Map、Operation 继续由其交易/地图/行动协调器更新内部区域。Story Editor E0 同样声明此模式，以作者节点身份局部协调三栏，固定输入使用共享 footer；普通编辑不替换整栏。它们的专用业务编排没有被替换成通用栏调度。未来将复杂栏嵌入新宿主时，仍需为其具体业务动作和协调器设计绑定，不能只复制 HTML。

### 编辑器模式与浏览实例

Story／StoryEntry 与 World 通过 `editor-workspace.ts` 在游戏页面内装配可切换的编辑器外壳。经典模式显示游戏顶栏和底栏；高级模式占满视口，使用场景工具组、实例条、工作类型栏和状态栏。正文节点插入仍位于 Story 中栏。试播和目录管理可以请求临时三栏布局，退出时恢复基础布局。Frame 始终是独立宿主的直接子项，外壳更新走对应编辑器的局部协调。

公共交互由 `bindEditorWorkspace(root, signal, binding)` 一次装配：它内部绑定 Ribbon 与栏宽拖动、退出命令和清理生命周期。Ribbon 不再提供布局预设：上一位置、新建实例、当前业务工具与声明版本、主题和返回游戏按组排列。文档带只管理各已打开实例。业务传入可用边缘及 `onBeforeViewChange`、`onViewChange`、`onModeChange`、`onExit` 回调；回调只处理业务刷新、滚动恢复和退出门禁，不负责组织公共控件的绑定顺序。程序化布局命令走 `setEditorWorkspaceView()`，使公共布局状态、shell 属性、轨道宽度和业务滚动钩子保持同一顺序。

公共框架表现位于 `src/ui/css/editor-workspace.css`，公共目录树与悬浮滚动条位于 `src/ui/css/editor-directory.css`，Review 字段基础样式与 Story／Runtime 共用条件引用选择器位于 `editor-shared.css`。共用条件引用项使用 `.editor-list-item`、`.editor-empty`、`.editor-actions`；Story 自身继续使用 Story 专有的行、空状态和操作类。`surface-styles.ts` 为 `world-editor` 只加载两份编辑器公共样式；`story` 先加载公共样式，再加载 `story-editor.css` 中的正文、节点、Entry、试播及属性编辑样式。公共目录 DOM 使用 `.editor-directory-*` 选择器，不依赖 Story 专有树类；正式高级编辑器仅展示目录树及必要创建/管理命令，搜索与筛选的统一状态与查询投影仍保留，资源选择器的搜索不受影响。统一箭头、实体图案与齿轮由公共 SVG 服务输出。样式迁移不改变栏内容更新策略：Story 保留 `patchEditorDOM()` 和 keyed 栏位协调，World 保留摘要区域的局部刷新。

高级编辑器的唯一布局 owner 是 `editorLayout` (`EditorLayoutService`)。它统一持有工作区视图、Ribbon 密度及左右栏期望宽度。打开时使用高级编辑器三栏，不恢复旧布局预设；密度和栏宽继续从 `acprogram.editor-layout.v1` 恢复，默认左 300px、右 320px。Story/World 和 Story 浏览实例不再保存布局副本。

`EditorLayoutService` 保存用户期望宽度；布局服务按当前可用空间计算实际轨道。窗口变窄时左右轨道按比例压缩，为中栏预留 340px 和栏间距；ResizeObserver 只重算实际宽度，不改写持久期望值。拖动某一分隔线时，上限按另一侧当前实际宽度计算；用户松开后才保存该侧期望宽度。双击恢复该侧默认期望值，取消拖动恢复原值。三栏隐藏一侧后重新显示时重新使用其期望宽度。布局选择由全局 service 持有，切换工作类型、内容或实例不会自动改写；显式目录定位可从专注切换到双栏。

#### Workbench 与 Browse Instance Provider

`EditorWorkbench` 持有高级编辑会话、主题、返回位置、`activeExplorerType`、共享 `BrowseInstanceManager` 与公共 `EditorExplorerService`。文档和工具共用唯一的 `activeBrowseInstanceId`，由活动 Provider 的投影声明栏位。切换普通 Explorer 只改变左栏目录视图。工具独占左栏时，从工作类型切回 Explorer 会离开工具视图并保留其实例。游戏界面的装配/跨 Provider 路由入口是 [`UIController`](../../../src/ui/controller/controller.ts)，公共 owner 定义在 [`editor-workbench.ts`](../../../src/ui/workspace/editor-workbench.ts)。

`BrowseInstanceManager<TState>` 只管理不透明的 Provider record、顺序、激活、复用、复制、关闭和 active ID。准备失败不提交活动切换。数据包管理是一个可复用的 Tool 实例，自有记录选择和输入状态。[包管理投影](../../../src/ui/workspace/editor-datapack-management.ts)显式声明三栏，[包管理动作](../../../src/ui/workspace/datapack-actions.ts)消费窄端口。工具挂载失败会恢复原活动 ID、焦点和滚动，新建失败实例被释放。离开 Story 时先保存草稿，切换成功后才关闭旧预览与临时交互。合法完成的持久化保存继续有效。共享 Manager 及业务记录类型见 [`editor-browse-instances.ts`](../../../src/ui/workspace/editor-browse-instances.ts)。

| Provider | 资源身份与初态 | 生命周期策略和业务边界 |
| --- | --- | --- |
| Story / StoryEntry | [`storyBrowseIdentity()`](../../../src/ui/story-editor/workspace-session.ts) 将 kind、resource ID、编辑来源（registry 使用运行包身份）组合成 resource/reuse key；seed 保存目标、初始 visit 和文档元数据。 | [`StoryEditorController`](../../../src/ui/story-editor/controller.ts) 校验资源/来源并执行 draft save gate；激活时恢复该 record 的 Story working state，离开时 capture。复制生成独立 visit/滚动等浏览状态，作者草稿仍由 Story Editor 共享。关闭非末实例可选其他 Provider；末实例关闭保留空 Workbench，退出另走 `closeEditorWorkspace()`。 |
| World | [`prepareWorldBrowseSeed()`](../../../src/ui/runtime-editor/world-browser-provider.ts) 用 `kind:id` 作资源身份，target 与摘要由 World Provider 准备。 | `worldBrowseReuseKey` 固定为 `world-browser`，所以默认单实例复用是 Provider 策略：切换 Init/Area/Spot 更新同一个 Manager record 的 target；它没有独立 World instance ID/集合。关闭走 UIController 的公共 close 入口，末实例留空 Workbench；“退出编辑器”仍独立。 |

Story 的 `StoryEditorController.state` 是活动 Provider 的工作集；Manager 中每条 Story record 的 snapshot 在成功离开/激活边界 capture/restore。Story 草稿和属性编辑缓存不复制到每个 Browse Instance；非活动实例保留自己的目标、访问历史、滚动、右栏页签和来源 visit。不要在新 Provider 中另造一个实例集合或第二个 active ID，也不要把 Provider 内容语义塞进通用 Manager。

#### Explorer Provider 与公共浏览服务

[`EditorExplorerService`](../../../src/ui/workspace/editor-explorer-service.ts) 按 Explorer type 独立持有 query channel、普通/搜索折叠、选中 placement、各滚动 host、focus request 和临时 reveal。`bindColumn()` 处理通用 query、展开、placement 选择与滚动事件；`revealPlacement()` 展开祖先、显露行、滚动并 focus。列由 `WorkspaceColumns` keyed mount 绑定，dispose/replacement 会调用业务 binder disposer。

Explorer 使用 [公共位置契约](../../../src/ui/workspace/editor-explorer-nodes.ts)。各视图提供有序记录，以稳定 `placementKey` 标识每次放置，以 `parentKey` 表达父子关系。`folder` 描述空目录、普通展开与延后挂载等树行为，`resource` 和来源描述可打开的业务实例。一个资源可有多个目录位置，同 ID 的包内容仍按精确来源识别。公共索引校验父子关系，并提供用于搜索和定位的子项与资源位置。

高级编辑器提供 Datapacks、Storys 与 IAS 三个左栏视图。`EditorWorkbench.project()` 使用 [公共栏组件](../../../src/ui/workspace/editor-explorer-column.ts) 生成标题控件、搜索筛选、工具区、目录和滚动宿主。[公共行渲染与分派](../../../src/ui/workspace/editor-directory.ts) 以位置键与动作读取当前投影。同一标题行包含可展开槽、名称与行内操作槽。文件夹名称和箭头都选中位置并切换展开，行内入口打开业务实例并保留当前目录选择，实体叶项通过名称打开。Story 目录管理的内容概览、移动目标树和 Entry 归档目录也复用树投影、行结构和交互入口。各宿主持有自身的选择、草稿与排序状态。

[Datapacks](../../../src/ui/workspace/datapack-explorer.ts) 从包记录构造顶级包根，展开时在同层显示该包定义的 Story、StoryEntry、Init、Area 与 Spot。包内位置带包记录身份，资源打开仍交给 Story 或 IAS 的现有业务入口。打开 IAS 前核对运行定义的所有者和实际包记录。仅在包库可见的条目会说明当前无法打开。

实例主体激活后只更新当前导航已可见行的活动标记。每个实例都有 SVG Logo，组件为缺省图标提供保底。单击 Logo 定位到 Storys 或 IAS，双击定位到 Datapacks 的实际包和资源行。公共定位更新左栏视图，临时展开并露出目标，选中实际行并滚动、聚焦。失败时恢复定位造成的变化。普通 IAS 摘要链接保持当前导航与布局。接入可参考 `StoryEditorController.explorerProvider()`、`describeWorldExplorer()` 和 `DatapackExplorer.describe()`。

Browse Instance 的接入也复用已有 Manager：先按稳定业务资源身份和 Provider 复用策略准备 `BrowseInstanceSeed`，把领域工作状态放入 opaque `state`，再通过 `BrowseInstanceManager.openOrReuse()` / `createPrepared()` 与 Provider 的恢复及保存门禁协调；Provider 提供中右栏、命令和 `BrowseInstancePresentation`，由 `UIController.createEditorWorkbenchProjection()` 统一组合。Story 参考 `storyBrowseIdentity()`、`prepareManagedBrowseActivation()` 和 `businessProjection()`；World 参考 `prepareWorldBrowseSeed()`、固定 `worldBrowseReuseKey` 与 `createWorldEditorBusinessProjection()`。Provider 不另建 active ID/实例集合，也不直接构造公共标签条或左栏。

源码入口：[`workspace-renderer.ts`](../../../src/ui/workspace/workspace-renderer.ts)、[`workspace-columns.ts`](../../../src/ui/workspace/workspace-columns.ts)、[`editor-workspace.ts`](../../../src/ui/workspace/editor-workspace.ts)、[`editor-explorer-service.ts`](../../../src/ui/workspace/editor-explorer-service.ts)、[`story-editor/workspace-session.ts`](../../../src/ui/story-editor/workspace-session.ts)、[`story-editor/sidebar-tree.ts`](../../../src/ui/story-editor/sidebar-tree.ts)、[`runtime-editor/world-browser-provider.ts`](../../../src/ui/runtime-editor/world-browser-provider.ts)。

工作台定位、文档关闭与关系跳转见 [editor-explorer-loading](../../../tests/ui/workspace/editor-explorer-loading.test.ts)、[editor-explorer-structure](../../../tests/ui/workspace/editor-explorer-structure.test.ts)、[entity-document-close](../../../tests/ui/workspace/entity-document-close.test.ts)、[neo-story-relations](../../../tests/ui/workspace/neo-story-relations.test.ts)。

聊天显示各自有滚动 key；同一个业务 stream 可以展示两份，阅读位置互不覆盖。Story 的送达指纹、门控和自动推进仍由共享 ChatStream 按业务流去重。发送和选择从实际窗格的 owner 取目标，不从物理中栏或 Controller 当前选中项推断。

源码：`src/ui/components/shared/workspace-frame.ts`、`src/ui/columns/`、`src/ui/workspace/workspace-columns.ts`、`column-actions.ts`、`src/ui/controller/controller.ts`、`src/ui/update/ui-update-dispatcher.ts`、`src/ui/interaction/scroll.ts`。

栏实例与聊天输入的自动化验证见 `tests/ui/workspace/content-columns.test.ts` 和 `tests/ui/workspace/next-story-input-ownership.test.ts`。视觉效果仍需浏览器验收。
