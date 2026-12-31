# 1337 · 公共组件、样式与实际挂载边界

核查修订：`86c97e74`，维护组 1330–1332 已合入；本报告仅核查正式 `src/ui`，不含 Afterclass。以下为源码核查与已有测试的证据范围，不宣称本轮已重跑测试或实机。沿“控件绘制 → 实际挂载者 → 领域命令”核查，避免把 CSS 类名相同误认成统一交互。

## 一、实际组件与消费者

| 控件 | 真实实现和谁决定行为 | 消费者与例外 | 判断 |
| --- | --- | --- | --- |
| 身份概览与来源 | `components/shared/neo-document-identity.ts` 的 neoIdentityOverview / neoDocumentSource；neoValue 提供 ID、固定/只读提示 | Story/Entry 的 `story-editor/target-view.ts:renderStoryCardOverview` 额外有渐变和卡片编辑行为；IAS `runtime-editor/neo-world-pages.ts` 与 Enhancement `neo-enhancement-document.ts` 调同一组件。普通实体 `neo-entity-pages.ts` / 专用实体 `neo-specialized-entity-pages.ts` 用 neoValue 自组身份与文件、来源行；Pic `pic-preview.ts` 用自己的图像标题和 ID 区。 | 真复用与合理专用并存。普通实体的“基本身份”右栏只复用底层行，不共用来源折叠和长地址展示，属于可轻度统一的展示，不必强制 Pic/Story 的身份主图一致。 |
| 文本、枚举、按钮 | `shared/neo-controls.ts` 的 neoLine、neoTextControl、neoSelectControl、neoAction、neoValue；输入行的 mode 含 edit/locked/fixed/reference，未知选项保留原值 | `story-editor/authoring-view.ts`、`working-entry-fields.ts`；IAS 的 `neo-world-pages.ts`、`working-spot-payments.ts`、`working-spot-functions.ts`；普通实体、强化、Pic、地图以及包管理。 | 基础外观和原生控件真复用；只读 attrs、捕获输入、提交仍由页面负责。mode 是展示/提示而非写权限，不能单凭 shared 样式认定权限一致。 |
| SwitchTabs | `shared/switch-tabs.ts` 调 `tabs.ts:renderTabs`，输出语义 group+action，bindSwitchTabs 按 group 委派；setActive 就地更新 aria-selected/theme 状态 | `neo-document-columns.ts` 用于普通/IAS 页面；地图右栏三组 Tabs；Pic 预览底色；包管理范围；Story 的左/右栏。Directory `directory-management.ts:renderTabs` 则直接调用底层 renderer、管理自己的 directory-tab 与内页隐藏/滚动恢复。 | 绝大入口真复用。Directory 共用底层样式与按钮输出，但不走同一绑定器；其双常驻页、独立滚动是合理特化，若想统一应仅统一切换/输入门禁，不重写目录会话。 |
| 引用选择与关系展示 | `shared/navi.ts`、`navi-directory.ts` 使用同一 EditorExplorerService 与目录 projection；`reference-preview.ts`、`neo-relation-card.ts` 只包装解析后的卡片，不决定目标或跳转 | StoryEntry 的 `document-projection.ts:storyNaviProvider`→`neo-navi.ts` / `view.ts`；普通/专用实体 provider、IAS `neo-world-document.ts`、地图字段弹窗、条件树 `conditions/dialog.ts`、Enhancement、世界默认区域。关系卡用于 Story `neo-reference.ts`、通用 `neo-author-relations.ts`、IAS 默认区与邻边、地图边。 | 真共享搜索/选择/树；关系卡故意由各领域传入地址。历史只读仍有版本证据问题，见下文。 |
| 集合行与拖拽 | `story-editor/neo-collection.ts` 的 neoInsertionPoint、neoRowActions、bindNeoCollection；接收 insert、rowAction、move、Story 专用 placeCursor 回调 | Story 节点、`working-list-controls.ts` 通用条件/效果集合、`unified-affector-editor.ts` 持续影响、`neo-area-map-inspector.ts` 节点功能。地图坐标画布拖拽与包顺序拖拽是不同的领域手势。 | 不是几套拖拽外观。四类实际消费者共享同一事件绑定和合法落点检查，Story 特有插入游标可保留。模块放在 story-editor 是历史命名/归属问题，可移公共层，不复制实现。 |
| 编辑弹层 | `interaction/modal.ts:ModalManager` 统一弹层栈、焦点、Esc、Tab 循环、归属、待确认输入；`story-editor/editor-dialog.ts:openStoryEditorDialog` 是复杂编辑的通用包装 | 除 Story ID/渐变与池编辑外，Affector、working-list、数值表达式、Enhancement 全局化确认、IAS 的接口包装均导入。Pic/Map 某些简单表单直接 modal.open，条件树和 Navi 使用自己的 ModalOptions 但并非另一套 ModalManager。 | 复杂包装是事实上的公共控件，而非 Story 领域能力。直接 modal.open 的取消政策可能不同，需要区分明确确认/可取消查阅，不能一概强制同样 dismissable。 |
| 输入错误 | neoLine 仅提供普通 label 下的 small[role=alert]（group=true 不生成）；`workspace/author-local-input.ts` 共用候选组、原始值、witness 与 IME 恢复 | Story `neo-fields.ts` 直接在行上写 aria-invalid/alert/data-editor-pending、Esc 恢复；普通实体 `neo-entity-pages.ts` 的 captureInput/commit/report、IAS `world-browser-bindings.ts` scalar/复合绑定；地图右栏有专用坐标 typing、aria-invalid、焦点恢复与状态提示。 | 输入正确性与错误展示不是同一件事。已共享候选持有机制但仍分开编写事件标志/恢复/提示，值得以行为差异为依据做公共 UI 辅助，保留领域值解析与事务。 |
| 图片预览 | `selected-picture.ts:renderSelectedPicture`、`editor-picture-thumbnail.ts`、`pic-gallery.ts:mountPicGallery`，共享安全图片、主题染色及占位替换 | Navi（目录/搜索中栏/右栏）、编辑树、Pic 素材目录；`pic-preview.ts:readPictureUrl` 被 Pic 详情、Gallery 和 `area-map-projection.ts` 使用。详情自己解码绘制与元数据；地图 canvas/SVG 的 mask 单独适配。 | 作者来源读取与安全绘图真复用；详情/地图的显示用途合理特化。缩略图异步缓存存在边界风险（下文）。 |
| 滑条 | `interaction/overlay-scrollbar.ts`：native viewport、thumb、ResizeObserver、MutationObserver、轴向支持；`editor-directory-scroll.ts` 只是目录外壳 | 目录、NEO 文档中右两栏、Navi、Modal、Map inspector、Pic Tabs、包管理列表、Ribbon 与实例横条。使用者仍 owns viewport scroll memory。 | 公共服务成熟，不应为三栏重新发明滑条；个别原生文件 textarea/画布并不意味着另一套同类服务。 |

