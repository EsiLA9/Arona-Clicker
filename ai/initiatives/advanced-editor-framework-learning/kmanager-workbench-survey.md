# KivoWiki Independent Manager 工作台调查

## 版本与证据边界

- 调查时仓库 `D:/dev/baMananger/kManager` 的 HEAD 为 `2ea21096f2fe1b813995c81818e00c60192b0f69`（`2ea2109`, 2026-11-14 22:03 +08:00）。`git status --short --branch` 显示 `main` 有大量修改/删除及未跟踪文件；核心 `web/workbench/`、`shared/workbench-instances.js`、`src/workbench-state.mjs`、`src/http/`、`src/runtime.mjs`、`D:/dev/baMananger/kManager/src/manager-workspace.mjs` 和多项 workbench tests 当前均未跟踪。因此本报告分析的是本地新工作台工作树，不能把它误读成 HEAD 已提交能力。工作树还修改了 `D:/dev/baMananger/kManager/src/server.mjs`，并删除了旧的 `src/store.mjs`。`git ls-files` 对这些核心路径无输出。
- AronaClicker HEAD 为 `8afde873cec9505ef505f059d541722a72615253`，调查任务树中 `ai/initiatives/README.md` 修改、Initiative 目录未跟踪；此处仅读 Initiative、`game-package-pipeline/README.md` 及工作台源码。未改任何参考仓库文件。
- 对应新工作台的三个测试文件（实例身份、状态合并、人物组）由主 Agent 在本轮运行：`node --test tests/workbench-instances.test.mjs tests/workbench-state.test.mjs tests/workbench-people-groups.test.mjs`，11 项通过；Arona 的 workbench-registration 与 content-columns 测试共 19 项通过。此报告未另行运行测试。主 Agent 在临时 `KIVOWIKI_DATA_ROOT` / `SETTINGS_PATH` 和独立 Chrome 上下文启动服务，实测空快照工作台：导航分隔条默认 336 px；鼠标拖动放大中按 Escape 回到 336 px；`ArrowRight` 调宽 +24 至 360 px 并成功 PUT `/api/workbench/layout`；关闭该上下文后新浏览器上下文重开，服务端恢复 360 px；无 pageerror。没有在浏览器验证有真实故事/对象时的实例切换，也没有实际断网/重启故障注入。动态验收是主 Agent 的独立实测，未接触个人设置，也未修改参考工作树。

## 从入口到真实浏览器操作

入口是 `D:/dev/baMananger/kManager/src/launch-workbench.mjs`：`health()` 通过 `/api/health` 验证服务名、工作区 ID 与 boot ID；服务未运行时以独立子进程启动 `D:/dev/baMananger/kManager/src/server.mjs`，最多轮询 30 秒，再打开 `/workbench/`。使用的默认监听是 `127.0.0.1:4317`（`D:/dev/baMananger/kManager/src/manager-workspace.mjs`）；配置 `KIVOWIKI_DATA_ROOT` 会决定数据根和工作区身份。页面由 `web/workbench/index.html` 加载，顶部 ribbon 有实例命令、故事命令、全局快照/缓存/导出、三种布局选择、实例 tab；主区是导航/结果/详情三栏，移动宽度提供三面板按钮；底部有快照、实例数、连接和保存反馈。

故事列表选择目录/人物入口等调用 `createInstanceController.navigate`（`web/workbench/instance-controller.js:369`），目标先经 `browseTarget` 规范化；`instanceKey` 决定已有实例复用还是创建，空白目标先占位，进入特定对象时用它替换当前空白实例（`instance-controller.js:205-235, 320-390`）。标题按钮切换 active；tab 内按 `ArrowLeft/Right/Home/End` 在 tab 间移动焦点，`Delete` 关闭，鼠标中键也关闭（约 236-250）；打开标签管理器可以显式关闭或“关闭其他标签”（约 10-23、164-203）。普通业务入口是统一“业务导航”工具栏切换，而非每个工具一个永久 tab。

### 布局控件、滑动/滚动

