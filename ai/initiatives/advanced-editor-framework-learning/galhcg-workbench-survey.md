# GALHCG 工作台源码调查

## 范围、版本与证据口径

- 参考仓库：`D:/dev/GALHCG`，HEAD 为 `2fca154677cd7c8fe227ff34d54cf0a40dc60134`（`main` 与 `origin/main` 同步）。近史包括 `c3a298a`「Save the advanced review workbench and browsing instances」、`0d45b98`「Add read-only Work Monitor task archive browsing」、`3a8ce16`「Separate workbench controls, layout, and graph rendering」；布局与通用拖拽代码是在 `3a8ce16` 提交中从 `codegraph-workspace.js` 拆到 `workbench-layout.js` 和 `workbench-controls.js`，工作台实例管理最初在 `c3a298a` 引入。这条提交链记录 GALHCG 的实现演进。与 AronaClicker 的代码关系仍缺少直接证据。
- 调查时 GALHCG 有 29 个已跟踪文件被修改、2 个未跟踪文件。重点是本地修改过的 `src/project_preview/static/codegraph-workspace.js`（+125 行量级）、`browse-instances.js`、HTML/CSS、`file-directory.js` 和 `work-monitor.js`；`src/project_preview/static/project-directory.js`、`src/project_preview/codegraph/project_profile.py` 是新未跟踪文件。工作树正在开发项目资料和工作路径维护；此报告按当前工作树描述，同时标出区别于 HEAD 的行为。不要将该功能误读为已提交基线。
- 对照仓库 `D:/dev/AronaClicker` HEAD：`8afde873cec9505ef505f059d541722a72615253`，工作树有已修改的 initiatives README 和新增 Initiative 目录；不是 GALHCG 的证据。
- 路径、符号和行号均指各自仓库当前文件。本报告的机制说明来自 Luna 源码走查。主 Agent 在隔离样例中补跑了浏览器验收，覆盖范围见末尾验证记录。

## 工作台入口与组成

GALHCG 的真实审阅台是 Project Preview 的 Codegraph 页面。静态页 `src/project_preview/static/codegraph.html:13-71` 定义工具栏、项目选择、审阅工具、布局选择、实例 tablist 和单一 workspace；左导航在 `:72-108`，三栏 grip 在 `:109-113` 与 `:143-146`。服务端 UI 注册在 `src/project_preview/codegraph/ui.py:23-26,267-288`，提供此页面和资产；客户端主编排是 `src/project_preview/static/codegraph-workspace.js`。

职责划分清楚但不是完全独立的插件框架：

- 页面 HTML 和 `codegraph.css` 是结构与视觉布局；`workbench-layout.js` 接受 workspace、源码 inspector 回调并控制网格尺寸，工具栏只提供“布局”下拉和抓手。
- `workbench-controls.js` 统一建立按钮、图标、目录行、焦点恢复、指针拖动和自绘滚动条。
- `browse-instances.js` 管实例记录、tab、激活和关闭；provider 字典位于 `codegraph-workspace.js`（约 300-445 行），为 graph、search、fileReverse、markdown、work、当前未提交新增的 projectDetails 等 kind 提供标题、capture、restore 和 surface。
- `mountReading`（`codegraph-workspace.js:447-548`）是唯一工作台表面挂载协调器。它变更当前项目上下文、取消旧请求、初始化页面区域，再委托 provider.restore；图编辑器、源码阅读、项目目录、文件目录和 Work Monitor 各自仍是领域模块。
- 页面是静态前端与本地 API 的具体组合，不是外部任意 provider 可独立注册的公开 SDK。注释说 provider 提供自身标题和 capture/restore（`browse-instances.js:3-5`），但目前 provider 注册表和 DOM 绑定由同一入口编排。

## 控件、分栏与滚动（源码核对）

### 滑条和可拖动边界

在 `src/project_preview/static` 内检索 `type="range"`、`type=.range` 没有命中。页内三处 `role="separator"` 是 `codegraph.html:62-63` 工具栏高度、`:109-113` 导航宽、`:143-146` 检查器宽。它们用 ARIA 值暴露区间，不是原生 range 控件。

