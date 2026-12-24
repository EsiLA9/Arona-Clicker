# 0901 · UIController 消费面、实际能力与迁移责任（基线 ceab8bc7）

## 结论与口径

对 ceab8bc7 的隔离 Git archive，TS Compiler API 通过实际符号解析而非文件文字搜索确认 **48 个产品文件显式 type-only import UIController**。另有 2 个非同口径实际引用：main.ts 使用 import-type 声明开发全局 __ui，area-map-demo.ts 是合法开发装配 value import；toast.ts 只有注释，不计。自定义类型别名、回调签名和类字段均通过实际符号跟踪，不按 ctrl 变量名猜测。35/48 文件转交完整实例；controller.ts 中共 126 个裸实例交接记录（含内部 helper、WeakMap/Set、赋值和逃逸，不能全部理解成跨模块边）。

下表每行均根据实际 AST 使用位置与原任务主责清单核对；不是新的 48 个 Task，也不是把一组状态包装成 48 个接口。后续接手者沿真实入口和所有者聚合能力。第一数字是识别到的链式直接访问点数（调用、读、写均计），第二是回调内访问；第三是整对象参数/键/属性/赋值/返回传递点；第四是类型推断出的别名/解构点。成员列是访问路径顶层实际集合（详尽子路径、行号及目标函数见机器报告）。同文件内重复调用依然记录，因为它可能涉及不同表面生命周期。