## 二、样式、生命周期及可观测行为

- `main.ts` 载入 game.css，后者导入 workspace-controls.css、editor-shared.css 与 overlay-scrollbar.css。同步的 `utilities/surface-styles.ts` 直接导入 editor-workspace.css、editor-directory.css、navi.css、neo-conditions.css、neo-document-shared.css；只有 Story 业务 `story-editor.css` 按需动态加载。IAS 另有 `neo-world-document.ts` 的 neo-world.css，地图通过 loadSurfaceStyles('area-map')。身份、控件、复杂 ID dialog、集合行及关系卡样式放在 editor-shared/neo-document-shared.css，其中虽保留 story-id-dialog 类名，却不靠整个 Story 样式才能生效。不要按类名消除视觉差异；已有独立 CSS 加载方向正确。
- `neo-document-columns.ts` 把中、右分别建成 overlay viewport，绑定 tabs、领域 bind 与 scrollbar，dispose 使用 finally 逐层释放，bind 抛错同样释放；切换页面前拒绝已有未确认 authorInput 或 data-author-composing。地图右栏独立投影，是因为节点选中后需要画布/抽屉即时同步，`neo-area-map-inspector.ts` 的 dispose 释放三组 tabs、函数集合、滚动、回调引用。不能仅以结构不同判为重复生命周期。
- `switch-tabs.ts` 的 click 有明确组归属、不可选时不调 select、重复点击当前项无操作，有 native button 聚焦与 Enter/空格。未提供 roving tabindex / ArrowLeft 与 ArrowRight 的统一 tab 切换；这是当前鼠标优先约定下可记录的键盘体验缺口，不能说键盘完全不可用。若需完整 tab 键盘语义，调整同一组件及 Directory 的共用入口，不能页面各补一次。
- `bindNeoCollection` 用 AbortController、pointer capture、RAF、HTML Drag & Drop；Esc、cancel、lostcapture、dragend 或 dispose 清理局部拖动态。限制同一 collection，合法 drop 才调用 move。普通行有真实按钮可键盘激活，readOnly/writable 由调用者决定是否渲染/绑定；不从 DOM 自行写领域数据。
- `ModalManager` 栈具有真实焦点圈、关闭恢复、嵌套 owner 识别和合成输入/未确认候选检查。复杂包装主动 focus 并禁点击遮罩关闭；Navi 的取消和关闭由 onClose 释放 binding。条件对话框内部 reference ModalManager 连接父层，取消子层不应写外层。与页面自写 document.body 级弹窗需分别核实 owner 与取消行为。
- `navi.ts` 提交检查 host.isConnected、序列化字段 token 与候选 witness，取消不 write。快速下拉 Esc恢复输入、Enter 唯一 exact 匹配且检查最新候选；高级选择初次只预览、确认时调用域回调；目录使用真实 tree service，释放自身绑定。1332 已移除伪造完整 UIContext 的断言（只需转义与可选 header 主题能力），迟到 filters 与旧字段打开来源经过 session.valid，保留明确的 import type 回边。不要将此已处理问题再计为待整改。
- `mountPicGallery` 从实际作者 copy 或固定来源取缓存 key，只 patch 单张图片，占位节点 identity 不变；IntersectionObserver、MutationObserver、error listener 都随 signal 释放，异步回填核对 root、key、pack revision。详情 `bindPicturePreview` 读取/解码完成后核对 signal、挂载与来源，再绘图；底色视图偏好来自 editorLayout，不写作者内容。
- 冷开检查已有 `withSurfaceStyles` 的 ready/pending、trigger/owner/request witness；不存在必须先开 Story 的显式依赖。是否所有实际页面在干净浏览器冷开时都正确加载、切换无 CSS 差异，本轮没有运行浏览器。

