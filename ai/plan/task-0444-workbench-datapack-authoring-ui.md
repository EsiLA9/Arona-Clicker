# Task 0444 · 按高级编辑器视觉语言重写数据包管理三栏

状态：待验收

## 1. 任务目标与范围

用游戏内 Story／World Advanced Workbench 的视觉语言重写「数据包管理」页签。保留左侧包库工具、中间双向启用器、右侧当前记录详情的布局。桌面三栏中，工具区、栏标题、列表、审阅字段和动作区应与同一工作台的其他页签共享视觉节奏。施工包含标题布局修正和防回归验证。

依赖 [[ai/plan/task-0443-workbench-datapack-management]] 已交付的包库、启用草案、元信息命令和 Workbench 页签入口。两处入口继续共享配置和业务动作，分别由各自的视觉组件装配。本文是施工规格，等待后续授权。

## 2. 当前实现与复现

- `controller.ts:packManagementProjection` 调用 `service-workspace.ts:renderDatapackWorkspaceParts(..., true)`，三个栏的正文仍含设置页的 `service-card`、`service-heading` 和 `pack-entry--draggable` 视觉结构。这个布尔分支只调整挂载、筛选和工具位置。Workbench 三栏业务 class 同时附加了 `service-column`。
- `createEditorWorkspaceColumn` 通过 `renderWorkspaceTitlebar` 和 `renderPanelHeaderRegion` 输出 `.panel-tabs-region`，之后 `renderWorkspaceColumn` 再用 `.workspace-column__header` 承载该区域。内层主题宿主已绘制通栏背景、内边距及底部分隔线。布局外层承载固定标题，并与 body 和可选 footer 分开。
- `workspace-controls.css` 在内层提供默认纵向 10px、横向 14px 的内边距，以及 1px 底线。设置页在 `layout.css` 中通过 `.service-column > .presentation-host-content > .workspace-column__slot > .workspace-column__header` 给外层再加 14px 四边内边距及 1px 底线。在设置页的纯标题中这些样式提供标题节奏。在 Workbench 的组合中，它把有独立背景的标题区域向内推，造成上、左、右留白和两道底线。栏间及页签下方的正常间距属于 Workbench Frame 几何。
- 隔离 Chrome 在 1440 宽度、DPR 1 测得当前中栏标题高度 80 CSS px，内层距外层上、左各 14px。在浏览器 DOM 临时移除该栏的 `.service-column` 后，内层与外层边缘对齐，只剩一条底线，标题恢复到 51px。该测量复现根因，完整三栏正文仍需重写。

## 3. 目标设计

### 三栏组成

| 栏位 | 作者界面的表现和行为 |
| --- | --- |
| 左栏 · 工具 | 沿用 Workbench 共用标题栏。正文提供「全部数据包／开发目录」的紧凑切换、导入 ZIP 和新建编辑态，复用现有编辑器控件的间距、图标和状态。开发来源错误就地呈现。 |
| 中栏 · 启用集 | 共用栏标题下直接呈现「未启用／启用中」两列，各有简洁列表标题和独立滚动区。包记录以紧凑可选行呈现，主信息为名称、版本，来源、模式与变更提示按需要显示。选中和拖放落点沿用编辑器主题角色，包色用在图标或小面积标记。启用列表保持加载顺序，保留跨栏移动、重排、同名交换和 Base 槽位规则。校验、放弃草案、应用进入栏级固定 footer，错误摘要可展开或在可达区域阅读全文。 |
| 右栏 · 记录审阅 | 用 Workbench 的审阅字段和分区呈现包图标、名称、作者、记录身份、来源、版本、依赖、同名版本及正式／草案状态。编辑态的字段和保存动作相邻，可用的复制、启用、移除和编辑入口按用途分组。录入、保存中和保存失败时均保留该记录的输入。只读、空选择和长值使用 Workbench 既有节奏。 |

对照 [[ui-style/visual-languages/authoring/patterns/workbench]]。共用 `createEditorWorkspaceColumn`、`renderWorkspaceTitlebar`、正文审阅组件及编辑器弹窗。中栏双列表可以增加工作台专用行、列表和拖放指示；它的状态、顺序计算与记录动作沿用公共服务。

### 共用层与滚动定位

从 `renderDatapackWorkspaceParts` 中提取无 HTML 的数据投影，集中产出记录身份、筛选、启用与顺序、校验、依赖、记录能力和反馈。设置继续消费该投影和它本身的模板。Workbench 用同一投影产出独立的工具、双列表、footer 和审阅模板。删除设置模板的 Workbench 分支，Workbench 栏根退出设置页视觉 class。保留两处共用的 `controller-actions-datapack.ts` 和 Runtime 命令。若固定 footer 需要调整绑定范围，在同一个工作台栏内接入现有动作。两个宿主仍以记录 ID 维护各自的选择与筛选。

栏位的语义结构如下。外层是 Workbench Frame 的列和 Presentation surface。栏标题的几何由标题组件自身拥有。选中包记录只更新列表选中状态及右栏，拖放和校验更新列表及固定操作区，元信息按记录 ID 更新列表和当前详情。稳定 DOM 层包括栏、列表滚动宿主、记录和表单，应用 Reload 沿用现有会话与来源恢复。

