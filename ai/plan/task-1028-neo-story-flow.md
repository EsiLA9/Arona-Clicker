# Task 1028 · NEO Story · 样册基线与编辑态正文

状态：已完成

## 1. 目标与现状

editor-workbench.ts 的 projectActive 在 NEO 直接返回空列。editor-application/application.ts 的 createEditorWorkbenchProjection 调用它。story-editor/document-projection.ts 的 businessProjection 已处理工作文件与历史来源，view.ts 的 createStoryEditorFlowColumn 使用 renderChatEntry。 源码相对 src/ui，data-services 相对 src。

## 2. 目标设计

先并排打开样册两页与原版 Story，记录字号、行距、分组、字段、Hover 和检查器宽度。沿用工作台外壳与作者文档解析，在空列分支只接入 Story。共用读取与版本控制，避免为了取数据先渲染原版。中栏按原顺序展示场景、对白、旁白、选项、指令及调用，右栏先放剧情身份和来源。可复用编辑态 Chat 的头像、气泡与表现，禁止推进游戏、自动追尾或触发运行时效果。空稿允许后续插入，无法投影时给出原因，未知节点保序只读。

## 3. 施工与边界

以工作树已有 NEO 开关和空列为起点。遵循 [[ai/initiatives/neo-story/README|样册与共用管线裁定]]。NEO 仅切换视图，保留原版与现有工作稿。所有可滚动面板用浏览树同款自定义滑条。

- [x] 接入真实 Story 和独立中右滚动区，使用现有 overlay 组件并释放绑定。
- [x] 按下述场景验证，记录证据与未覆盖项。

## 4. 验收标准

从设置进入高级编辑器，打开长剧情、空稿及非 Story 实例。核对节点数、顺序、长文本换行、未接入实例仍为空。拖动自定义滑块、折叠右栏再展开、切回原版，确认无双滚动条。保留样册和实装同尺度对照。

## 5. 施工记录

- 施工：在 Story 作者文档解析后分流，复用编辑态 Chat、场景和转移预览，指令用摘要。右栏展示身份、来源与版本。两个内容区分别绑定 overlay，列解绑时释放。未接入原版交互、试播或自动追尾。
- 样册：Chrome 1600×900 同尺度打开 index、entry 与原版。正文 13/20px，字段网格间距 12×18px，标签间距 5px，分组标题 14px 和 4×15px 强调条。shared 控件 32px、圆角 6px，Hover 用浅色填充和描边。实测 Entry 右侧 viewport 446px，原版右列 315px，节点外层 16px/normal，原版节点悬停描边。沿用工作台列宽和 Chat 内部排版。NEO 此步只读，不显示可点击的节点悬停态。
- 自动化：npm test -- tests/ui/workspace/neo-story.test.ts tests/ui/workspace/advanced-editor-entry.test.ts tests/ui/workspace/editor-frame-geometry.test.ts tests/ui/interaction/overlay-scrollbar.test.ts，4 文件 11 项通过。tsc --noEmit 通过。
- 实测：设置 → 高级编辑器 → 夏莱办公室 → 主线故事 → 夏莱篇 → 第一章 → 欢迎来到夏莱 → 起始 Story → NEO。13 个节点 ID 与原版逐位相同，初始在顶部，拖动中栏至 243px。右栏折叠后恢复，267/315/387px 宽度检查，切回原版 13 节点，切到 Entry 中右为空。临时长文本检查无横溢，右侧滑块拖到 304px 时中栏保持 0。每栏一条自定义轨道。最终复测滚轮与旁白对比度。
- 证据在 .test-artifacts/neo1028/，index.png、entry.png、original.png、final.png、final-bottom.png 为同尺度对照。empty-fixture.png 使用 newStory 临时空稿投影到浏览器工作台，wrap-fixture.png 用临时 DOM 长文本。未从编辑态包实际新建空稿，未实测历史版本切换，未知节点与无法投影由测试覆盖。
- 负责人验收：用户已确认通过。