- 未发现 `input[type=range]` 或 `type="range"`；尺寸由真实 separator 实现。主栏 `#navigator-grip`、`#inspector-grip` 是可拖动、键盘可聚焦的分隔条，ribbon 下沿另有工具栏高度 separator（`web/workbench/index.html`）。没有“值滑条”证据。
- `workbench-layout.js` 明示 `Adapted from GALHCG .../workbench-layout.js`，`workbench-controls.js` 明示 `Adapted from GALHCG .../workbench-controls.js`。当前 kManager 端对布局与拖拽代码已有本地实现；只有这两文件有直接来源标注。`workbench-instances.js` 仅 re-export `shared/workbench-instances.js`，没有 GALHCG 来源注释。不能从注释推断目前两端逐行相同；Initiative 给 GALHCG 的基线为 `2fca154` 并注明其工作树另有本地改动，但本分工未读取 GALHCG 现树做提交级 diff。
- Ribbon separator：拖动越过 ±20 px 切换“展开/紧凑”，双击切换，`ArrowUp/ArrowDown` 切换。面板 separator 用 `bindDrag`，全程 pointer capture，跨 pointermove 合并到 animation frame；释放时提交，取消/窗口失焦恢复拖动前宽度；按 Escape 取消。鼠标双击恢复该栏默认宽度，`Home` 也重置；左右方向键按 24 px 调整，Enter/空格展开已折叠栏。可访问值通过 `aria-valuenow/min/max/text` 更新。见 `web/workbench/workbench-layout.js:37-62, 64-70, 171-215, 220-292`、`workbench-controls.js:149-206`。
- 默认左右轨道宽 336/317 px，左轨道包含 39 px 工具栏。设计下限为导航 168、中央 208、详情 160 px，分隔条各占 6 px。总窗口不足时用缩放因子降级最小值，再把两侧超额按比例压缩；拖动的最大宽是 32768 px，实际最大还受中央栏和另一侧占用约束。三栏模式可拖到底折叠左/右栏，折叠靠近阈值 12 px、展开阈值 8 px；双击重置，drag 取消恢复起始尺寸/折叠状态（约 64-70, 144-167, 203-273）。窄屏（CSS `max-width:600px`）隐藏抓手，只显示一个导航/结果/详情面板，按 active tab 记忆的 `narrowPane` 恢复。移动端不提供宽度拖动。
- 布局预设 `three`、`browse`（双栏查阅）、`focus`（专注正文）；`browse/focus` 默认隐藏详情，详情按钮可临时显示；三栏内也可把导航或详情收成 grip。`ResizeObserver` 监听 workspace 宽度重算轨道，DOM CSS grid tracks 更新到 `--left-track/--right-track`。CSS 的 pane 内部有 `min-height:0`、隐藏 workspace 溢出，结果/详情/目录各用独立 `.scroll-shell > .scroll-viewport`；滚动视口拥有各自 scrollTop，隐藏原生 scrollbar，在桌面绘制自定义 thumb，触摸设备恢复原生细滚动条（`workbench.css:48-60, 160-210, 218-269`）。tab strip 可横向滚动并以竖直 wheel 横向移动（`workbench.js:1168-1187`）。滚动视口 `tabindex=0` 支持键盘聚焦。自定义 thumb 实时测量 extent、RTL 方向，拖动将位置映射回 scrollTop/scrollLeft（`workbench-controls.js:208-270`）。
- 布局状态有迁移/双写：浏览器 `localStorage` 的 `baManager.workbench.layout` / `.widths` 与 legacy `.characters/.stories` 提供兜底及升级；服务端布局按版本和正整数宽度校验。新调整先写浏览器 pending journal（含 confirmed/expected），串行 PUT 服务端；成功后确认，失败显示重试。下次 restore 会用 journal 区分“服务端未写入”和有效新写入；切换 workspace ID 时不把上一工作区的本地布局直接套用。见 `workbench-layout.js:20-34, 64-70, 96-130`、`layout-persistence.js:1-104`、`src/workbench-state.mjs:25-32`、`routes.mjs:52-61`。

## 身份、所有权、导航与保存边界

`shared/workbench-instances.js` 定义可恢复目标白名单：characters/items/stories/people 的记录、目录 scope/overview、故事 reader、稳定关系过滤器；临时文本 query 不可恢复。`browseTarget` 对关系集合参数排序、去重，区分 record/scope/overview/relation/query/blank；故事目录 UID 统一 canonicalize。实例 key 是规范化 target JSON（blank 全局单例）；`storyTarget` 以 snapshot + catalog/group 识别章节 reader，刻意忽略打开来源和 anchor；不同 snapshot 和 overview 与 reader 区分。`decodeInstance` 丢弃非法 ID/目标，保留标题提示、打开/最后激活时间与 reader anchor；不能序列化任意 UI/runtime state。`decodeNavigation` 单独存全局业务导航以及最多 32 个 snapshot 的目录展开、选中与 scroll（最多 512 展开 UID）。见 `shared/workbench-instances.js:1-110`，身份测试 `D:/dev/baMananger/kManager/tests/workbench-instances.test.mjs`。