| 文件（相对 src/ui） | 后续责任 | 直接/回调内/整实例转交/别名解构 | 直接成员根 | 实际能力、最终所有者与迁移要点 |
|---|---|---:|---|---|
| components/character/next-gacha-page.ts | 0902→0915 | 2/0/0/0 | game, panelState | 抽卡位置恢复：只读抽卡投影、滚动位置编解码；页面自身持有销毁回调，不要抽卡动作或游戏实例 |
| components/inventory/next-shop-page.ts | 0902→0915 | 2/0/0/0 | game, panelState | 商店位置：店铺/结算区域锚点与滚动会话；会话宿主负责 workspace 生命周期 |
| components/map/next-area-map-page.ts | 0914 | 2/0/0/0 | game, panelState | 区域地图位置恢复：地图会话标识与滚动记忆，独立于地图命令 |
| components/settings/next-settings-page.ts | 0904→0915 | 11/9/0/0 | game, panelState, refreshMountedNextGamePage, requestThemePipeline, toast | 设置选择状态、主题管线请求、当前页刷新、反馈；设置页面自有 section/detail，不读整个 PanelState |
| components/shared/next-datapack-page.ts | 0904→0918/0925 | 20/16/2/0 | game, host, modal, packConfiguration, panelState, refreshDatapackWorkspace, root, selectedDatapackWorkspace, toast | 数据包目录/组合/配置报告与操作、模态和刷新；Binding 应仅存有限页面会话，不缓存 ctrl |
| components/story/next-story-workspace.ts | 0903→0911/0915 | 2/0/0/0 | game, panelState | 故事工作区滚动/定位；只读 workspace 标识与路径，不拿整个 game |
| controller/controller-actions-contacts.ts | 0902/0903→0914 | 128/106/8/0 | bindGachaButtons, commands, disposeShopWorkspace, disposeWorkspace, flushUIUpdates, game, getCurrentSurfaceToken, isNextPlayPageMounted, isSurfaceCurrent, modal, openCharacterWorkspace, openGachaModal, openSpotGachaModal, openSpotShopModal, panelState, refreshCharacterColumns, refreshPanels, refreshWorkspace, render, requestShopWorkspaceRefresh, root, scroll, selectContactsVariant, toast | 角色成长查询/正式命令、通讯录选中与对话、商店/抽卡入口、刷新反馈；跨领域通过明确导航/报价动作而非共享总控制器 |
| controller/controller-actions-datapack.ts | 0904→0918/0925 | 29/29/2/0 | host, io, modal, openPackRecordEditor, openWorkspaceAdoption, packConfiguration, packHasLocalInput, packInteractionBlocked, panelState, reconcileOpenedPackSources, refreshDatapackWorkspace, render, resetDatapackDraft, root, selectedDatapackWorkspace, toast, withDatapackSurface, workbenchContentRuntime | 包目录、采纳、配置会话、工作稿打开、失败提示；命令与页面反馈分开，包工作稿不能经全局宿主透传 |
| controller/controller-actions-gacha.ts | 0902 | 13/11/1/0 | game, getCurrentSurfaceToken, isNextPageMounted, isSurfaceCurrent, modal, panelState, render, returnFromNextGacha, root | 抽卡确认请求、当前世界代际/页面令牌、防重复动作、返回及反馈；先对接抽卡工作区自己的有限资源 |
| controller/controller-actions-inventory.ts | 0902→0914 | 173/130/43/0 | commands, deliverPendingRewardsBeforeStory, disposeWorkspace, enterWorkspaceRoute, game, gamePagePortalDecorator, getCurrentSurfaceToken, isNextPageMounted, isNextPlayPageMounted, isSurfaceCurrent, modal, navigateToService, openEnhancementManager, openGlobalEnhancementSelect, panelState, parkInit, pendingTravelChats, previewRetireInitRun, refreshChatPanel, refreshColumnContaining, refreshCurrentAreaNav, refreshCurrentEnhancementCards, refreshCurrentSpotCards, refreshPanels, render, returnFromAreaWorkspace, returnFromAreaWorkspaceForStory, root, scheduleRender, scroll, toast | 库存排序和使用；设施报价/支付/启用，区域移动与故事交付各用独立命令/查询；保留来源锚点、回执、WorldGeneration 检查与升级反馈 |
| controller/controller-actions-next-area.ts | 0914/0909 | 34/34/0/0 | enterWorkspaceRoute, game, modal, openContactsWorkspace, openStoryWorkspace, panelState, refreshMountedNextGamePage, render, returnFromAreaWorkspace | 区域/设施选中、进入通讯录或剧情、返回上下文；查询投影与 route/refresh 能力从宿主赋值 |
| controller/controller-actions-operation.ts | 0956 | 228/40/168/0 | commands, disposeWorkspace, enterMapEntry, game, getCurrentSurfaceToken, isSurfaceCurrent, modal, openOperationWorkspace, panelState, render, replaceWorkspaceRoute, requestMapWorkspaceRefresh, requestOperationWorkspaceRefresh, returnFromMapEntry, returnFromMapWorkspace, returnMapToEntry, root, toast, toggleMapOverview | 地图/作战候选、计划版本验证、暂存与提交、卡拖拽/焦点、地图进入退出、错误分类与刷新；WeakMap/WeakSet 生命周期键迁至每挂载会话，不以宽接口代替控制器身份 |
| controller/controller-actions-presentation.ts | 0905→0912 | 6/5/0/0 | commands, root, scheduleRender, toast | 实体表现选择/清除命令、DOM 触发、局部重绘和通知；禁止直接给 theme/DOM 模块所有 game 命令 |
| controller/controller-actions-shop.ts | 0902 | 15/7/1/0 | commands, disposeShopWorkspace, flushUIUpdates, game, panelState, requestShopWorkspaceRefresh, root, toast | 展示报价、结算命令、会话销毁、刷新队列与反馈；同一结算场景与确认回执一致 |
| controller/controller-actions-story.ts | 0903→0911 | 129/115/15/0 | chat, commands, deliverPendingRewardsBeforeStory, disposeWorkspace, flushUIUpdates, game, getCurrentSurfaceToken, isSurfaceCurrent, openStoryWorkspace, panelState, refreshChatPanel, refreshPanels, render, root, toast | 开演/推进/结算、输入与 replay 区分、奖励交付、前台聊天/滚动、诊断；StoryView 与当前 surface token 按会话失效 |
| controller/controller-actions-theme.ts | 0905→0912 | 20/19/2/0 | activeEditorTheme, commands, openUserThemeEditor, refreshTheme, root, scheduleRender, serviceThemeOverride, toast | 选择/自定义主题、实体主题槽、主题工作区入口与刷新反馈；不传播整个控制器到惰性样式回调 |
| controller/controller-actions-topbar.ts | 0913/0915 | 45/37/14/0 | disposeWorkspace, game, gamePagePortalDecorator, gamePagePreference, gamePageRenderer, getCurrentSurfaceToken, host, isSurfaceCurrent, modal, mountedSelector, navigateToService, nextSystemReturnService, openNextSystemService, openStoryEditor, openWorldBrowser, panelState, projectNextNavigation, render, renderInitOverview, renderInitSelect, resetDatapackDraft, returnFromNextSystemService, root, selectorPage, storyEditor, themeFloatOpen, themeFloatPos | 顶栏导航、选择页/渲染偏好、服务返回、模态确认、作者入口；路由与命令不要在 DOM 绑定器内互相持有 |
| controller/controller-actions-variant-training.ts | 0902→0914 | 15/1/5/0 | commands, enterWorkspaceRoute, game, panelState, render, root, toast | 培养场景进入、功能可用性、地图来源、route/feedback；绑定 once 的键用页面会话而非 UIController |
| controller/controller-author-adoption.ts | 0918 | 29/21/1/0 | hasUnsubmittedAuthorInput, host, lockWorkspaceAdoption, modal, openWorkspaceAdoption, packConfiguration, packHasLocalInput, packInteractionBlocked, reconcileOpenedPackSources, render, toast, workbench | 工作稿未提交/包有本地输入的门控、采纳预览/锁/提交、错误进度与刷新；保持读已保存与实际运行区别 |
| controller/controller-core.ts | 0907/0908/0911 | 84/1/3/0 | applyUIBehavior, areaMaps, chat, commands, endEditorSession, game, gamePageRenderer, isContentRefreshBatchActive, isNextPageMounted, isNextPlayPageMounted, lastRevealCheck, notificationFallbackRendered, panelState, pendingRewardChats, pendingTravelChats, popovers, refreshChatPanel, refreshCurrentAreaNav, refreshCurrentEnhancementCards, refreshCurrentSpotCards, refreshMountedNextGamePage, refreshPanels, requestShopWorkspaceRefresh, revealFingerprint, root, scroll, started | reveals 指纹/节流与区域失效、轻刷新、会话重置、聊天历史裁剪/恢复；各 owner 保有时钟/指纹/缓存，外层仅调用协调 |
| controller/controller-events.ts | 0907→0908/0911 | 164/153/12/0 | applyUIBehavior, chat, commands, deliverPendingRewardsBeforeStory, game, getCurrentSurfaceToken, host, isContentRefreshBatchActive, isNextPageMounted, isNextPlayPageMounted, modal, navigateToService, nextTheme, openContactsWorkspace, openStoryWorkspace, panelState, pendingRewardChats, pendingTravelChats, popovers, refreshCharacterColumns, refreshChatPanel, refreshCurrentAreaNav, refreshEntityPresentation, refreshLogPanel, refreshMountedNextGamePage, refreshObservedRegion, refreshPanels, requestAchievementRefresh, requestShopWorkspaceRefresh, returnFromAreaWorkspace, root, scheduleRender, started, themeSession | EventBus 订阅清理、奖励/移动/剧情 replay 调度、主题与观察区域失效；事件归其 domain handler，只有协调层决定 UI 更新顺序 |
| controller/controller-gacha-feedback.ts | 0902 | 5/0/0/0 | commands, game, pushChat, toast | pullGacha 命令和 roster 摘要、聊天/Toast 反馈；可用窄替身验证成功失败 |
| controller/controller-modals.ts | 0913→0902/0912 | 127/63/75/0 | activeEditorTheme, commands, createNextGamePageContext, disposeShopWorkspace, enterWorkspaceRoute, game, gamePagePortalDecorator, gamePageRenderer, getCurrentSurfaceToken, isSurfaceCurrent, modal, nextTheme, panelState, refreshLight, refreshPanels, refreshTheme, render, root, serviceThemeOverride, themeFloatOpen, themeSession, toast, workspaceLocation | 模态生命周期/焦点/主题 portal 与业务 Gacha/用户主题/设施/增强弹窗；业务查询报价回执挂独立 owner，modal shell 不知道所有游戏状态 |
| controller/controller-panels.ts | 0909/0910 | 77/58/10/0 | commands, commitSelectorMount, enterInit, game, gamePagePreference, getCurrentSurfaceToken, isSurfaceCurrent, markSelectorMounted, mountedSelector, parkInit, popovers, preparePageMount, previewRetireInitRun, render, root, selectorPage, started, syncOfflineFeedback, toast | 选择器读模型、挂载准备/承诺、选择节点/可进入判断、购买/进入 Init、DOM/popover 绑定；应用 nav/session 保有状态，页面只消费投影 |
| controller/controller-save.ts | 0904→0907/0915 | 40/7/10/0 | commands, disposeWorkspace, game, getCurrentSurfaceToken, host, isSurfaceCurrent, navigateToService, panelState, render, renderInitSelect, resetSessionPanel, restoreHistories, root, started, themeFloatOpen, toast, withHistories | 存进度/恢复/reset，序列化聊天历史及 session 失效，SurfaceToken 防陈旧，pending 防并发；区分存档边缘 io、命令和应用重置 |
| controller/controller-theme.ts | 0905→0912 | 69/4/13/0 | activeEditorTheme, applyMountedNextPageTheme, commands, createNextGamePageContext, game, gamePageRenderer, nextTheme, panelState, preferredNextTheme, root, serviceThemeOverride, storyEditor, themeFloatOpen, themeFloatPos, themeSession, themeSource, themeTool | 主题来源/选择、读 theme scene、主题作用域、背景及浮层同步、应用命令；主题会话拥有旧/new 绘制状态 |
| controller/editor-theme-controls.ts | 0916/0912 | 3/0/0/0 | activeEditorTheme, root | 编辑器主题开关及 DOM 按钮同步；仅需 activeEditorTheme+目标 root |
| controller/next-saves-actions.ts | 0904→0915 | 11/4/5/0 | game, gamePagePortalDecorator, host, modal, panelState, root, toast | 存档页组合/配置/保存加载与清档、位置记忆、顶栏导航；需要独立的存档动作/确认端口 |
| controller/next-theme-session.ts | 0912 | 56/19/3/5 | activeEditorTheme, game, host, modal, mountedSelector, nextTheme, panelState, root, selectorPage, storyEditor, themeSource, themeTool, toast | 主题会话、图片变更订阅、pack running revision、挂载与 stale portal、选择器/预览主题；必须保有销毁和旧回调身份 |
| controller/theme-lab.ts | 0912 | 6/3/3/1 | game, requestThemePipeline, requestThemeRecipe, themeTool | 主题实验室输入投影、请求 pipe/recipe、打开工具；this.controller 缓存应改主题工具 owner |
| controller/workbench-documents.ts | 0916→0919 | 34/30/0/0 | browseInstances, closeEditorBrowseInstance, closeEditorWorkspace, enterEditorRoute, storyEditor, workbench, workbenchContentRuntime | 工作区文档注册/关闭、恢复键、文件版本/来源树及 storyEditor 适配；工作台与故事编辑分开，不以整个故事编辑器当导航接口 |
| development/dev-navigation.ts | 0906→0916 | 21/20/1/0 | activateEditorBrowseInstance, browseInstances, canNavigateToWorldEntity, loadSurfaceStyles, navigateToService, navigateToWorldEntity, openStoryEditor, openWorldBrowser, panelState, prepareWorkbenchNavigation, root, storyEditor, workbench | 开发导航桥：实例快照、工作台准备、解析世界/故事目标及导航；只在开发装配层保留调试入口 |
| development/runtime-frame-inspector.ts | 0913→0918 | 2/1/1/0 | root, workbenchContentRuntime | 检查器挂载目标和工作稿检查/打开，页面宿主提供明确能力，不拿 game |
| runtime-editor/actions.ts | 0925 | 258/73/206/0 | authoringProjectIndex, beginContentRefreshBatch, commands, endContentRefreshBatch, game, host, legacyAuthoringRetired, modal, navigateToService, openPackRecordEditor, panelState, popovers, refreshRuntimeSpotContent, refreshWorkspace, render, runtimeEditorCodexInspectorTab, runtimeEditorCodexState, runtimeEditorDraftRestored, runtimeEditorLauncherOpen, runtimeEditorLauncherPos, runtimeEditorPanelOpen, runtimeEditorPersistence, runtimeEditorSurface, selectorPage, toast, workbenchContentRuntime | 运行时编辑入口/草案恢复/保存/应用、集合和拓扑编辑、CODEx、包配置前置、局部渲染与错误；按 launcher/session、draft persistence、实体编辑、命令/回执拆分，尤其 entry.isAvailable/onSelect 回调不能接总控制器 |
| runtime-editor/debug.ts | 0925 | 7/0/0/0 | game, panelState, runtimeEditorDraftRestored, runtimeEditorPersistence, toast | 开发诊断：投影、注册区和编辑器草稿恢复入口、反馈；测试/调试独立适配 |
| runtime-editor/launcher.ts | 0925 | 0/0/0/0 | 静态回调声明 | 只有静态声明但语义最关键：isAvailable(ctrl) 和 onSelect(ctrl)；实际调用在 actions.ts，改为明确查询和触发能力或预绑定闭包，检查调用端 |
| story-editor/controller.ts | 0919–0924 | 302/108/5/0 | activeEditorTheme, authorStoryWorkingProjects, authoringProjectIndex, browseInstances, captureActiveWorkbenchView, closeEditorWorkspace, columns, commands, createEditorWorkbenchProjection, dispatchEditorResource, enterEditorRoute, game, host, legacyAuthoringRetired, modal, navigateEditorResource, navigateToService, nextTheme, openAuthorDeclaration, openManagedStoryDocument, openStoryDirectoryResource, panelState, popovers, reflectWorkbenchChrome, refreshTheme, refreshWorkbenchFileView, render, requestUIUpdate, root, toast, workbench, workbenchContentRuntime | 工作台会话、故事作者资料/校验/保存/预览命令、文件跳转、加载源与修订身份、编辑器显示/反馈；由故事编辑器持有自身状态，不借 UIController 成为第二个总装配器 |
| update/ui-behaviors.ts | 0908 | 4/2/1/2 | game | 小型 UI 刷新行为：两次解构整个 game 后读 spot yields、registry/state；收窄到投影/计算端口并实际改变调用者 |
| workspace/area-map-controller.ts | 0914/0909 | 118/8/4/7 | commands, enterWorkspaceRoute, flushUIUpdates, game, isNextPageMounted, isNextPlayPageMounted, modal, packInteractionBlocked, panelState, pendingTravelChats, popovers, refreshMountedNextGamePage, render, requestUIUpdate, root, scheduleRender, started, workspaceLocation | 地图会话命令、输入与选中、导航和恢复、popover/绑定/刷新；this.ctrl→c 的 7 个别名需由 areaMapSession owner 替换 |
| workspace/author-diagnostic-review.ts | 0918 | 1/0/2/0 | modal | 诊断模态和打开精确工作稿；mount→openExact 转发必须把真正的文件打开/反馈能力显式注入 |
| workspace/author-maintenance-tool.ts | 0916/0918 | 10/9/2/1 | browseInstances, captureActiveWorkbenchView, host, openAuthorMaintenance, packConfiguration, setActiveEditorExplorer, workbenchContentRuntime | 作者工具实例状态、工作台导航、诊断和工作稿入口；controller() 懒取整个实例会重新放大依赖，提供限定 getSnapshot/openFile |
| workspace/editor-return.ts | 0917 | 14/0/1/0 | commands, game, panelState, serviceThemeOverride, workspaceLocation | 编辑器进入前 route 保存，离开后按当前世界/地图/作战/角色判断恢复目标及 ephemeral theme reset；维护失效与终止语义 |
| workspace/entity-document.ts | 0926 | 5/0/0/0 | authoringProjectIndex, host, workbenchContentRuntime | 实体文档来源、作者索引、包记录与工作稿引用；只需源资料查询 |
| workspace/entity-settings.ts | 0926 | 18/11/8/3 | captureActiveWorkbenchView, host, openAuthorDeclaration, render, toast, workbenchContentRuntime | 实体设置文档种子、当前运行 revision/source、工作稿跳转、导航反馈；host() 返回的整对象应改文档服务 |
| workspace/entity-workbench.ts | 0926 | 30/20/11/2 | authoringProjectIndex, captureActiveWorkbenchView, explorerSourcesPending, host, openAuthorDeclaration, refreshEntityDocument, toast, workbench, workbenchContentRuntime | 实体行/文档投影、Explorer 状态、包来源冲突与打开精确文件；工作台 owner 提供源/修订/打开能力 |
| workspace/game-page-renderers.ts | 0899→0910 | 3/3/8/0 | areaMaps, createNextGamePageContext, refreshMountedNextGamePage | 页面注册、Next 宿主绑定与销毁、构造上下文、局部刷新；8 个整控制器传给各页的位置/动作传递需改独立 ports，不能仅在 registry 声明上擦除类型 |
| workspace/pack-working-definitions.ts | 0918 | 9/3/3/0 | game, modal, openAuthorDeclaration | 定义浏览、来源定位、打开工作稿、模态生命周期；按精确版本/文件身份 |
| workspace/pack-working-files.ts | 0918 | 19/13/5/0 | modal, openAuthorDeclaration, packInteractionBlocked, prepareWorkbenchNavigation, preserveRuntimeDraftBeforeWorkingCopy, render, toast, workbench | 多文件/选中工作稿、导航门控、保存前草稿保全、工具挂载、反馈；保持 owner 与实例一致 |