- 两条竖 grip 由 `workbench-layout.js:34-57,59-87` 计算宽度：默认 preferred 为左 336 px、右 317 px；中栏最多按 340 px 保留，面板最小值为 `min(150, floor(both/2))`，可见单侧最多 720 px。实际 aria-valuemin/max 随布局和另一侧折叠而更新，双栏/专注布局不能折叠到 0。
- 三栏拖到最小宽度以下会折叠；左侧折叠仍留 39 px 导航 rail，右侧折叠占 0（`:37-40,71-86,109-129`）。折叠侧外拖超过 8 px 可展开，点击轻拖也可展开；双击恢复默认；Home 恢复默认；箭头键每次 24 px，Enter/空格在折叠时展开（`:130-143`）。`ResizeObserver` 和对源码面板 hidden 的 `MutationObserver` 会重算（`:145-152`）。每次页面生命周期内保留 preferred/tucked 闭包状态；在代码中未发现把这些宽度或折叠态写入 storage，因此刷新会回到默认。
- ribbon 只在 compact/expanded 两态切换：垂直拖超过 20 px、上下键或双击改变密度，pointercancel 会回到开始密度（`workbench-layout.js:14-32`）。它也没有数值范围滑条。
- 通用 `bindDrag` 使用 Pointer Events 和 pointer capture，响应 pointermove/up/cancel/lostpointercapture（`workbench-controls.js:101-124`）。指针拖拽以及键盘操作均有源码证据。隔离浏览器验收另外覆盖了工作台分栏与滚动控件。

### 独立滚动与位置

滚动不是全页面一个位置。左目录容器含概念树、搜索结果、项目文件、工作目录和当前未提交项目树（`codegraph.html:94-106`）；图画布有独立的可平移 scroll host（`:127-129`）；inspector/source、实例正文和 Work Monitor 关系栏另有滚动区（如 `codegraph.css:320,344-357`）。`attachScrollThumb` 为每个 host 生成一个随当前可见 viewport 更新的自绘 thumb，并用 ResizeObserver 更新长度和位置、监听 scroll、把 thumb 拖动换算为 viewport.scrollTop（`workbench-controls.js:126-163`）；主控分别将它附到目录和工作关系区（`codegraph-workspace.js:1192-1193`）。

目录保存位置由消费者分别维护：`file-directory.js:116-152` 依项目记录 scrollTop，切换项目时捕获，重绘后恢复；Work Monitor 在自身 project record 里保存 top 和目录展开情况（`work-monitor.js:47-69,524-528`）。graph/search/work provider 也捕获自己的阅读位置（Work Monitor正文和关系位置见 `work-monitor.js:531-556,742-744`）。不过项目切换逻辑会清空部分 graph selection、搜索和 canvas 状态（`codegraph-workspace.js:479-494`）；不应假设所有表面同等保留。

## 从交互到状态、DOM、请求和恢复

以下轨迹按源码重建。末尾列出独立执行的浏览器验收。

