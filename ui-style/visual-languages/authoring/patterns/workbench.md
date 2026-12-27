# Workbench、Ribbon 与工作区会话

> 当前相关回归见 `tests/ui/workspace/advanced-editor-entry.test.ts`。文中带提交号的测试为历史用例，可用 `git show 提交号:路径` 查阅原始断言。

**已采用的复用约定。** 本页以列出的现有实现为准。组件专用尺寸、构成和特例适用于对应界面。

## Classic／Advanced 外壳

Story／StoryEntry 与 World 共用 Advanced Workbench 外壳。工作类型 SVG 栏的 Datapacks／Storys／IAS 入口选择左侧 Explorer；实例条的活动 Browse Instance 决定中栏、右栏和顶部业务工具，因此切换工作类型不会替换活动文档，激活实例也不会强迫切换 Explorer。普通目录按钮中只有当前目录具有按下态。数据包管理等首页命令使用普通按钮，活动内容由实例条标出。实例条中的 Story、Entry、World 项来自同一共享集合。布局视图对整个 Workbench 生效，World 不会在进入时自动切到双栏；三栏可保留 World 右侧便捷信息预留栏。Classic/Advanced、三栏/双栏/专注及 Ribbon 具体表现仍按下文共享外壳规则读取。

高级模式通过 `editor-workspace.ts` 在同一 Frame 外装配占满视口的工具组、实例条、工作类型 SVG 栏和单行状态栏。工具组用竖线、组名和图标区分命令，当前对象名称放在实例条。高级工具栏默认展开，拖动底边可在带状工具栏和单行之间切换。顶部工具组使用 panel-light 表面及对应文字角色，实例条以同一层半透明黑色覆盖未选中标签、间隙与两端留白，选中标签露出与三栏间隙相连的主题画布。实例条高 36px，关闭按钮独立占 24px。底部状态栏直接使用工作区底色。右侧显示 Runtime 的数据包组织阶段与已载入包数，状态变化只更新该提示。SVG 工作类型栏与导航栏共用左栏外框，三栏外框采用 5px 圆角。顶部与三栏之间保留 6px 空隙，工具栏下沿可直接拖动切换高度。两条 6px 栏缝以纵向三点提示拖宽，双击恢复侧栏默认宽度。正文底部的插入工具沿用 `.mini-action`。三栏、双栏查阅、专注正文共用原滚动宿主。回归入口为 `0e666f00:tests/ui/story/story-editor-workspace.test.ts` 和 `0e666f00:tests/ui/runtime-editor/runtime-editor-world-browser.test.ts`。

## 共享栏位、只读审阅与视图折叠

工具栏下沿的握把支持上下拖动、双击切换和 Escape 取消。实例条沿用独立的横向滚动区，溢出时可拖动滚动滑块；无修饰键的竖向滚轮仅在实例条能移动时转为横向滚动。激活标签后只让该标签进入条内可见区域。中键点标签使用原关闭命令，沿用未保存确认与继任实例选择。

Story、StoryEntry 与世界使用 `editor-workspace-frame.ts` 的面板、标题与轨道。视图由全局 `EditorLayoutService` 偏好决定，并按当前可用栏位计算有效呈现；切换工作类型和活动实例沿用同一布局。三栏右侧可显示便捷信息预留栏；折叠保留已挂载栏位与滚动宿主，专注时侧栏轨道为零。可见侧栏显示分隔条，三栏收起侧保留展开握把。共享目录使用 `.editor-directory-tree`、`.editor-directory-row`、`.editor-directory-chevron` 等公共 class；hover 不改变行尺寸，选中与 focus-visible 分别由 `aria-pressed` 和轮廓表达。共享样式在 `src/ui/css/editor-directory.css`，World 不依赖 Story 专属样式。

## 交互提交与区域反射

