# R02 第一批：改编辑器时该找谁？（1381、1383）

**给 Planner 的判断：不拆五个控制器，不整体搬目录。** 编辑器里确实会同时出现“当前文档”“当前稿”“保存成功”，但它们不是同一个事实。一次点击切走的是标签；未完成输入留在原标签；已经受理的修改继续保存到原包。把三者合并反而会制造串写。更值得收束的是 UI 层的业务查询混放、少数疑似失去生成端的旧绑定。下文区分源码可确认的事实、保留理由和需要裁定的候选。

基线：本机 main `8be1a00a`，调查时 `git diff HEAD -- src tests` 为空；Afterclass 和计划归档等工作区改动不在范围内。以生产入口和当前代码为准。对照已归档的 `editor-layer-audit/layer-audit.md`（可在该 Git 修订检索）及 `editor-interaction-closure/r01-delivery.md`；R01 的浏览器/测试结果是既有记录，本轮没有重跑或重新证明。下列路径以仓库根目录为准；同段后续省略共同目录。符号优先于行号。

## 1381 · 职责与文件归属

| 层与实际位置 | 决定什么、持有多久 | 上下游与归属判断 |
|---|---|---|
| 引擎规则 `src/engine`；游戏组合 `src/arona-clicker/runtime` | 引擎提供表达式、主题、效果等规则；产品 Runtime 决定已采用哪些包、能打开哪个作者来源、如何隔离试播。作者敲键并不改玩家实例。 | `data-services/validation/theme-scopes.ts:1` 调用引擎规则；`runtime/runtime.ts:809,1726,2793` 向 UI 暴露声明会话、作者包准入与试播。不要把作者表单写进产品 Runtime，也不要把只读重开标签误当成包授权。 |
| 数据与文件 `src/data-services/{authoring,datapack}` | `AuthoringProjectIndex` 解释声明、依赖与引用；`AuthorContentSession` 持有按内容和来源选定的版本；`PackWorkingCopies` 管理当前包稿、动作、持久化序列，不持有 UI。 | `working-members.ts:329–357` 从精确作者地址、字段原值和领域校验走声明修改；`pack-storage.ts:532` 承接持久提交。`runtime-author-candidate.ts` 在构建时消费文件层快照。正常依赖，不需要每个命令经过全能控制器。 |
| 编辑应用 `src/ui/editor-application/{application,documents,navigation,author-sources}.ts` | 装配工作台、文档 provider 和资源路由；准备来源、订阅、索引。缓存/重试仅对当前会话有效；它不拥有作者字节。 | `application.ts:132–154,206–258`；`author-sources.ts:54–84,135–145,196–215` 筛正式来源、拒绝过期快照和同 Mod 的错误版本。与工作台同层，组合根知道具体 Story/World 是合理协调，不必倒置成服务定位器。 |
| 工作台与生产页混居 `src/ui/workspace` | `editor-workbench.ts` 主理标签、切换/关闭、版本视图；`author-view-save.ts` 把已受理动作的结论交给原观察者；`entity-workbench.ts`、`neo-entity-pages.ts`、`pic-preview.ts` 是实际页面/工具，而非普适管理层。 | 看调用端而非目录名。`application.ts` 装配 provider，provider 调 `components/shared` 和数据服务。编辑 Map 时别在 Workbench 写节点规则；编辑保存时也别在 Pic 页面创建新队列。 |
| 公共 UI `src/ui/components/shared/{navi,neo-controls,navi-directory}.ts` | 文本、按钮、选择器、弹窗内短期选择；Navi 的未确认集合和正式引用不是一个对象。 | `navi.ts:19,120,254,285,402` 接受 provider/候选与确认回调。目录组件使用 `workspace/editor-explorer-service.ts` 的树服务；这是 UI 内得到共同树交互，不是引擎依赖 UI。`shared/next-datapack-page.ts` 是消费包工作区能力的完整页面，不能因为在 shared 下就当无业务控件。 |
| IAS `src/ui/runtime-editor` | 是现行 Init/Area/Spot 资料编辑界面和服务（不是另一份正在运行的游戏）。`world-browser.ts:60,97` 接关闭计划并组合 `createNeoWorldDocument`；`neo-world-pages.ts:29–49` 负责页面/引用呈现。 | `editor-application/documents.ts` 注册 World provider；`neo-world-document.ts:1–26` 同时用公共 Navi、图片、世界规则、成员命令。目录名令人误会，但行为有效；领域编辑必须保留，整体挪动没有已证收益。 |
| 剧情/入口 `src/ui/story-editor` | `authoring-view.ts` 是 Entry 页面；`document-session.ts` 管 Story 会话、节点、原文和切换；`preview-preparation.ts` 负责试播委托；`entry-actions.ts` 懂入口字段语义。 | 从 Workbench provider 进入；Story / Entry 共用剪裁后的会话与工作区合理，Story 专业匹配和演出不应升级成 NPC、Pic 等页面的公共依赖。 |