1. 载入时 `request("projects", {})` 读取项目列表，填项目选择器、`projects`/ `projectRoots` 两张 Map 和左侧目录；启动 dev-preview reading 恢复，否则打开首个项目（`codegraph-workspace.js:1237-1256`）。项目列表/API 由 `codegraph/ui.py` 与 projects 服务承接。
2. 概念目录/搜索、文件树或 Work Monitor 触发 open 函数，构建 `{project, ...ref}`，调用 `instances.open(kind, ref, reading)`；例如工作事项、markdown 和文件的复用规则见 `codegraph-workspace.js:601-632`。每个项目图、搜索、文件反查、工作阅读都可以成为一个实例。tab 按标题消歧并由按钮切换（`browse-instances.js:13-39,75-110`）。
3. `activate` 先询问 `beforeLeave`（主控组合为 `!health.isBusy() && editor.canLeave(false)`，`codegraph-workspace.js:550-554`），允许离开时捕获当前 provider.reading，再设置 active、ARIA、focus/滚动 tab，并异步 mount（`browse-instances.js:41-62`）。关闭活动实例优先切到后一项、再前一项；否则关闭。provider 可 veto 关闭；当前工作树 projectDetails 有 `canClose`，用于阻止未完成资料表单丢失（`browse-instances.js:65-73`，新 provider 在 `codegraph-workspace.js:372-385`）。
4. `mountReading` 对上次请求 abort、建立新的 `AbortController`，递增 epoch，让异步响应先检查请求 signal 再检查 epoch；按 provider/project 更新 state、目录消费者和可用命令，再调用 provider.restore。catch 只对仍 live 的 epoch 报错，finally 只对当前 epoch 移除 inert/aria-busy（`codegraph-workspace.js:461-475,508-548`）。`call` 的搜索/检查缓存按 project、revision、route、参数键区分；abort 或 epoch 已过期的结果丢弃（`:122-145`）。这是切实例/换项目避免迟到请求覆盖当前 DOM 的核心。
5. 实例内部阅读 snapshot 由 provider capture/restore 约定，DOM 共享一个 workspace，激活时清空并重建（`browse-instances.js:47-62`；`mountReading:447-548`），并非每实例保留一份隐藏 DOM。开发预览 pagehide 时只存当前实例 kind/ref/reading、navigator、layout 到 `sessionStorage`，恢复后立即移除，一次性重开（`codegraph-workspace.js:569-598`）。这是 dev-only 页面重开恢复，不是持久的工作区文件或所有 tab 序列化。概念目录展开项另用 sessionStorage（`concept-directory.js:17,406`），面板宽度/实例清单未见 storage 持久化。
6. 当前未提交改动还加了“项目”导航树和项目详情实例。点击路径管理入口后由 `project-directory.js` 请求 project-details 并构建详情表单；项目名/描述等更新后进入 `applyProjectDetails`。换 root 时清该项目的 graph/markdown reading cache、file/work缓存和 `graphJump`，调用 `instances.rootChanged(project)`，使非详情实例丢弃过期 reading/anchor/caption，并强制重挂当前项目视图（`codegraph-workspace.js:204-238`、`browse-instances.js:123-132`）。这个重要状态边界目前只存在本地修改/未跟踪源码中，HEAD 基线没有该行为。
7. API 失败由页面 message/toast 或领域面板的错误占位承接；目录失败会保留已有数据并记录错误，下一次读能恢复渲染（`work-monitor.js:84-114`）。归档读取按 snapshot 分页，后台有 `snapshot_changed` 时触发刷新（`work-monitor.js:71-80,157-177`）。正在编辑的 Graph dialog 可拦截切换，因此切实例失败时项目 select 会复原到当前项目（`codegraph-workspace.js:653-661`）。失败 UI 和冲突确认不应套用到 AronaClicker 的保存合同。

## Work Monitor、领域边界与 AronaClicker 对照

Work Monitor 是工作文件/initiative 的只读导航与阅读器，不是 workspace/项目注册的所有者。它通过主控注入的 request/readDirectory/readTree/open 回调读取项目绑定文件（`codegraph-workspace.js:95-106`）；实现中管理目录展开、snapshot、错误恢复、周期可见刷新、archive 和阅读滚动（`work-monitor.js:21-80,84-129,531-556`）。独立模块消费统一 workspace，也能从任务/文件跳到 markdown、代码图或项目路径；项目目录/图关系图、Graph editor 是不同消费者。不能把 Work Monitor 的快照刷新/失败回退语义当成浏览实例通用的保存状态合同。

相同场景映射到 AronaClicker：用户从 `/game` 的高级编辑器目录打开包中两个对象、分别修改/编辑、切换回第一对象并再切包。GALHCG 可借鉴单一 tabbed workspace + 每实例 provider snapshot、异步 mount epoch/abort、面板独立定位和 keyboard-accessible splitter；但 AronaClicker 已有更显式的对象身份与业务 provider：

