# Task 1029 · NEO 剧情 · 节点选择与中右栏共编

状态：待验收

## 1. 目标与现状

story-editor/property-inspector.ts 的 editStoryPropertyInDraft 与 acceptsWorkingInspectorProperty 区分草稿和工作文件，document-projection.ts 另有历史只读路径。样册 entry-layout.js 的 field 和 shared.css 提供字段基准。 源码相对 src/ui，data-services 相对 src。

## 2. 目标设计

选中正文行，仅以浅底与侧标提示，右栏原位切到节点属性，清空选择返回文档属性。先贯通对白文本与发言者，再核对旁白、分支选项、指令各自已有可编辑字段。按验收反馈，中栏只选择和展示，不展开控件。右栏集中编辑，标题左侧用圆角 SVG 返回按钮回到剧情属性，沿用字段读写、错误提示与只读规则，原版支持而暂缺的字段列入差异表。只记录稳定选中项，不给实例复制文档。

## 3. 施工与边界

依赖 1028。遵循 [[ai/initiatives/neo-story/README|样册与共用管线裁定]]。NEO 仅切换视图，保留原版与现有工作稿。所有可滚动面板用浏览树同款自定义滑条。

- [x] 提取实际共用的字段行、标签、默认值和错误态。沿现有工作文件命令写回，输入时只更新受影响的对侧字段和摘要。
- [x] 按下述场景验证，记录证据与未覆盖项。

## 4. 验收标准

中文输入法连续输入、撤回尚未提交的非法值、切换节点和实例，检查光标、选区与滚动。中栏选中右栏显示、右改中显，切原版和保存重开值一致。历史态能选中但无法写入。

## 5. 施工记录

- 选中使用现有 selectedNodeId 与 inspectorView。点击正文行切换节点，点击正文空白或右栏标题左侧的 SVG 返回按钮清除。沿用作者版本、工作文件命令、保存回执和原版草稿字段写入。历史选择沿用独立的只读浏览状态。
- 右栏统一字段渲染、默认值与校验。组字期间及非法值只存在控件中，同一字段且已接受值、权限不变时刷新保留输入。提交后同步当前行预览。发言者变更会重算依赖发言类型的字段。数字错误与必填错误可按 Esc 恢复。
- 样册对照沿用 1028 的两页基线。字段间距 12×18px、标签距离 5px、控件最小高度 32px、等半径 6px。浅底和短侧标表示选中。长正文自适应高度，两栏沿用 1028 的自定义滑条。

### 原版字段差异

| 对象 | 1029 已接入 | 仍需在原版处理 |
| --- | --- | --- |
| 对白与旁白 | 正文、发言者、自由显示名、图片引用 | 图片目录选择、外观模板、表现与定位时间编排 |
| 点击与分支 | 按钮文案、选项文字、选项所需 Flag | 选项 ID 改名、条件、写入标记集合、卡片细节与集合增删排序 |
| 指令 | 已有数值型数量、全局标记 ID、局部标记字符串或数字、旅行区域、开幕标题 | 指令类型切换、表达式、结构值、覆盖层、局部标记改名与其他专有参数 |
| 转移和场景 | 已有转移目标、区域和角色空间 ID | 转移方式、引用选择器与定位 |
| 通用 | 节点所需 Flag、历史只读、保存、草稿节点 ID 改名 | 节点类型、工作文件节点 ID 的修改限制沿用原有命令边界 |
| 剧情身份 | 名称、公开简介、Story ID 改名入口、所属 Mod ID、来源、版本 | 世界线、起始场景、封面渐变 |

### 初版验证（中栏展开交互已移除）

- npm test -- tests/ui/workspace/neo-story.test.ts tests/ui/workspace/advanced-editor-entry.test.ts tests/ui/workspace/editor-frame-geometry.test.ts tests/ui/interaction/overlay-scrollbar.test.ts tests/engineering-modularization/author-story-view-save.test.ts tests/engineering-modularization/story-preview-inspector-ownership.test.ts。6 个文件 16 项通过。tsc --noEmit 通过。
- Chrome 1600×900 隔离浏览器，使用项目 Runtime 和独立 IndexedDB 编辑态副本，从设置进入高级编辑器，经 openAuthorDeclaration 打开《欢迎来到夏莱》后切 NEO。浏览器 IME 事件验证组字中刷新保留 zhong，确认后两栏显示「中文输入」。自动测试核对焦点、选区与原版回读。数字 32e 经主动刷新仍报错，Esc 恢复 10。
- 中右互改、复制与切换实例后分别恢复选中项。保存并关闭两个实例后重开，正文仍为「右栏写回」。另一存储连接从 stories/stories.json 读取并确认正文、选项「整理办公室」和指令数量 23。上一大版本和上次可运行均只读，切历史节点能查阅，返回当前编辑恢复工作值。
- 截图位于 .test-artifacts/neo1029/，final.png、branch.png、error-final.png、history-final.png。未对每种专有指令逐项实测，未使用实体输入法候选窗，未量化跨实例滚动像素。