## 必须复核的隐藏转交

- game-page-renderers 是页面注册和真实挂载枢纽；分别调用各页面位置绑定和动作绑定，均需沿装配端的参数适配迁移，而非对 UIController 结构做同形命名。返回 cleanup 与页面切换如何结束，必须保持。
- runtime-editor/launcher 不访问任何字段，但 isAvailable(ctrl) 和 onSelect(ctrl) 属于动作注册协议。actions.ts 实际调用 entry.isAvailable、registered.isAvailable、registered.onSelect；若只删 import 却继续传整个 ctrl，不算解决。
- area-map-controller、next-theme-session、theme-lab 在字段缓存整体 instance 后，用 this.ctrl / this.controller 派生局部别名；author-maintenance-tool 的 controller()、entity-settings/entity-workbench 的 host() 则是延迟取实例。不能以懒 getter 或闭包屏蔽图边。
- ui-behaviors 两次解构 game；很多消费者将 ctrl.game 传入 createUIContext 或 ctrl.panelState 向 helper 直接传递。机器输出的 borrowed 单列全根转交。没有新的 controller import 不代表宽对象已经退出。
- Next Datapack 的 Binding 对象保存 ctrl；其注册的生命周期和局部绑定/滚动位置必须仍由页面会话管理。operation-actions、runtime-editor/actions、controller-save 多个 WeakMap/WeakSet 以 ctrl 为键。将身份改为实例/挂载专属会话对象，确保原本隔离、销毁和过期保护仍可测试；不是把宽对象作为键再次隐式传给动作。
- main.ts 开发全局 __ui 与 area-map-demo 装配记录单列。它们不计入 48 的静态纯类型基数，却仍应保留可审计的允许理由。游戏生产消费面不能以调试入口绕过端口。