运行时实例记录由 controller 的 `tabs` 持有；tab 有独立 DOM region、AbortController、读请求、scroll nodes、selected/detail 状态。`setActive` 会取消上一个搜索 dialog、记住窄屏面板和详情开合状态、刷新 tab 身份、更新 active 记录的 `lastActiveAt`、focus/tab aria/快照标签，再恢复或 mount 新 tab（`instance-controller.js:28-110`）。关闭清除 DOM、AbortController、detail/list/reader 请求，重置 reader 对来源的返回控制；当前 tab 关闭后优先选同序位右邻，否则左邻（`151-181`）。离开后台的重型 tab 超过 2 个时会卸载最旧 tab 的 DOM 和请求，留下轻量 target/reader/导航等壳；重入时按目标重新读回数据。它保留最多 2 个后台缓存 region，但 session 不持久化每个结果/详情 scrollTop 或普通 record 的选中键。故事 reader 会保存 anchor 为 `selectedUid` 并用其重新锚定分页（`151-163, 264-299`），查询结果/详情 scroll 的一些保持只在同一 live tab 重载中处理（`browse.js:264-330, 406-450`）。这意味着重开浏览器后能重建同一对象与 reader 位置，不等于恢复像素级滚动位置。

导航视图自己按 `kind/snapshot` 保有目录展开/选择/滚动；捕获时落入全局 session navigation，而非每个 tab。切活动故事 tab 时会根据其 snapshot 挑对应目录树；目录展开/选中状态对同 snapshot 共享。切“当前启用快照”时，显式 pin 到旧 snapshot 的实例不改身份，未 pin 的普通实例按新 snapshot 重新查询；删除来源 snapshot 会让该实例标成来源不可用，不会悄悄换包。页面状态会显示来源名/ID和不可用提示（`instance-controller.js:72-96`; `workbench.js:1034-1088`）。快照是被导入、索引、标记 READY 的只读数据树；切换 active snapshot 不改源数据文件。

### Snapshot、偏好、编辑写入

首次连接并行载入 server session、layout、snapshot、故事设置（`workbench.js:526-557, 1138-1165`）；session 成功加载后才 `start()` 自动持久化。capture 只收敛各实例的 durable target 和 anchor、active ID 与全局导航（约 559-567）；临时输入、scrollTop、DOM、未发送的表单不写入 session。`web/workbench/workbench-session.js` 以 baseline 做差分，把实例的 before/after、active/nav before/after 发 PATCH；串行微任务避免短时间多次状态变化并发写，页面关闭 body 小于 60KB 使用 keepalive。服务端 `mergeSession` 比较 stale patch 的 before 与当前值，独立实例变更可合并；同实例、active 或 navigation 冲突会回报，UI显示“另一个页面已修改同一会话内容”，要求刷新。decode 时移除非法/重复实例，active 无效时按最近激活时间恢复。见 `workbench-session.js:1-100`、`src/workbench-state.mjs:35-106`、`routes.mjs:63-75`。

全局 preferences 走 `/api/settings`，人物组、收藏、标题显示名等各有其 API/data 文件；故事正文来自 snapshot 的索引，不会直接编辑原始 JSON。以故事详情说话人为例，`record-editing.js` 将 `{snapshotId, recordUid}` 作为 key，`PUT/DELETE /api/story-speaker-corrections` 纠正显示身份，`PUT/DELETE /api/story-record-aggregate-links` 追加或移除记录所属聚合；故事实体聚合修改另走 `/api/story-person-aggregates`（`views/story-reader.js:367-489`; `views/entities.js:168-205`; `src/http/people.mjs:22-72`）。写操作由 server 领域服务校验 snapshot/record/人物，并落到 `dataRoot` 下的个人工作数据文件，如 `story-speaker-corrections.json` 与 `story-record-aggregate-links.json`，而非回写 snapshot source。错误会在当前仍 mounted 的面板内显示，保存按钮在请求期间禁用；关闭 tab 的 AbortController 会使过期 UI/读取失效。即便 UI 导航切换不触碰文件所有权，这些写 API 的真正冲突/版本合同仍属于 Manager 领域服务。

## 生命周期与风险（源码推断）