## 三、值得整改的明确边界和条件风险

### A. 历史引用查阅仍可能从当前索引取候选（高，跨 1334/1338 共一项）

**源码事实：** 普通 `neo-entity-pages.ts:neoEntityColumns` 已让 historical authorContext.nameOf 回退 ID，但其 Navi provider 的 rows → rowsFor → neoEntityRowsFor 仍走 ctrl.index；canBrowse 仅判断 r.source，browse 调 ctrl.files.openDeclaration；构造字段 readOnly:!p.editable。专用实体 `neo-specialized-entity-pages.ts` 存在同类 provider。Navi 的 readOnly 禁止写，却仍提供高级查阅和可浏览卡片；1332 的 witness 确保所见当前候选未变，不证明它是同版历史候选。

**反证与影响：** `author-semantic-reference.ts` 的共享关系预览已经在历史无同版证据时禁止跳转；Story `document-projection.ts` 在 historical 时不注入当前 authoringProjectIndex/意群，现有 Story 历史测试只允许本篇节点 locator。故“当前只读”仍可浏览是有效产品行为，不应把所有 readOnly Navi 统一设为不可浏览；问题在历史视图的 provider 来源证据。存在显示当前名称、当前关系甚至打开当前声明的可能；外部导航是否还有其他挡板，交由 1338 核实，不宣称已在实机复现。

**最小改法：** 历史 provider 缺精确同版索引时直接不提供当前候选、预览身份仅显示已有历史字段 ID、不提供 browse；保持当前但只读依赖仍可精确查看。可共用 author-semantic-reference 的历史裁定，不新建泛化引用系统。