## 可复跑（0901 后续组及 0958）

在仓库根运行以下命令；不要将基准从工作树覆写。工具只读 TypeScript 源码/tsconfig，不执行 UIController 或产品状态变更。

    mkdir -p .test-artifacts/0901-baseline
    git archive ceab8bc7 src tsconfig.json package.json | tar -xC .test-artifacts/0901-baseline
    ln -s "$(realpath node_modules)" .test-artifacts/0901-baseline/node_modules
    node scripts/architecture/controller-consumers.mjs .test-artifacts/0901-baseline > .test-artifacts/controller-consumers-before.json
    node scripts/architecture/controller-consumers.mjs . > .test-artifacts/controller-consumers-after.json
    node -e "for(const n of ['before','after'])console.log(n,require('./.test-artifacts/controller-consumers-'+n+'.json').summary)"

Windows 可用目录 junction 替代 ln。JSON 内对每个消费者提供 imports、declarations（包括 Pick、回调和 WeakMap 类型）、symbolReferences、accesses（来源行/成员链/调用/读写/回调）、aliases（别名与解构）、forwards（完整实例转交点/解析后的目标声明位置）、borrowed（game、host、commands、panelState、workbench、root 的整根转交候选）。composition 单列 controller.ts 交接点，即使叶子不再 import UIController，若装配仍把 this 传给新结构化接口，报告仍能显示该调用端。