**依赖的方向要区分三件事**：静态导入、运行时调用、通知。生产页面可以直接调用数据服务接受成员命令；回执再向上通知观察者，并不意味着数据服务反向调用某个页面。静态核对 `src/engine`、`src/data-services`、`src/arona-clicker` 的相对 UI 导入，未见这三处反引编辑器 UI；此结论不是全仓动态依赖证明。能证实的混合主要在 UI 内，例如纯候选查询的模块同时加载 DOM 选择器。版本、权限及成员校验仍在承接真实操作的服务内，不建议为了画直箭头加入多层转发。

## 从六个实际操作走一遍

| 用户入口 | 谁决定、谁写、谁显示；失败或切换怎么办 | 可定位的已有测试（未重跑） |
|---|---|---|
| 改普通字段，如 NPC 名称 | `workspace/neo-entity-pages.ts:40–50,131–145,168–180,338–351,386` 由字段定义生成控件，先留本地原文，提交时按 record/path/id/revision 调 `working-members.ts:329–357`。满足字段语义与来源校验后修改工作稿，实际字节持久化另行回执；无效文本不能成为作者事实。 | `tests/engineering-modularization/neo-entity-member-page.test.ts`、`working-members.test.ts` |
| 选择 Entry 适用 Init | `story-editor/authoring-view.ts:295` → `neo-navi.ts:28–35` → 公共 `navi.ts:120,254–285,402`。快选和高级共用一次确认；`controller.ts:544` → `entry-actions.ts:124–145` → `working-entry-commands.ts:129–135` 由字段决定原值见证、数组及清空语义。只浏览、取消不写；空数组仍适用全部。 | `tests/ui/workspace/neo-navi.test.ts`；`tests/engineering-modularization/author-pack-browser/organization.ts:486–512` |
| 保存失败后切页并重试 | `workspace/entity-workbench.ts:209–214` 取得原输入或已受理 copy；`author-view-save.ts:65–105,134–163` 的 retry 绑定原 action（结果未知时核对原动作，不另提交）；`working-copy.ts:268–310,918–974` → 持久层。晚到结果可以落回原包，但不得给后来打开的 B 显示 A 的成功，或清 B 的失败输入。 | `tests/engineering-modularization/author-persistence-isolation.test.ts:97–117` |
| 打开上一大版本/上次可运行 | Ribbon → `workspace/editor-workbench.ts:627–726`。有 contentId 的实体走 `author-declaration-controls.ts:30–85`，控件向 `data-services/authoring/author-content-session.ts:174–221,290` 请求选择；Workbench 的 `authorFileView:556–591` 投影只读。无 contentId 的原始文件另走 `author-file-versions.ts:151–190`，按文件和版本读。打开不写入工作稿；明确恢复才是另外的操作。 | `tests/engineering-modularization/author-editor-history.test.ts`、`author-pack-browser/history.ts` |
| 启动 Story 工作稿试播 | `story-editor/controller.ts:1851` → `preview-preparation.ts:12–32` 捕获真实标签、来源、epoch/session → `runtime/runtime.ts:2793` → `working-story-preview-preparation.ts:54–110` 固定依赖和候选并编译。试播不等于正式采用；视图已离开不能让迟到会话接管当前页。合法试播可能记录可运行版本，不应误称整个过程“完全无写入”。 | `tests/engineering-modularization/story-isolated-preview.test.ts`、`story-preview-inspector-ownership.test.ts`、`author-preview-run-storage.test.ts` |
| 打开 Pic 看图与缩略图 | `workspace/pic-gallery.ts:30–57` 挂载缩略图；详情走 `pic-preview.ts:21–49,108`。当前稿优先精确 copy；上一大版本读取对应 record 资产并核验 epoch/revision；上次可运行只接受该版本自带安全 URL/内嵌值。缺少字节就没有图，而不是用今天的图冒充昨天；读取不写文件。 | `tests/ui/workspace/pic-gallery.test.ts`、`tests/engineering-modularization/working-picture.test.ts` |