- Connection 每 5 秒检查 health；超时 3 秒，失败退避最多 8 秒。workspaceId 变化后进入 `different` 并停止接收数据；bootId 变化会 abort 旧 transport 并全量同步 snapshot/settings/layout/jobs/session。在线到断连时 abort 所有 transport 请求；GET 通常 30 秒 deadline，mutation 120 秒，所有 API 带 `x-manager-boot`，server 拒绝旧 boot token（`workbench-connection.js:1-118`; `transport.mjs:16-55`）。工作台 first sync 在 layout restore、session load、snapshot load 与 reader settings 都完成后才解 inert；重连期间按新的服务端 session reconcile，而不是清空 tab。
- open-intent 序号 `openSequence` 用来让慢查询不覆盖用户刚做的新导航；tab 内请求用 lifecycle signal、snapshot ID 和 DOM `isConnected` 做过期检查（例 `instance-controller.js:24-27, 350-390`; `views/browse.js:425-450`; `views/tools.js:170-203`）。服务端 `workbenchStateFile.update` 对单个 state 文件用 Promise tail 串行读改写，失败不替换原 tail；`writeJsonAtomic` 写入布局/会话（`src/workbench-state.mjs:1-23`）。session 内的 revision 是合并冲突策略，不是整份 snapshot 编辑修订。
- 可恢复 session 与 layout 属于 Manager data root（数据路径的 SHA-256 workspaceId 绑定，Windows 大小写归一），同端口误连到另一目录会有 health 校验拒绝（`manager-workspace.mjs:1-12`; `launch-workbench.mjs:13-23`）。session 无 snapshot 版本号校验，恢复时 unavailable target 会保留并提示用户自行关闭/重新打开；这避免无声切换到新包，但旧 snapshot 仍可用时可继续只读该版。目录导航 capture 有上限过滤，损坏/超版本 session 会使读取失败并给刷新重试，而不是静默覆盖。
- 需要重点留作实测的竞态：两个页面可并发 PATCH，服务端以 before/after 让非冲突项合并；冲突只在 UI提示刷新，并不主动把 server merged session 应用到已打开页面。断网后滞留的本地状态会重试，但 server 确认中间发生并发编辑时用户必须刷新确认权威状态。layout 只有最新 generation 发送，已发送请求若慢于下一次调整会被 generation 忽略 UI 写回；需用慢网确认响应时序。tab 被回收后 scroll state 丢弃是可见恢复取舍，不是 bug 证据。

## 与 AronaClicker 同场景对照及建议

同场景：从 `/game` 打开一个 editable package，目录打开对象 A，再打开对象 B，切回 A，关闭/重开，换包，并在未保存改动时检查目标文件。kManager 能借的是用户工作区层：将浏览目标做稳定、可验证的 key；active instance 和导航位置各有单独所有者；切换仅激活，不复用另一个对象的 runtime DOM；全局布局与实例会话分开保存；重连时带服务身份/boot token；tab mount/unmount 统一通过 AbortController；窗口窄时提供单 pane 导航和独立滚动。它的 tab 更接近“一个查询/阅读上下文”，不是作者文件编辑器。

Arona `/game` 入口按 Initiative 往下应从 `src/ui/workspace/editor-workbench.ts`、`editor-browse-instances.ts`、`browse-instance-manager.ts` 及浏览器状态 UI 核验；代码已有 `BrowseInstanceManager` 生命周期和 `EditorWorkbench` 专用 tool/provider 注册。`game-package-pipeline/README.md` 规定文件所有权、作者修订、保存冲突、恢复单个声明、构建发行包是既有合同。故不能移植 kManager 的“打开即重新查询 target”、空白实例按类别替换、全局 snapshot/current source 和 server session PATCH：Arona 对象来自包与声明，有编辑草稿、包修订、文件路径、dirty/save/conflict 和运行版本。这些差异可由一个有据的抽象复用（持久化策略接口或实例 presenter），但不能把 Manager 的 story corrections/aggregate data file 或其 snapshot ownership 冒充 Arona 写回协议。

建议供 Arona 最小体验验收：同一包从目录打开两个不同对象后，实例标题能区分 ID；切回 A 时显示 A 对应对象和未保存草稿/dirty 提示；关闭 B 只清理 B 资源；重开工作台能恢复对象身份且明确说明无法恢复的滚动/表单；切包不会把 A 误指向新包同 ID；保存时路径、包修订与冲突提示由 Arona 原合同确认；断开/取消的迟到读取不得覆盖当前实例。布局上最多选择一项做 trial（例如复用键盘可访问 separator 与拖动取消事务），测桌面/窄屏边界和键盘回退。来源可追溯的参考机制优先写两条：稳定目标 canonicalization + stale session patch 三方 before/after 合并；它们值不值得移植需先映射至 Arona BrowseInstance key 和文件修订合同。面板 splitter 和自定义滚动条来自 GALHCG 明确标注，应单独核对 GALHCG 当前版本与交互成本后再评估。