限制：TS checker 的识别基于保留下来的真实 class 类型，显式 any、双重 cast、动态属性、未解析代码以及已将类型擦成结构化宽对象的间接扩散不能全自动追踪；回调内标记不证明异步发生。每个迁出入口还应查看调用点是否显式构造小对象/绑定函数，逐一确认真实两端与实际替身测试，确认没有 Pick<UIController,...>、typeof 大实现、ctrl as any、匿名宽对象透传。不能以文件数量下降直接结项。

## 第二组接线后的独立复算

用同一工具重新读取第二组接线后的工作树；这次结果替换此前并行施工中的中间样本。后续 0906–0958 还要继续复算：

| 指标 | ceab8bc7 | 第二组末工作树复算 |
|---|---:|---:|
| 纯类型 import 文件数 | 48 | 30 |
| 实际类符号引用文件（除类定义自身） | 50 | 32 |
| 纯类型 import 文件中，裸实例转交仍出现 | 35 | 26 |
| controller.ts 完整实例交接点 | 126 | 132 |
| 消费者的 game / host / commands / panelState / workbench / root 整根转交候选 | 162 | 163 |

21 个原消费者不再显式导入 UIController，同时新出现 3 个组合适配器类型消费者：controller/action-ports.ts、controller/controller-service-ports.ts、controller/next-page-bindings.ts。它们在装配边缘接收实现，再显式构成面向消费端的能力。新增适配器的输入仍计为完整实例交接；因此静态类型文件数减少与 controller.ts 交接点略增并不矛盾。另有真实的宽对象残余，不能把全部交接点机械视为同一性质。

此前 9 个直接把 this 交给 bindEntityPresentationActions 或 bindInventoryActions 的调用已在最新树改接；复算从 controller.ts 查到的上述两个直接绑定器完整实例交接为 **0**。其中 5 处以 createEntityPresentationActions(this) 明确构成窄对象，再传给绑定器；库存行为使用 createInventoryActions(this)。这类工厂对源宿主的访问留在适配边缘，绑定器所获对象只有明确命令、反馈、root/刷新能力。仍须在后续应用层拆分中审查适配器是否继续保持窄输出、是否会泄漏到 game / PanelState 等整根对象。适配器出现在类型数据中，不意味着叶子直接接收完整 UIController。组末再次移除 Next 抽卡、商店、区域地图、设置、故事工作区五个 mount binder 的直接类引用；其挂载端口已与页面绑定注册分开。

当前已核对的静态移除和适配接线不是应用整体行为结项；后续真实测试、模块会话及剩余 27 个基准消费者要按上表继续迁移。