## 1383 · 状态所有权：同名“当前”不等于重复掌权

| 谁/实际位置 | 可以写的事实 | 只是读者、临时状态或无效后丢弃的部分 |
|---|---|---|
| `UIController`，`src/ui/controller/controller.ts:162–185,243–288,623–647` | 应用页面的进入/离开、浏览器挂载与卸载协调；创建导航和编辑访问会话。 | 读编辑器未保存状态供离开保护、调度界面刷新。页面隐藏/冻结不是写文件成功的回执。不是编辑器活动文档、原稿或包版本的主人。 |
| `EditorApplication`，`ui/editor-application/application.ts:132–154,206–264,295–350,353–427,559–565` | 装配文档和工具，协调来源变化、把目标分派到对应 provider。其 `WorkbenchAuthorSources` 持有缓存/订阅，不是作者包注册表。 | `browseInstances` 读 Workbench，未确认输入为聚合判断；`activateEditorBrowseInstance` 等方法转给 `EditorNavigation`。部分包装是公开调用/测试入口，没有发现第二份标签或修订。 |
| `EditorWorkbench`，`ui/workspace/editor-workbench.ts:203–233,262–293,371–429,488–519,556–591,938–952` | 经 `BrowseInstanceManager` 管理哪个标签活动和实例状态容器、左右栏/目录、关闭记录、文档视图世代、挂载租约。只有自己接受切换后才提交外壳。 | Ribbon 当前显示的版本不拥有历史声明；`authorFileView.canWrite` 是对当前实例/来源的活性判断。Provider 的 pending、composition、closePlan 是询问而非复制。 |
| `StoryEditorController` 及其 `StoryDocumentSession`，`ui/story-editor/controller.ts:172–196,471–475`；`document-session.ts:59–91,158–199,222–299,649–701,742–857` | 负责当前剧情上下文内的节点/局部焦点、编辑原文、组合输入和浏览快照；离页记录快照，返回后重新解析来源及节点。 | 当前 Story 状态与 Workbench 活动标签是两种焦点。原文属于该实例/输入；工作稿归文件层。会话和输入代数保护迟到通知，controller 并不拥有全局文件队列。|
| `PackWorkingCopies`，`data-services/datapack/working-copy.ts:234–247,268–310,524–545,858–884,918–974` | 按 record、epoch/session 保有当前不可变工作稿引用、修订、原动作、撤销和保存队列，操作落盘由持久服务产生真实回执。 | 不替页面判定“可关闭”“当前在看哪个标签”；工作稿被接受不等于已保存。即便原页已释放，到达的回执仍属于原 record/action。 |
| 观测与版本的真正协作者 | `author-content-session.ts:174–221,290` 决定历史声明选择；`story-editor/working-document-save-session.ts:26–85` 持有此页接受的 copy/输入代数；`workspace/author-view-save.ts:83–162` 订阅原动作；`editor-application/workbench-view.ts:219–264,413–449` 记页内 DOM 焦点和滚动。 | 文件层回执、标签局部提示、历史查看模式、DOM 焦点彼此不能替代。旧观察者解除绑定不是撤销磁盘动作，不要用清空 pending 假装保存成功。 |

四个最容易误判的时刻：