### 验收反馈修订

- 中栏只保留浅底与短侧标，所有编辑控件集中到右栏。选中时「属性」左侧出现工作台共用 SVG 返回按钮，44×32px，圆角 8px。点击清空选择并回到剧情身份。
- Chrome 对照 .test-artifacts/neo1029/compact.png 与 compact-story.png。选中前、选中后、返回后三次测得 13 行纵坐标全部一致，内容高 993px，滚动位置 65px。中栏字段数为 0。验证右改中显和历史只读返回。
- npm test -- tests/ui/workspace/neo-story.test.ts tests/ui/workspace/advanced-editor-entry.test.ts tests/ui/workspace/editor-frame-geometry.test.ts 共 7 项通过，tsc --noEmit 通过。

### 字段权限与样式（首次对照，常驻文字已移除）

- 先覆盖 Story 剧情身份和已接入的节点属性。参考样册 entry.css 的 .line，行内 10px 间距，值区弹性收缩，动作按钮独立。状态均用 SVG 和文字表达。
- 可编辑项使用铅笔与实线控件。只读项保留控件形状、浅灰底和锁，正文可选取复制。普通包提示载入编辑副本，历史态提示返回当前编辑。所属 Mod ID 使用图钉和虚线框，标注创建后固定。来源、版本用无框参考值与眼睛图标。
- Story 名称、公开简介、更改 ID 沿用原版文档绑定。历史来源和版本读取声明的实际快照。工作文件中的节点 ID 保留只读说明，未将可改名的 ID 归入创建后固定。
- Chrome 检查编辑包、普通包和上一大版本。编辑包名称与公开简介写入后切换节点返回仍保留，原版名称回读一致。右栏内容宽 239、263、287、311、335、359px 均无横向溢出。未执行实际 ID 改名。对照图在 .test-artifacts/neo1029/ 下的 lines.png、ordinary.png、lines-history.png、node-lines.png 与 narrow.png。
- npm test -- tests/ui/workspace/neo-story.test.ts tests/ui/workspace/advanced-editor-entry.test.ts tests/ui/workspace/editor-frame-geometry.test.ts tests/engineering-modularization/author-story-view-save.test.ts 共 8 项通过。

### 二次修订 · Hover、自动保存与 Story ID

- 右栏去掉常驻权限文案、说明段、保存按钮和正常保存回执。只读字段保留原形状，灰底，可选取文字。创建后固定项使用实线与值末端图钉，参考值使用弱色无框排版。三类字段悬停时显示同一款提示。
- 工作文件沿用既有写入和落盘机制，旧草稿通过现有 persist 保存。写入失败与冲突保留反馈。更改 Story ID 使用 680px 对话框、58px 标题栏、32px 控件与独立引用检查区，引用检查未通过时无法确认。来源检查不完整时合并相同风险说明，保留可用的包名与文件路径。
- Chrome 隔离编辑副本中连续输入名称和正文，焦点保持，在独立 IndexedDB 连接中读取 stories/stories.json 验证两项修改已自动保存。实测同 ID 多来源阻断，另在浏览器中用两个模拟的覆盖缺口验证重复提醒合并与禁用确认。未对真实数据包执行改名。
- npm test -- tests/ui/workspace/neo-story.test.ts tests/ui/workspace/advanced-editor-entry.test.ts tests/ui/workspace/editor-frame-geometry.test.ts tests/ui/interaction/overlay-scrollbar.test.ts tests/engineering-modularization/author-story-view-save.test.ts tests/engineering-modularization/working-content-query.test.ts tests/engineering-modularization/author-editor-history.test.ts，7 文件 28 项通过。tsc --noEmit 通过。
- 当前截图在 .test-artifacts/neo1029/ 下的 clean.png、hover-locked.png、rename-plan.png、incomplete-fixture.png。
- 负责人验收：待验收。