- AronaClicker `src/ui/workspace/editor-workbench.ts:99-112,148-186,193-230` 将通用实例管理、explorer、tool/provider 注册和三列投影集中在 EditorWorkbench。左右业务列有接口合同，中心和属性栏是默认空列，业务 provider 能扩展内容列但不能把持久 explorer 伪装成临时左列（`:201-230`）。controller 把真实事件接到 `browseInstances.openOrReuse` / `activate` / `close`、业务 projection 和 workspace renderer（`src/ui/controller/controller.ts:2496-2537,2796-3008`）；不是把 GALHCG 的纯 JavaScript DOM 管理器直接搬入。
- AronaClicker 的 `browse-instance-manager.ts:58-77,103-121,141-183,186-250` 维护有 ID 的记录、展示顺序和激活 recency；create/open/reuse/activate/close 在调用 provider 准备步骤失败时不提交半成品。它以不可变记录快照和明确结果值返回失败，而 GALHCG 的 `browse-instances.js` 记录是可变对象，切换时先变 active、随后 mount 异步失败时由 onError 报告，未自动恢复旧 tab（除同步 beforeLeave veto）。可学习 GALHCG 简明的 surface/provider 约定，但应保留 AronaClicker 的事务式准备与错误结果。
- AronaClicker 实例状态有 providerKey、kind、state、presentation、可复用标识等领域身份；换包、编辑草稿、冲突处理和保存归属属于 datapack / author session / revision 合同，入口不应仅凭页面项目名改 root。GALHCG projectDetails/root 管理是本地项目注册元数据，文件树和 Work Monitor 只是读取项目工作树。GALHCG file/graph/work surface 不代表 AronaClicker 编辑对象的所有权模型。

建议优先借鉴：

1. **Provider 把内容状态与通用实例切换分开。** 给 AronaClicker 现有 provider 补齐明确 capture/restore 或生命周期约束，统一目录对象与工具实例的切换；成本是为每个 provider 规范快照字段、失效与清理，特别要与正在编辑的草稿和包修订绑定。
2. **以 epoch/signal 限制过期异步渲染。** GALHCG 的单挂载点取消前一轮请求并只允许当前 epoch 写 DOM，很适合快速点击对象 A/B 后避免 A 的迟到读覆盖 B。接入要与 AronaClicker 当前 renderer/命令事件协调，并由 provider 声明哪些请求可 abort，哪些写入必须保持。
3. **把“分栏/导航/消费者”分别验收。** GALHCG separator 体现动态上下限、折叠、键盘和 ResizeObserver；AronaClicker 已由 EditorLayoutService 承担几何，宜审查现有最小/最大、折叠和键盘体验，避免引入第二套布局状态。低风险的复用目标是行为验收清单和 per-pane scroll ownership，而非拷贝布局实现。

不直接借用：GALHCG 项目树增删/重命名根路径流程、revision/cache invalidation、图节点关系编辑、源码只读跳转、Work Monitor 任务归档刷新。这些依赖 Codegraph 的 SQLite 项目注册、snapshot/revision 与文件系统读取边界；AronaClicker 对象标识和工作副本写入按 datapack pipeline 验收。

## 最小体验验收与待动态验证项

用 AronaClicker 的同一个可编辑包：从目录打开对象 A，再开对象 B；B 修改草稿但未保存时切回 A，再切回 B，确认 B 草稿仍在且包 ID/对象 ID/目标文件仍匹配；随后关闭 B、切换到另一包并返回，核对确认/保存冲突规则。至少确认 A/B 各自目录位置、选中对象、属性面板位置与焦点恢复；快速连续切换时旧请求不覆盖当前内容；关闭当前实例后的 successor 明确；刷新/重开应明确声明是否恢复，不得把 dev-only 单阅读快照说成完整 session restore。

仍值得单独补测的 GALHCG 边界包括极窄窗口、任意时刻的 pointercancel/lostpointercapture、隐藏 viewport 尺寸突变、归档读取期间换根，以及 storage 被禁用或占满。现有隔离浏览器用例已覆盖常规折叠、滚动滑块和换根时旧 Markdown 请求迟到。

## 验证记录

- 主 Agent 实际运行了 `python -B -m unittest discover -s tests -p test_codegraph_ui.py`：10 passed；`python -B -m unittest discover -s tests -p test_work_monitor.py`：6 passed、1 skipped。
- 主 Agent 使用临时数据库、临时项目样例和独立 Chrome 上下文，完整运行 `python -B verification/codegraph-live.py --browser`，退出码为 0。验收覆盖窗口分栏、键盘复位、折叠/展开、自绘滚动滑块、目录宽度与定位、跨项目实例切换与恢复、工作归档、换根后的迟到 Markdown 响应、编辑冲突后保留草稿及两端读回。Playwright Core 解包在临时目录，参考仓库未安装依赖。
- 参考仓库工作树与 AronaClicker 产品源码保持原状。调查和验证记录保存在本 Initiative。