1. **切页**：`EditorWorkbench` 先准备离开、检查未确认输入/组合输入；准备打开新页失败会按原快照回滚，成功才释放前一挂载（262–293、371–429）。Story 的 `prepareTransition` 结束内联输入并核验组合状态，不是保存整个包（`document-session.ts:676–683`）。
2. **关闭**：`editor-application/navigation.ts:277–311` 在确认、未完成输入和 closePlan 都允许之后才关闭。Story 会检查实例、修订、输入代数，不把 A 的成功当作 B 可以关闭的依据；关闭只释放该访问的 UI 和局部资源。
3. **同 Mod 换包**：`editor-application/documents.ts` 恢复时由旧 hint 查当前合法来源并提示来源变化；`navigation.ts:348–388` 按请求代数/活动标签/包修订拒收过期查找。`editor-workbench.ts:488–519` 有未确认或收尾工作的实例不能拿新来源覆盖旧稿，可另开。可以定位同实体，不等于旧草稿获得新包写权限。
4. **迟到回执**：`working-document-save-session.ts:26–85` 检查原实例的输入与工作稿，再交 `AuthorViewSave`；磁盘动作照常结算。新页不受旧回调影响、不丢新输入，已保存的原包也不应被 UI 拒收误报为未写。现有浏览器测试 `author-persistence-isolation.test.ts:97–117` 用 A 成功/B 失败/回到 B 重试区分这些职责；本轮只读其源码。

## author-navi 与 Story 遗留：哪些还能用到？

| 符号（`src/ui/workspace/author-navi.ts`） | 实际消费与边界 |
|---|---|
| `storyNaviRows:23–75` | `story-editor/entry-actions.ts:151` 生成受来源、声明与可见范围约束的 Story 候选，不是网页的绘制代码。 |
| `naviResults:97–105` / `linkedStoryNaviResults:109–126` | 前者由 `workspace/author-organization-controls.ts:124` 和 `story-editor/property-options.ts:62` 使用；后者负责剧情片段/搜索排序，同文件 `openAuthorNavi:158` 在 story 类型调用，因此即便退掉旧 combo，专业查询仍活着。 |
| `openAuthorNavi:129–195` | 工作文件组织 `workspace/pack-working-files.ts:400` 和 `workspace/author-diagnostic-review.ts:334` 真实消费。它适配嵌套弹窗和原始行身份，使用公共 `renderNaviChooser/bindNaviChooser`。组织选中后定位原文件，诊断选中后生成修复预览；两者均不把“选中了”当作作者写操作。 |
| 旧 Story 绑定 | 正常可写 Entry 从 `story-editor/document-projection.ts:215–244` 注入 provider（`controller.ts:537`），到 `view.ts:404–419`，`working-entry-fields.ts:16–25` 使用公共 Navi；`authoring-view.ts:180–186` 的旧附件需要缺少该服务。在这条正常链上旧 combo/弹窗不是主入口。但非文件资料分支仍有标记（同文件 148、169），结构化结果及历史测试也仍引用相关路径。`binding-document.ts:98`、`binding-node-interactions.ts:11–21` 有监听并不证明可见入口，也不能因正常入口不走就断言所有状态均不可达。 |
| 已清退、不应恢复 | R01 已退的不是整个 Story 文件管理，而是旧资料快捷操作（见 1379 的生成条件分析）。现行工作文件、资料关联、正式目录、结构化效果、局部 Flag 和 Story 试播都不能据此删除。当前 `story-editor/region-binding.ts:19–76` 的绑定/释放仍服务实际页面。 |

## 三类增量的真实修改成本

这里用“必须懂几处协议”衡量成本，不用文件数作质量指标。