**验证：** 用普通实体/专用实体真实页面，A 历史引用的对象当下有同 ID 改名或另包替代，检查左/中/右预览不借当前值且不跳；当前只读依赖可浏览；现有 Story、Map 历史边界不回退。现有 author-file-version-selection.test.ts 的断言只覆盖 semantic reference API；neo-navi.test.ts 的 read-only 浏览只覆盖当前/无版本语义，不能替代历史真实入口。

### B. 通用集合和通用编辑弹层仍挂 Story 业务名称（低至中，证据确凿的归属问题）

`story-editor/neo-collection.ts` 的三件通用能力被 Map、Affector、working-list 直接使用，`story-editor/editor-dialog.ts` 的 openStoryEditorDialog 被数值表达式、IAS、Enhancement 等依赖。后者仅使用 ModalManager.open 端口（editorLayout 导入未实际使用），未读取 Story 状态。它们的部署样式也都在共享 CSS。应保留现有公共行为而不是再造同类。未来适合按使用语义迁入 shared/interaction 或 editor 公共目录；Story 特有游标作为现有可选 callback（或从业务侧提供游标实现），无需建立复杂层转发。若只为挪文件名，收益低，优先修数据与生命周期。

验证：Story collection、Map function collection、Affector、working-list、复杂 dialog 冷开及释放；检查不重新全量载入 Story CSS。现有测试：neo-story-collection.test.ts、neo-map-node-edit.test.ts、neo-working-list-expression.test.ts、neo-document-columns-lifetime.test.ts、neo-condition-dialog.test.ts。

### C. 普通实体字段、IAS 与 Story/地图的错误提示/合成输入仍分散（中，建议先精确比较）

**源码事实：** `neo-fields.ts` 的 Story held input 会生成行级 alert + aria-invalid、保持原值并支持 Esc；普通 `neo-entity-pages.ts` 用 draft.inputs/AuthorLocalInput，另有 report 状态与本地 composition 事件；`world-browser-bindings.ts` 用 composingDirect Map 和 local begin/end，`neo-world-rules.ts` 独立设置 title/aria-invalid，Map 坐标有 typing Map 和专用焦点处理。统一 neoLine(group=true) 本身没有 small[role=alert]，普通实体页面多用 group=true；不能直接共用 Story 的 error DOM 更新代码。候选持有已用 AuthorLocalInput 部分收束，不是重复保存机制。

**影响/最小改法：** 如果同类合法/非法输入的体验要求统一，可从真实错误显示/清除、组合输入与 Esc 取消的小型辅助能力着手，明确可以拥有 0 / false / 未指定，仍由页面提供领域校验、命令回执和准确字段身份。先测试普通实体、IAS、Map 与 Story 在拒绝后是否同时保留输入、旧文件、当前标签与错误原因；不要把地图实时坐标输入强行统一为需点确认的表单。没有本轮实机证据证明所有错误体验相同或发生数据丢失。

### D. Gallery 暂不可读与永久缺图共用缓存结果（待复现）

`pic-gallery.ts:entryFor/load` 按 copy 或 packs 对象缓存，address 含 record/revision/path/packHint；`readPictureUrl` 若异步期间来源 revision 不再可用会返回 undefined。load 会把所有 undefined（包括迟到/失败）设置 unavailable=true，pending 不在完成时清理。DOM apply 的 owner/revision 防线阻止错误画面回填，但缓存仍可能记住旧请求的 unavailable；固定包恢复到同 source key 时可能继续“未找到图片”而不重新读。如果 copy/版本/witness 已变则会得到新缓存，本风险限定于复用同 key 的场景，未验证 A→B→A 是否实际复用。

最小验证：人为挂起旧缩略图读取，正式来源切换再返回同包、相同声明修订，确认不会被旧失败永久污染；当前读到实际缺图时仍保持正常缺图提示且不重复发请求。若成立，区分 stale/cancel 与 confirmed missing，仅缓存后者，并清除已结算 pending。避免改动所有图片引用校验规则。

### E. 旧 Story 专属选择器代码仍存在，但正式消费者需另核实（证据不足）