普通标签切换和目录切换在现有工作台外壳内提交。目录切换只更换左导航，后台关闭只更新标签条。定位按钮单击按业务类型定位，双击按数据包路径定位。定位先解析对应目录节点，再一起提交目标标签与左导航，随后聚焦目标行。无法定位时保留现场。Story 临时预览退出后恢复原目录和标签。Task 0517 的原文查询方式见 [[ai/archive/README#工作台历史记录]]。

## 空白实例与数据包管理

打开普通业务首页时激活唯一的空白标签。跨业务切换沿用标签 ID 和位置并重新投影首页。Story 左轨保留共享目录，「打开故事首页」才打开首页标签。内容入口先按规范身份查现有标签，命中时保留空白。打开新目标才原位使用当前空白。从内容打开另一个目标时，已有标签保留。

数据包管理沿用共享 Explorer。中栏顶部放包库范围、导入与新建编辑态，以下两列分别管理未启用与启用记录，各自滚动。点击记录只更新中栏选中标记与右栏预览。右栏「固定为标签」打开独立包记录，并复用同一套审阅字段与包库动作。独立包记录在中栏呈现，提供返回数据包首页。启用集草案、校验反馈、放弃与应用仍由包配置会话持有，反馈与动作使用栏级固定 footer。包色用于记录图标，选中与拖放反馈使用主题角色。

工作台与设置共用包库投影和数据包动作，各自绑定 DOM。空白恢复时从当前业务读首页，筛选和临时预览重置。容器留白见 [[ui-style/shared-patterns/workspace]]，会话恢复见 [[runtime-editor-and-project-checks]]。入口为 `editor-workbench.ts`、`editor-datapack-management.ts` 与 `controller-actions-datapack.ts`。

## 编辑器模态工作区

Story／Entry 编辑确认窗、表单和分栏工具窗通过 `ModalOptions.appearance: 'editor'` 复用 `modal.css` 的编辑器外观钩子。外框采用 5px 圆角和轻阴影；标题使用 `panel-light`，单行约 36px，长标题可换行，关闭按钮固定宽度；标题和底部动作不随正文滚动。正文为 `panel`，水平留白 14px，表单与操作组使用 8px 间距。短确认和表单窗按内容收高；目录、条件树等工作窗由业务 class 设定工作高度，并保留其内部独立滚动区。直接使用 `modal.open` 的 Story 编辑窗、条件引用选择和活跃编辑态包选择也必须显式选择此变体。普通游戏弹窗与可拖动主题编辑窗不使用此变体。源码：`src/ui/interaction/modal.ts`、`src/ui/css/modal.css`、`src/ui/story-editor/editor-dialog.ts`。

数据包工作文件中的「意群」沿用同一编辑器弹窗。阶段筛选、意群选择、成员列表与保存反馈归弹窗的折叠区。点击成员只切换上方工作文件，保留意群与阶段选择。缺失成员保留地址及移出动作。详见 [task-0498-authoring-content-groups（归档）](../../../../ai/archive/README.md)。

## 会话主题与共享布局偏好

编辑器会话从外部采样有效主题，工作类型切换沿用已提交主题，真正退出交还给目的页面。高级编辑器布局由公共 `editorLayout` 跨工作类型共享。Ribbon 密度不是按工作类型隔离。颜色缺项沿用 `theme-tree.ts` 的浅色角色。主题解析或投影失败时切到浅色纯色画布，移除旧背景及表现宿主图层。入口见 `editor-workspace.ts`、`editor-workspace-appearance.ts` 与 `controller-theme.ts`。

## 顶部主题浮窗与场景采样

Story 编辑器的顶部主题浮窗沿用现有 `.theme-palette` / `.theme-swatches` / `.theme-editor-entry`，列出全部色组，标记当前编辑器主题，并复用用户主题表单编辑本会话自定义主题。Area / 通讯录场景卡片以 title 提示可双击应用目标完整主题。单击仍查看属性。选择色组、双击和颜色预览只更新主题变量、背景、表现宿主与浮窗选中属性，保留顶部按钮、浮窗、Workspace、输入焦点和滚动。组件位置修改沿用既有表单结构刷新。来源、隔离和会话边界见 [[runtime-editor-and-project-checks]]，实现为 `workspace/editor-workspace-appearance.ts`、`controller-theme.ts` 与共享 header / theme actions。验证为 `0e666f00:tests/ui/story/story-editor-theme.test.ts`。

## 中栏标题与浏览历史的位置

Story / Entry 中栏的历史按钮与 workspace-heading 共用一行，按钮组位于左侧且不收缩，标题占余下宽度。仅 `story-editor.css` 对中栏 titlebar-layout 进行横排与历史组排序，不增加 DOM 包装，不改变其他工作区标题栏或刷新范围。

Story 编辑器浏览历史复用中栏 `renderWorkspaceTitlebar` 的 accessory 与 `.workspace-back` 控件，按钮位于既有 `panel-tabs-region`，不新增滚动宿主。切换走 `workspace.story-editor` 区域协调，保留顶部和正文滚动宿主，历史返回后恢复对应位置。状态边界见 [[runtime-editor-and-project-checks]]，DOM 与导航行为见 `0e666f00:tests/ui/story/story-editor-workspace.test.ts`。

## 绑定、尺寸与生命周期

高级三栏的分隔条支持拖动预览、释放保存和 Escape 回退。向内越过折叠阈值时保留展开握把，左边的工作类型栏仍可用。点击或向外拖动握把展开，恢复上次确认的首选宽度。两侧可独立收起；栏位内容保持挂载，折叠状态在离开本次工作台会话或刷新时清除。工具栏密度、布局模式和已确认栏宽继续跨刷新恢复，窄窗口压缩出的实际渲染宽度属于当下布局。

`src/ui/workspace/editor-workspace.ts` 的 `renderEditorWorkspace()` 包装 Frame，`bindEditorWorkspace()` 绑定公共布局选择、退出、ResizeObserver 和拖拽；业务只提供可用边缘和刷新/滚动/退出回调。`EditorLayoutService` 跨编辑器持有布局偏好。当前侧栏预设 300／320px，可拖范围 150–720px，中栏保留 340px。公用外壳与目录样式分别在 `src/ui/css/editor-workspace.css`、`src/ui/css/editor-directory.css`，由 `src/ui/utilities/surface-styles.ts` 按表面加载。实例状态复用见 [[workspace-columns-and-layout]]。