| 维护需求 | 已有生产范例、最小改动面 | 不应顺手做什么 |
|---|---|---|
| 普通字段（NPC 名称） | `data-services/contracts/datapack.ts:204–207` 定义 NpcDef；`workspace/neo-entity-pages.ts:40–50,193–200` 的 specs 把 text/number 等接进已有控件和上面的原文/提交链。如果数据中已有字段只缺展示，通常改 specs、相关校验及行为证据即可；真正新增作者字段再查声明、Schema、必要的默认值和领域消费。 | 不必改 UIController，不为 NPC 建独立表单。可选字段清空、0、失败原文要保留其各自语义。 |
| 多选引用（Entry 适用 Init） | 现成 chooser 已支持 multiple、去重、取消、提交时重查身份；Entry 字段适配将数组交给自己的成员命令。普通实体通用字段目前以单选渲染/取 `values[0]`（`neo-entity-pages.ts:195,328`）。若要给普通实体新增多引用，需表达字段基数、读写数组、空集语义、来源/引用校验；若声明原先不支持还需 schema/索引和使用方。 | 不要重写 Navi，也不要把所有单选返回值一律转数组。没有真实新字段不能把这个扩展成本判为现有功能缺陷。 |
| 专业工具（表达式编辑） | `workspace/neo-entity-pages.ts:393–394` 提供当前声明来源及选项；`neo-value-expression.ts:88–120` 自己管理结构化草稿、校验、确认，再交原页的 commit。`author-local-input.ts:4–70` 已有组、字段身份和组合输入管理；新增有局部输入的工具要接此生命周期；若使用现行 dataset 识别，还需检查 `neo-professional-input.ts:5–34` 与该页 identify。 | 不把表达式语法或地图手势写进公共 Modal。添加“对话框”本身比给异步工具接来源、离开、失败输入和历史只读简单。已有 `tests/ui/workspace/neo-value-expression.test.ts` 可作功能边界参照。 |

## Planner 裁定表（候选，不是本轮施工单）

| 优先判断 | 源码证据及实际收益 | 风险、最小方案与保留理由 |
|---|---|---|
| **建议接受：中性命名公共编辑弹窗**（仅归属） | `story-editor/editor-dialog.ts:7–17` 实际只设 editor 外观、显式关闭、浮动滑条及焦点返回。已有非 Story 消费者：`workspace/working-list-controls.ts:208`、`affector-item-form.ts:133`、`neo-value-expression.ts:116`，以及 `runtime-editor/world-edit-ports.ts` 的类型。新专业工具不该因为调用通用弹窗去 Story 找业务接口。 | 仅移动这一实现到公共编辑控件附近、改中性符号和直接 imports；不留转发壳，不随迁 Story 业务样式。风险是 CSS class 或焦点返回丢失；保持实际选择器、关闭与焦点行为，拿 Story 和一个非 Story 工具验证。 |
| **有条件：区分纯候选查询和弹窗挂载** | `workspace/author-navi.ts:23–126` 有不依赖 DOM 的查询，入口同时导入组件、滑条和弹窗。纯查询也须从这个 UI 装配模块导入，容易误把它与旧 UI 一并删除。 | 若下一次需要查询演进，仅剥离纯函数及行类型，保留同套规则及原始行映射；不要再造 provider、层层转发或改查询算法。不动也不影响产品正确性。风险是去重、scope、歧义或片段匹配漂移，可对照 `author-navi.test.ts`、`author-linked-story-navi.test.ts` 与两类实际消费者。 |
| **暂不删除：旧 Entry 局部选择/事件** | 正常来源已走公共 Navi，仍维护旧标记、绑定与专用弹窗，判读消费者困难。生成条件及反例见上表。若能证明无活入口，删掉这段可减少双轨维护。 | 最小下一步只在原有正常、历史、失源与非文件回退入口验证能否生成**可执行**旧控件。仅移除已证不可达的生成与专属绑定；保留公共查询、结构化编辑、试播、现行绑定。没证实前维持现状。 |

**无需整改**：现阶段没有证据表明五个对象各自保存一份权威稿、版本或回执。不建议拆控制器、重写持久化、把 Workbench 和 Story 的两种焦点合一，或为了对齐目录重命名整个 runtime-editor。公开导航包装中有测试消费，某些还服务 Story 工作台刷新，不能按“方法体只有一行”批量删除。

**验证边界与停止点**：核对实际 import、公开/内部调用、赋值与清理、测试用例源码和 R01 报告；未执行浏览器、产品测试或运行时全状态可达性证明。没有修改生产源码或测试，没有运行 1382 或 1384–1391，没有替负责人验收。两项调查待 Planner 与负责人裁定。

文档交付检查：`npm run task -- check` 通过（Initiative、Task 与 Focus 一致）；`npm run check:docs` 通过（173 份 Markdown，0 错误）。这些是文档/计划检查，不是产品回归证据。