`story-editor/linked-story-combobox.ts` 独立维护快速下拉、焦点、键盘高亮；`linked-story-navi.ts` 使用原生 dialog + 自己过滤/树选择，`required-flag-dropdown.ts` 又有局部 Flag 下拉与事件线路。Controller 仍导入并有回调，但需区分函数被引用与存在实际触发 DOM。现行 createNeoEntryColumns→renderWorkingEntrySelect 在 actions.navi 存在时直接走公共 Navi；authoring-view 中 linked-story-attachment 仅 neo?.navi 不存在才渲染，`renderRequiredFlagControl` 未找到任何源码/测试调用者，现有真实 author-linked-story-navi 测试保护新的正式选择器。不要把这些文件简单判为现行重复，先查实际无 Navi Provider 的 DEV/只读/失败分支以及旧 selector 生产者。若证实无生产者，删除无主 UI/专属 CSS/监听注册；保留通用选择并确保原快速确认/深层目录与 Flag 语义无需退回旧实现。

### F. 小范围视觉复用与合理保留

普通/专用实体右栏用 neoValue 自组身份来源，而 Story/IAS/Enhancement 调 neoDocumentSource；可将长来源/版本/文件显示规则统一，不能强制 Pic 素材的大图标题和 Story 渐变卡一致。Directory 的目录设计/内容 Tab 可在保持双页面和滚动上下文前提下借统一 group bind，但无需为此更改目录数据；节点坐标画布不是集合行拖拽，保留。地图关系卡、Story 引用卡与通用实体卡虽具有自己的领域地址，底层 neoRelationCard 已共用，不需要建立统一的万能“引用 UI 控制器”。

## 四、已有测试证据与覆盖缺口

| 已有文件（本轮只读） | 实际保护行为 |
| --- | --- |
| tests/ui/workspace/neo-controls.test.ts | 未知选项原样保留、输入转义/锁定提示、Tab 语义选择与 setActive 不额外派发。 |
| tests/ui/workspace/neo-navi.test.ts；tests/engineering-modularization/neo-navi-witness.test.ts、author-linked-story-navi.test.ts | 取消、多选/预览分离、当前只读浏览、真实目录树、候选修订检查、1332 的键盘一次确认与旧字段迟到取消；实际 Entry 的新选择器不改左目录。 |
| tests/engineering-modularization/neo-document-columns-lifetime.test.ts；tests/ui/workspace/surface-styles.test.ts | page bind 抛错与 dispose 失败仍释放共享绑定；旧/脱离 trigger、owner 释放、CSS 加载失败重试。 |
| tests/ui/workspace/neo-story-collection.test.ts；neo-condition-dialog.test.ts；neo-working-list-expression.test.ts | Story 行操作一次修订、稳定身份、取消；条件树保留输入/滚动，取消嵌套 Navi 不提交父层；集合值表达式组合。 |
| tests/engineering-modularization/neo-story-pending-input.test.ts；tests/ui/workspace/neo-world-host.test.ts | Story 非法输入随实例保持、不进入声明，明确放弃后才清除；历史 IAS 修改不会进入工作修订。 |
| tests/ui/interaction/overlay-scrollbar.test.ts | 保留 native scroll 与 thumb identity、patch 中释放、modal 滑条、横向条和 Ribbon/实例条实际绑定。 |
| tests/ui/workspace/author-file-version-selection.test.ts；tests/engineering-modularization/author-story-effective-relations.test.ts | 历史 semantic reference 的精确版本限制与 Story 历史本篇引用。不是普通实体 Navi 历史回归。 |
| tests/engineering-modularization/working-picture.test.ts；tests/ui/workspace/neo-map-node-edit.test.ts | 作者图文件读取与地图编辑等领域边界，不直接等于对 Gallery 旧请求缓存 A→B→A 的验证。 |

结论：现有公共控件并非纯视觉拼凑；最值得优先的是历史 provider 的读导航证据，再验证缩略图缓存状态是否真实失效。其他问题集中在输入交互与模块归属清晰度，应局部整理，不建议重新编写公共 UI 框架。未运行测试、未做浏览器冷开/视觉截图/重复挂载压力验证，未修改产品或已有测试。
