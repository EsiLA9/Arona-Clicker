# NEO 剧情编辑 · 样册组件、主流与互索引

作者在 Entry 选择剧情，沿调用行进入 Story，选中对白或指令，在右栏查看属性与 Flag 来源，跳到使用位置后返回。改动当即反映在相关视图，切回原版仍是同一份稿。首轮只接 Story 与 StoryEntry，Flag 作为分析与操作能力嵌入。

## 样册基准

开工先核对 prototypes/gallery/index.html、entry.html 的实际渲染和 shared.css、entry.css、catalog.css 的最终层叠。若接力环境缺样册，先取同版本仓库资源，明确记录无法比对项。保留现有 Ribbon、实例行、目录树、主题和可调分栏。不要复制演示外框、全局 CSS、模拟数据或另建一层工具栏。

- Entry 有直接样本。按同等可用栏宽比较信息顺序、密度、色带、控件、分区切换、快速搜索和检查器反馈。默认、Hover、选中、错误与只读均需可辨。真实数据契约优先，差异需列原因。
- 样册没有 Story。正文顺序和节点含义以原版为准，可复用编辑态 Chat。把样册的标题、字段、引用行、间距和交互延伸到节点与操作器。对白保留说话者和气泡，非对白以紧凑摘要穿插，动作就近出现，不把每条消息套成属性卡。右栏跟随选择，避免重复整段正文。
- shared.css 基线为 13/20px 正文、32px 控件、6px 等半径、14px 分组标题与 4×15px 强调条。entry.css 字段网格间距 12×18px，标签间距 5px。以页面实际覆盖为准，主题色映射现有令牌。重点对照 320px 检查器和 260/380px 或工作台允许的最近宽度，窄栏自然折行。
- 所有新增滚动容器必须复用 src/ui/interaction/overlay-scrollbar.ts 的 renderOverlayScrollbar、bindOverlayScrollbars 等现有能力。中栏 Chat、右栏、弹层长列表与横向标签均适用。沿用浏览树无感显隐，滚轮、拖动、尺寸变化和内容变化均可用。复用已有绑定，卸载释放，禁止仅隐藏原生滚动条、双轨或嵌套抢滚动。

## 共同边界

NEO 只选择视图。浏览实例沿用现有身份与少量位置记录，不拥有分析图、工作稿副本或第二套保存状态。工作稿、上一大版本、上次可运行、当前编辑的解析与写权限沿用既有服务。原版 DOM 绑定妨碍复用时，就地提取两边调用的最小命令。禁止另起 NEO CRUD、会话框架、通用表单 DSL 或改发行格式。

中右栏围绕同一选择做局部刷新。优先稳定节点或工作行身份，数组下标只用于本次访问。跨实例复用数据与分析，独立保留浏览位置。UF 只指剧情相关集合的查询体验，按真实调用规则区分连通、可达和 Flag 传递，无须新建并查集。不得依赖已打开实例集合。

## 顺序与交付

- [[ai/plan/task-1028-neo-story-flow|1028 样册基线与编辑态正文]]
- [[ai/plan/task-1029-neo-story-fields|1029 节点选择与中右栏共编]]
- [[ai/plan/task-1030-neo-story-operators|1030 插入与集合操作器]]
- [[ai/plan/task-1031-neo-story-links|1031 剧情引用与双向定位]]
- [[ai/plan/task-1032-neo-story-flags|1032 Flag 潜在传递与使用表]]
- [[ai/plan/task-1033-neo-story-entry|1033 复刻 Entry 样册与关联检查器]]
- [[ai/plan/task-1034-neo-story-entry-details|1034 Entry 条件、奖励与编排]]
- [[ai/plan/task-1035-neo-story-acceptance|1035 双管线与视觉复用验收]]

每步从设置进入高级编辑器，切换 NEO 验收。按 ai/guide/conventions/testing 运行相关 npm test，用例、浏览器实测、样册对照与负责人验收分开记录。临时证据放 .test-artifacts/。不以代码行数或组件数量判定复用，重点核查第二个消费方是否沿用同一渲染行为和写入路径。登记不代表施工或结项。