```text
Workbench Frame
  栏 → Presentation surface
    header → 共用标题主题区域
    body → 工具 / 两个列表滚动区 / 属性审阅与字段
    footer（中栏）→ 校验反馈、放弃与应用
```

### 适用于一般游戏工作区的防重复规则

给标题选择明确的所有者。采用 `renderPanelHeaderRegion` 的标题由该主题区域拥有背景、内容留白和分隔线，外层 `workspace-column__header` 仅负责固定定位和结构语义。确实采用纯标题的栏位可由外层提供背景、留白和分隔线，并在该宿主内限定样式。正文留白归 body，顶栏到 Frame 和相邻栏间隙归页面或 Frame。跨宿主优先复用数据投影、动作和中性组件。接入应用 Game、Settings、Area 等工作区时，核对栏根 class 及主题宿主对标题的实际样式，特别是标题已有主题宿主的组合。

施工时把该规则补入 [[ui-style/shared-patterns/workspace]]，同步更新 Workbench 视觉记录中工作类型与管理页签的装配说明。共享容器的改动仅覆盖确有重复所有权的组合。核对最近的 Game、设置页和已有编辑器的正常标题、Theme Presentation 分隔线与顶栏间距。

## 4. 施工方案

1. 建立布局基线。并排抓取 Workbench 普通文档、包管理、游戏与设置的相应栏位，记录栏边到标题背景的偏移、标题计算高度和边线来源。确认共用标题主题宿主以及设置纯标题的实际消费者。
2. 提取数据投影并分别装配两个宿主。迁移 Workbench 三栏正文和固定底栏，接入共享事件及刷新入口。撤下设置页 class、样式依赖和 Workbench 分支。保留拖放定位、校验和命令的唯一实现。
3. 按记录验证功能和 DOM 保留情况。使用有长名称、依赖、同名版本的包和编辑态记录，验证选择、空列表、拖放、应用和保存失败的表现。将结构探测及回归增加到现有 Frame 和数据包工作台验证。补齐共用样式文档。

## 5. 依赖与边界

在 0443 已有数据、动作和会话上施工。原文件编辑、包格式、旧 Runtime 编辑入口及其他游戏页面的视觉改造各自按其任务处理。一般游戏页面纳入共享标题契约的回归范围。

## 6. 验收标准

1. 在同一视口和主题中并排对比 Story、World 与数据包管理。三栏可见时内层标题背景贴合栏有效内边缘，标题分隔线只由一个层级绘制。短标题使用相同的行高和标题内间距，长标题按共用规则处理，允许随内容增高。保留原有页签与 Frame 间距。DOM 验收覆盖直接宿主，并辅以浏览器 computed style 和截图。
2. 管理页正文采用编辑器控件、主题角色、紧凑列表和审阅排版。两个列表独立滚动，标题和固定动作随栏布局保持可达。拖动侧栏、切换双栏或专注再恢复时，列表定位及右栏输入仍随原宿主保留。
3. 设置与 Workbench 双向共享草案。核对拖放、同名交换、Base 限制、校验及应用失败后重试，右栏按记录正确保存或保留失败输入，返回 Story／World 时保留原有草稿及活动文档。点包记录时验证中栏列表和滚动节点身份。
4. 验证 Settings 包管理和至少一个普通游戏工作区的标题、连续边缘和分隔线表现。覆盖既有 Frame、Settings、Story 和 World 定向回归，运行文档检查。无主题装饰和带主题装饰各验一次，避免只核对 CSS 边框而漏掉 Presentation 分隔线。

## 7. 工作项

- [x] 明确共用标题的表面和间距归属，建立浏览器基线及回归。
- [x] 提取共用数据投影，以作者工作台组件重写数据包管理三栏。
- [x] 验证业务连续性、双入口共用和游戏内其他工作区顶部，更新样式约定。

## 8. 施工记录

- `datapack-management-view.ts` 集中投影包库、筛选、依赖和记录操作，设置保留自己的模板。`editor-datapack-management.ts` 用共用栏位、审阅字段和紧凑控件重建工作台正文，中栏放弃和应用由栏级 footer 承载。拖放与草案变更复用原动作，刷新中栏和右栏，保持左侧工具。选中记录时中栏保持原节点。
- 设置纯标题的样式选择器以无直接 `.panel-tabs-region` 为条件。浏览器核对数据包管理、Story、World 与普通游戏标题均贴边，短标题高 51 CSS px，外层 padding 和底线宽度均为 0。设置纯标题仍有 14px 内边距和一道底线。给工作台中栏附加 2px 主题装饰后，内层默认边线透明，外层仍无底线。
- 使用 `addition-test` 在桌面 Chrome 验证 ZIP 导入、拖放、工作台固定底栏确认、设置入口应用、两栏独立滚动、布局切换保持输入和滚动位置、进度保存与模拟重载失败，以及返回 Story／World 后继续原工作。重写截图在 `.test-artifacts/0444-browser/three-columns.png`。
- 已更新 [[ui-style/shared-patterns/workspace]] 和 [[ui-style/visual-languages/authoring/patterns/workbench]]，将标题留白和分隔线的规则纳入共用前端约定。
- 定向回归 9 个文件、164 项通过，涵盖 Frame、设置、数据包动作与 Story／World 工作台。文档、架构、差异空白和 ES2021 TypeScript 检查通过。
