# 1372–1374｜NEO 生产组件与专业工具组合审查

**结论：已有一套可以直接组合的 NEO 控件，不要再造第二套。** 最大缺口不是按钮样式，而是缺少能在一个页面中找到真实控件、事件和状态的目录；少数现行重复工具和输入反馈确实值得收束。建议先做小型真实样册，再以实际消费者验证复用。StoryEntry 是视觉与交互参考，不是所有文档的业务基础类。

审查基线 `17764f33`，即 1361 交付。本轮只读当前 `src/`、原型、已有测试和 1337/1338 审查证据，未运行浏览器、未修改产品或测试。1361 的真实 Edge 26 项是已保存的前序证据，不是本次重新执行。以下“存在/调用”指源码事实，“建议/风险”不宣称实际产品故障。

## 1. 现行边界：复用控件不等于统一命令

```mermaid
flowchart TD
  A["文档 Provider：StoryEntry / Entity / IAS / Map / Pic / Markdown"]
  B["公共 UI：neo-controls / Navi / Collection / Tabs / Modal / Scroll"]
  C["编辑管理：EditorApplication / Workbench / 文档身份 / 关闭事务"]
  D["作者读模型：正式 adopted source / 精确修订 / AuthorFileView"]
  E["领域动作：字段 / 集合 / 专业工具"]
  F["作者文件：WorkingMembers / WorkingDefinitions / PackWorkingCopies"]
  G["原字节、不可变工作稿、回执、saved head、历史"]
  H["游戏 Runtime / 正式 Adopt / Registry"]
  A --> B
  A --> E
  C --> A
  C --> D
  D --> A
  B -->|"值或选择确认；不直接写全局"| E
  E --> F
  F --> G
  G -->|"原票据观察与刷新"| C
  G -->|"显式采用的固定向量"| H
  H -->|"实际采用范围"| D
```

控件有三类契约：① render 纯 HTML，调用者提供已转义值/稳定 key/readonly；② mount/bind 消费狭窄 provider 或回调，返回 dispose（或接受 AbortSignal）；③ 复杂文档投影由真实 owner 提供源、版本以及提交能力。组件不应自己猜历史数据、切换正式来源或决定是否接受作者修改。1357 已明确文件事实、工作副本、已受理票据和保存 head 属不同生命周期，不能借本次样式收束建立新事务。

分类用 **R**=实际调用同一生产导出／绑定器，**S**=共同样式或设计语言但局部行为，**D**=两个现行实现承担相近交互，**T**=必须保留领域特化，**H**=历史分支（只能在真实生产入口确证无消费者后退役）。同一组件有时同时是 R（渲染）和 S（写入与反馈），不是非黑即白。

## 2. 1372：实际控件目录（不能只靠类名判复用）

| 控件与真实导出（src/ui/） | 实际消费者与类型 | 输入、绑定、释放和验证边界 |
|---|---|---|
| `components/shared/neo-controls.ts` 的 neoLine、neoValue、neoTextControl、neoSelectControl、neoAction | R：Story `neo-fields` / Entry `working-entry-fields`，IAS `neo-world-pages`，NPC `neo-entity-pages`，Enhancement `neo-enhancement-page`，Settings、Pic、Theme、Condition 等 | Pick<UIContext,'escapeHtml'>；label/group、edit/locked/fixed/reference；未知选择保留真实值，不默选候选，理由用 data-neo-hint/aria-description；普通 line 有 role=alert，group=true 没有；readonly/disabled 需调用者显式落实。HTML 无监听，不负责提交。主要样式 editor-shared.css 的 .neo-fields/data-neo-mode 及 modal.css。 |
| `components/shared/switch-tabs.ts` switchTabs/renderTabs/bindSwitchTabs | R：NEO 文档中心栏、多工具及设置切换；所选页由宿主持有 | 组 identity 和 ids，click 同组、未禁用、状态变化才 select；setActive 原节点更新 aria-selected/pressed 和主题态；bind 返回清理。生产代码不提供默认箭头导航，不把 tab 点击当作者数据变更。CSS workspace-controls.css、overlay-scrollbar.css。 |
| `workspace/neo-document-columns.ts` | R：IAS、Enhancement、generic Entity、EntitySettings，以及部分专业页；Story 的列和 Story 流单独投影（T） | 传入 center/right WorkspaceColumnSpec、body、bind、可选 tabs。真实 bind 两个独立浮动滑条与 tabs；未确认候选/组字阻止页切；afterContentUpdate 转发；释放 domain→tabs→scrollbar（finally 保证）。异常清理。没有 save/index/业务表单。 |
| `components/shared/neo-document-identity.ts` neoIdentityOverview/neoDocumentSource | R：Story target-view；World pages；Enhancement document；S：普通实体和专业实体右栏手拼 source/path 行 | 纯投影 title/id/art/class 和 optional button/attrs。source 超64字符压缩、可展开全值和文件，version 由 caller 提供。可编辑 ID 的语义不是卡本身能力。Story 彩色艺术及修改 ID 不自动成为 NPC 能力。 |
| `components/shared/neo-relation-card.ts` / reference-preview | R：Story `neo-reference/neo-relations`，`neo-author-relations`，World 默认区域/设施、Map inspector | 返回 card/row HTML，ready/missing、内容和地址按钮输入；实际地址解析、跳转、改名保护属业务 adapter；renderReferenceLabel 只输出 ID/label。历史无精确同版证据不允许从当前索引补名/跳转（1348，不能因样册展示通用卡而改变）。 |
| `components/shared/navi.ts` renderNavi/bindNavi、render/bindNaviChooser + navi-directory.ts | R：Story `neo-navi`、IAS `neo-world-document`、NPC `neo-entity-pages`、Enhancement 选择器/IAS default child/Map condition chooser | NaviField owner/scope/key/values/readOnly/required/multiple；NaviProvider rows/save/card/browse/filters/canBrowse。Quick Enter 仅唯一完整名称/ID，Escape 恢复原输入；modal 选择与预览分开，confirm 重取 catalog 比 witness（source/occurrence/value/path/revision），拒重复、必填、disabled；provider.save 才接受。token+root connected+abort 避免迟到应用；关闭释放快捷浮层、滚动/resize/blur/MO，modal 还负责 returnFocus。高级查阅只读无 apply，正式依赖可查阅，历史缺同版证据禁止跳转。CSS navi.css、editor-directory.css、modal.css。 |
| Tree：`workspace/editor-directory.ts` 与 `components/shared/navi-directory.ts` | R：生产目录、Navi 真实树 mount；Navi 仅筛选/查阅，去掉作者目录写命令 | 由 placementKey/path identity、parent/child、deferred mount、选择回调描述；展开不重建已挂载同行；查阅投影不能附带删除/创建。已有 neo-navi.test 证明目录顺序与展开真实绑定。 |
| `interaction/modal.ts` ModalManager、`story-editor/editor-dialog.ts` openStoryEditorDialog | R：Navi、条件/效果、作者关闭计划等；dialog 不访问 Story 状态而名字仍专属 Story（归属问题） | body/footer/onAction、dismissable、authorInput pending、returnFocus；真实 body 级 mount，Esc 和替换/关闭/dispose 区分；overlayScrollbar 有真实清理。不能用复制 dialog HTML 来证明焦点/关闭。 |
| `story-editor/neo-collection.ts` neoInsertionPoint/neoRowActions/bindNeoCollection | R：Story 节点集合、Map functionality、Affector、`working-list-controls` 明确 neo:true 的集合；T：具体行域规则和地图坐标拖动 | 行 key/collection/before 与 on add/delete/move；指针捕获、拖动阈值、同集合合法位置，keyboard Escape 取消拖拽，RAF/abort cleanup；回调由 owner 验证。当前归在 Story 目录而不读业务状态，是可直接展示的真共享。 |
| `workspace/working-list-controls.ts` 效果/资源列表，`unified-affector-editor.ts` | R：Enhancement resource-amount 价格，StoryEntry 奖励 effects，Map/World rules、成长、Shop 等。同源列表但 neo=false 旧行/上下按钮实现仍保留（D/H 待核） | WorkingListOptions 含 kind/path/original/scope/currentIndex/commit；commit 判领域是否合法、是否允许未完成，Affector fingerprint+current/writable 校验与 signal；真实使用 neo:true 的 Entry/Enhancement/rules/成长无需第二个列表。未完全追清所有 neo=false 可达传参；不能据分支名直接删。 |
| 条件、触发器、表达式（`components/shared/conditions/*`、`story-editor/entry-actions.ts`、World rules） | R + T：Story/IAS/Map 等使用共同控件，输入候选由各域选择，语义枚举/奖励条件不同 | openConditionDialog 接受目的、currentContext、scope、flags、availableInits、directory、onClose、commit/commitIncomplete；历史只读另入口；多选弹窗只是候选，不接受未验证作用域。不要把条件、Affector、价格、Story 触发当无类型的任意 JSON 编辑器。 |
| `components/shared/editor-picture-thumbnail.ts`、`workspace/pic-preview.ts` | R：Navi preview/实体选择等小图；T：Pic 专业源文件、字节、裁切/检查 | thumbnail 只接投影 preview；Pic preview 真正读取绑定的作者源/修订、decode 后校验 signal/connected/版本；lastRunnable 缺原件不回退当前图，历史用途不猜。异步撤出/对象 URL 与监听释放不能以 CSS 仿制替代。 |
| `workspace/author-local-input.ts` / `author-view-save.ts` | R：Entity、Specialized、World、Settings，Story 有其 held field 及 flushAuthorEdit/文档保存 session（部分共用） | 真实 group/key/witness、composition/pending/accept/discard，bind 捕获事件、abort；AuthorViewSave 精确 copy/ticket/current，watchPending/retry/invalidate/dispose、authorViewSaveLabel。页面拥有错误状态/焦点、决定何时受理，不通过模板直接持久化。 |
| `workspace/author-navi.ts` openAuthorNavi | D：独立 chooser，实际 `author-diagnostic-review.ts:334` 选 story，`author-organization-controls.ts:252` 选 group；非死代码 | 自己的筛选和键盘焦点/原生 dialog；生产 Navi 已提供高级 chooser+目录+witness。group/diagnostic 的领域命令仍由 caller 持有；迁移必须先证明可替代旧功能/键盘，而不是恢复废弃 Story picker 或直接删旧实现。 |

样式实际加载顺序：`src/ui/css/game.css` 常驻 variables/layout/overlay-scrollbar/story-nav/modal/workspace-controls/editor-shared 等；`utilities/surface-styles.ts` 静态导入 editor-workspace/editor-directory/navi/neo-conditions/neo-document-shared，Story `story-editor.css` 是懒加载的专业 surface；`runtime-editor/neo-world-document.ts` 自己加载 neo-world.css。它们共享编辑器颜色与通用 wrapper，不等于共享业务。sample 必须用 .neo-controls/.neo-fields 、真实 modal/editor host 结构，不能在裸 div 改 CSS 模仿。

已有测试证据位置（本次未运行）：`tests/ui/workspace/neo-controls.test.ts` 未知选项、原值、只读理由、危险动作和 SwitchTabs 节点 identity；neo-navi.test.ts 的 stale、只读、确认一次、真实目录；neo-story-collection.test.ts 集合拖拽；neo-story-relations.test.ts、`tests/engineering-modularization/neo-navi-witness.test.ts`、neo-document-columns-lifetime.test.ts、neo-enhancement-host.test.ts、neo-entity-member-page.test.ts、author-view-save.test.ts、neo-management-boundaries.test.ts、neo-specialized-entity-pages.test.ts。不能据它们断言全部控件所有页面均有同等行为测试。

## 3. 1373：同一用户意图在四种实际文档

| 页面 | 实际投影与管理调用链 | 领域差异（保留） |
|---|---|---|
| StoryEntry | `story-editor/document-projection.ts:308` → view.ts:createNeoEntryColumns → authoring-view.ts:renderStoryEntryFields；中心 bindNavi + guarded actions.bindDocument/bindCurrent，右列 bindNeoFields；document-session / working-document-save-session，workingSaveRecovery | basic/rewards/gates/organize，Entry 所属、触发方式、Flag、关联 Story、条件、奖励。域语义与演出索引不应扩散。其 .neo-entry-* 专业 CSS 可以保留。 |
| Init | `runtime-editor/neo-world-document.ts:createNeoWorldDocument` → neo-world-pages.ts；公共 neoDocumentColumns/Identity/Source、neo-controls/Navi；naviProvider 持精确 record/id/generation，bindWorldEditor/world-browser-bindings 对接 AuthorViewSave/AuthorLocalInput | 初始地点、默认区域/设施、触发、主题与表现；场景选择只准正式来源，确认与即时移除有不同业务时机。 |
| Enhancement | `workspace/entity-workbench.ts` 的 Enhancement 分派 → neo-enhancement-document.ts → neo-enhancement-page.ts；公共 identity/columns/fields、实际与 IAS 同用 neoThemeFields/neoEntityPresentation；EntityWorkbench WeakMap<draft, AuthorViewSave> | 依附关系、价格、资源、购买限制/affector；附着方式变更需确认重查旧来源/候选；不能硬转成 Story Entry 表单。 |
| NPC | `workspace/entity-workbench.ts` 分派 → neo-entity-pages.ts:render/bind；公共控件/Navi，EntityWorkbench 同一 owner/save session；普通字段范围明确，name 与可选 avatar 的展示/ID | 只需最低限度字段；固定 ID 不意味着能够自动变更 identity 文件与引用；复杂专用页不应套万能表单。 |

交互共同点：选中的未提交值、当前活动视图、被接受的工作修订、实际保存失败 / retry 必须区分；普通选项的空值、false、0 不能由控件擅自替换；历史不靠 disabled 一项保证权限。切实例期间原 ticket 依法收尾，尚未接受候选要失效。具体页面写操作仍使用各自 command 与成员定位，1357 的资源成员保护已完成，无需再统一持久化。

**现成组合：** Enhancement 与 IAS 的 Theme/EntityPresentation 真的共用投影，不必复制；普通 NPC 与 Enhancement 共用实体管理，只是页面构成不同；所有四页都消费基础控件，不共享整个 Story DOM。**视觉差异：** Story Entry 的彩色身份、专业编排和 flow；普通/专用 Entity 右栏使用 neoValue(source/path) 而 IAS/Enhancement 使用 neoDocumentSource（来源长值与版本、路径展开可收束）。模板差异≠用户行为错误。

### 四页相同意图的具体操作对照

| 用户意图 | StoryEntry | Init | Enhancement | NPC（普通实体） |
|---|---|---|---|---|
| 选择/清除引用 | authoring-view.ts:181–211、224–308：关联 Story、适用 Init 多选与可选清除；working-entry-fields.ts:16/28 使用 neoSelect/neoText，data-working-entry-field 由 Story 实际绑定 | neo-world-defaults.ts:44–60/87–97：Navi 确认时重校地址/版本；已列默认区域的移出、移位核对 index+ID | neo-enhancement-page.ts:109+：attachment 类型先选目标或确认全局；候选范围/当前记录再核，不直接改掉原绑定 | neo-entity-pages.ts:47、193–198：optional avatar，Navi 字符串/ID/清除，历史缺证据不挂当前 lookup；不能将空字符串全局解释为删除 |
| 集合增删 / 排序 | 奖励、gate、pool 是不同语义；上下移、增删、首次/重复奖励仍走专用事务 | 子声明的实际归属与默认区域列表不同，不能套 Entry 整个引用集合提交 | 价格资源列表与 Affector/Function 使用共同控件，但购买条件/支付/依附业务不属于公共 row | NPC 无此类集合需求，不人为为其添加 CRUD |
| 非法/待处理输入与失败 | bindNeoFields 的 held accepted 与行级 feedback；Story Entry 真正保存由 document-session 及 working-document-save-session | world-browser-bindings 的 composingDirect/local begin/end；规则/默认地址独立校验；历史不回退当前数据 | 共用 EntityWorkbench 保存 owner；专业字段通过 afterContentUpdate 对齐本地 select，maxStacks 非法值与 optional boolean/clear 的领域校验保留 | neo-entity-pages.ts:170–175 字段 witness 与 pending fence 拒同字段变化或另一待处理者；EntityWorkbench 负责保存状态 |
| 切页/焦点/释放 | document-session.ts:594–613、controller.ts:395–404：四个页面自己的语义和 scroll；中心/右绑定分别释放；迟到回执归原文档 | neoDocumentColumns 两列独立；主题/表现的视觉绑定在 refresh 时 abort/rebind；只读版不借当前 owner | afterContentUpdate 刷新专用控制；当前页绑定才挂载 | 同一普通页模板，draft.inputs 与 AuthorLocalInput 保证合并/重挂的原值 |

引用候选适配的重复值得在样册实测中额外记录：IAS neo-world-document naviProvider、Enhancement openTarget、NPC neoEntityColumns 的 provider 都要检查来源 owner/path/occurrence/revision，重查候选、切换后拒绝和释放。并非三套候选渲染器，也不能据此断定三套权限系统；1357/1348 已保护文件接受与来源，后续只在真实重复差异出现时考虑薄的 identity/witness/modal 适配，不创建统一万能 Context 或把业务 filter/confirm/commit 交给共享层。

相邻现有测试：neo-management-boundaries.test.ts:57–78 Entry↔Init 失败切换保留/history readonly；neo-enhancement-host.test.ts:63–90/143–148/262–278 invalid maxStacks 历史与重开、仅挂载选中页、成员保存；neo-world-host.test.ts:71+ 实际默认区添加；author-story-view-save.test.ts:18/219 同回执及迟到错误；entity-document-views.test.ts:9 / entity-document-close.test.ts:18 两实例输入与关闭；1357 交付的实际 NPC 新字段验证。以上均为既存证据引用，本专题未跑。

### 旧 Story 资料关联

源码双重核实：document-projection.ts:308 真 NEO Story/Entry 分支先 return；历史 projectedColumns 后才在 :345 为有工作稿的 Story 添加 `data-editor-action="open-story-materials"`，controller.ts:2222 仍处理并调用 openPackWorkingFile。**当前正式 NEO Story 入口下不能出现这个旧 footer**，不是仅 grep 到 handler 就认为仍有效。全局 DEV/其他只读回退未完整证伪，因此暂列 H 候选而非直接删除。

现行产品文档 `docs/docs-830/07-tooling/runtime-editor-and-project-checks.md:27` 明确：已采用包的工作文件 → Story → 已关联 Markdown，Markdown 可关联保存的 Story、发行标注或移动；地址相对包根，跨关联移动为一笔事务。1361 的实际原生 organization 场景在该正式入口已验证关联、导航/返回、跨包书签、损坏引用、ZIP 往返与字节保存。不存在需恢复旧 UI 的证据；若期望 Story 主页面快捷按钮，由 Planner 裁定新的入口需求，复用现有工具。

## 4. 1374：生产组件样册（方案，不施工）

### 4.1 现状与不能沿用的部分

`prototypes/gallery/index.html` 是历史设计原型，经典 defer script；自身 shared.css/entry.css/catalog.css；只链接真实 story-nav/editor-directory/overlay-scrollbar CSS 和资产。entry-navi.js 自己生成 result、quick、focusout/revert；catalog.js/workspace-view.js 直接拼内容与 tabs；catalog-preview.js 自己维护演出、历史及 eligible 状态；不调用生产 renderNavi/bindNavi、实际 AuthorViewSave 或正式采用。vite.config.ts 的 galleryScripts 构建插件专门将这些旧 JS 串入页面以支持 file://。可保留作设计历史，但它不是当前生产组件证据。新样册不要从这个 HTML/CSS/JS 再复刻一轮，也不修改旧原型、Afterclass 或现行生产路由。

### 4.2 推荐：两级真实入口，同一视觉、无共用用户资料

先建独立开发入口（后续授权时可命名 prototypes/neo-production-gallery/index.html + ES module TS；非本次文件），通过 Vite 独立本地端口（127.0.0.1、strictPort、不同于正式 /game origin）打开。生产游戏 HTML 不加入入口，不调用 `src/ui/main.ts`（会启动真实产品数据库）。不要求引入 Storybook/React/新的 UI 框架；不使用新版 CSS 文案补丁以使样册好看。

- **控件级样本：** 真实生产导出直接 mount。只需格式化的 neoLine/Identity/Relation 等使用 `presentation/view-format.escapeHtml`；带交互的真实 NaviProvider、CollectionActions、SwitchTabs、ModalManager，内存合成选项和 callback（可显示最后接受/拒绝原因），用真实 bind/unbind 与重复 mount。不能只展示 screenshot/复制字符串/样册自己的提交按钮。对要求 UIContext 或完整主题/列的部分使用产品 `createUIContext(createRuntimeUiReadModel(fixtureGame))`，不是 as unknown as UIContext 填万能假对象。生产的主题和样式：用同一 editor tokens（EditorWorkspaceTheme 默认 palette），导入实际 game.css（初期可整份真实基础层以避免误漏，但不把它称作独立控件最小 CSS）；静态 surface-styles 与需要的布局 wrapper；业务页再按自己的 surface lazy load。未来小范围样册可从实际 cascade 验证后减 import，但禁止通过 Story CSS 为所有公用控件兜底或重新配主题。
- **文档级样本：** 真实 UIController、EditorApplication、Workbench Provider 和 `createAppRuntimeWithLibrary` 组成最小作者宿主。用独立合成素材/包/记录，参考 1361 原生 organization/markdown 的 `IndexedDbPackSnapshotStore.openGameLibrary(唯一测试名)`、attachAdoptionStorage、restorePackManager、正式 applyWorkspaceConfiguration；冷读使用 bootAdoptedSession。只开放合法 adopted source，不读取真实本地作者盘/浏览器原库/真实存档。不假造历史版本、回执或权限；历史由真实合成两次保存/固定版产生，故障由合成 store 的失败注入（实际事务 abort）产生。Navi chooser 仅接受合成目录。没有真实可复用的专业 ViewPort 时先用完整真实页面，不堆假 service 或截取私有 DOM。Map 画布、Pic 字节/对象 URL、Story 演出、Markdown、包采用可晚一些作为专业样本；不要第一阶段以“样册完整”重新实现它们。
- **隔离与重置：** Navi 有直接 localStorage 最近项、EditorWorkspaceTheme 与 layout 有浏览器偏好、Workbench 有持久实例；只设置 recent:false 不能证明整个运行隔离。必须使用与正式游戏不同 origin 的专用端口/独立浏览器测试 profile；仅以样册命名空间持久化合成库；将访问正式 origin/个人资料设为验收失败。重置先释放 runtime/controller、modal、订阅、scrollbar、AbortSignal、对象 URL，关闭样本数据库，只重建样册自有测试库/内存模型，不清除用户其他存储。无需保留跨用户共享的 fixture 库。modal body 级挂载，页面目录切换时按其真实 dispose，不让旧焦点/异步/全局事件留着。
- **导航：** 左侧分类（基础字段与动作、选择与导航、集合/关联、列/Tab/滚动、资源与专业工具、文档生命周期），用稳定 sampleId；中部示例同组件的不同状态/长文本；右侧只放实际 export、真实生产消费者、输入输出契约、运行期状态/最后 callback、需要的 CSS/宿主。不是新的通用字段配置编辑器；不允许样册“代码示例”复制生产模板当第二实现。

备选 A：沿旧 prototypes/gallery 改造成 TS 生产目录，也能共享入口及原视觉，但旧 file:// 方案、共享全局 classic scripts 和假数据/选择器的改造会扩大范围，且易把旧视觉误作生产；不推荐首期。备选 B：直接在真实 /game 中开 DEV gallery，复用完整宿主，看似少代码，却会与真实 IDB、localStorage、当前采用范围及浏览实例竞争；除非能证实隔离且单独授权，禁止。备选 C：仅提供测试/静态文档目录，成本最小，但无法实际点击验证 mount/release 与焦点，对后续页面组装帮助有限；若 Planner 暂不希望做运行页，先用本报告和已有 tests。

### 4.3 第一个可验收样例：真实 Navi 单选/多选与来源失效

同一生产 renderNavi+bindNavi 与 renderNaviChooser/bindNaviChooser，固定三到六条带 source/path/occurrence/revision 的合成数据，最小 provider，真实 ModalManager + 目录 mount。页面状态不要为不同样例造不同模板。

| 状态 | 样例动作及验证 |
|---|---|
| 默认单选 / 空态 | 当前 ID 可见，唯一选项检索成功，选择只触发一次 save；无值显示 placeholder，空结果可关闭并恢复原焦点。 |
| 多选 / 必填 / 禁用 | chips 与高级候选预览，重复及必填校验、disabled 不可选；取消不写，确认只提交一次；失败视图不能把空选项伪为默认值。 |
| 只读与历史 | 只读正式依赖能查阅不保存；无同版历史证明的 raw ID 不解析当前源/不跳转；fixture provider 明确区分。 |
| 缺失/重复/错误 | 同 ID 多候选显示不可解析，保持原值；provider 拒绝并显示真实控件反馈；不写储存。长名称/ID/路径正常折行及完整提示。 |
| 键盘和重挂 | Enter 唯一完整匹配才接受，Esc 恢复原输入/焦点，modal close 返回触发器；保留 focus 效果、测试 IME/未确认候选。连续卸载挂载 10 次，每次一次回调、无残留 overlay。 |
| 异步过期 | 延迟 filters 后切 owner 或 revision，旧候选/预览拒应用；保存失败不等于源失效；文档级另用真实 AuthorViewSave 和来源围栏做失败/重试。 |

其他基础组件只列适用状态：neoLine 普通/只读/固定/参考/非法/长值、select 未知值/空/disabled、SwitchTabs disabled/wrap/scroll/保留 DOM identity、Collection 空 insertion/选中/delete确认/拖动取消/同集合移动；不要求每个纯 renderer 具有人工“加载失败”状态。

## 5. 后续最多三个优先复用候选（非施工授权）

| 级别与候选 | 真实至少两处消费者 / 证据 | 收益、最小改动与停止线 |
|---|---|---|
| 1 · 统一同类字段 pending / error 呈现，先证实差异 | Story neo-fields.ts bindNeoFields（held accepted、aria-invalid、行 alert/Esc）；普通 NPC/Entity neo-entity-pages.ts 的 draft inputs / AuthorLocalInput；IAS world-browser-bindings、Enhancement professional binding。neoLine group=true 无 alert，不能直接套 Story handler。 | 调查同一字段非法值、输入法、取消/失焦、旧 accepted 文案和错误位置；只做可共享的小型呈现/清理契约，接受规则和数据 owner 不动。以 NPC+Init → Enhancement/Entry 两真实消费者证明修复后相同意图与真实错误反馈，原始输入/文件/焦点不被覆盖；若差异是专业语义，保留。不得新建保存队列。 |
| 2 · 迁移实际旧 author-navi chooser | author-organization-controls.ts:252 选 group；author-diagnostic-review.ts:334 选 story；两者实际 owner 保留，生产 Navi 已有 chooser/directory+exact witness | 真重复交互而非 CSS 名不同。先比较筛选/单选/键盘、modal/焦点、group address 和候选过滤、迟到请求。只在公共 chooser 能体现原语义时替换两个 caller，保留业务命令；并借真实 scoped adapter 对照辨别三页重复的 identity/witness helper 是否真能共享，不先改现有生产写入口；若缺必要键盘或 scope 能力，先增窄能力并由两消费者证实。没有有效替代前不得删除旧工具。 |
| 3 · 共用文档右侧来源投影 | 普通 NPC/Entity neo-entity-pages.ts:291，Gacha/GameplayB neo-specialized-entity-pages.ts:99 手拼 source/path；IAS neo-world-pages.ts:91 和 Enhancement neo-enhancement-document.ts:27 已共用 neoDocumentSource | 归一长来源、文件诊断、实际版本文字及展开规则，少建一个新组件；NPC+一个专用页验证 current/历史/unknown/source path 不串。只用真实 AuthorFileView 提供的版本/原值；缺同版元数据不造。已固定 ID、Story 彩色身份、Pic 大图和视觉构图保留。若 Planner 认为可读性差异影响不大，可晚于候选 1/2。 |

暂不建议：只为命名把 neo-collection、openStoryEditorDialog 挪文件；统一所有 select 为 Navi（固定枚举/局部列表无需检索）；重写 Map、Pic、Markdown；统一所有专业表单；按 LOC 拆 Controller；过度抽象共用 theme/service。真正产品消费者 neo=false 未完整追清，先做 case evidence，再决定删除旧列表。保存和来源治理已在 1348/1357 完成，复用这些接口，避免重复重构。

### 5.1 Planner 待裁定

1. 推荐先批准 N02 仅实现少量真实叶组件与一个实体宿主样例（Navi + 基础字段 + Tabs/Collection）；是否同意独立 Vite origin、保留旧 gallery 为历史、不加正式游戏入口？
2. N03 的三项优先候选是否取 1→2→3，还是先只做 N02 再按实测决定？候选 1 若没有实际同意图差异即停止，不为“统一”强改。是否需要保留旧 author-navi 的特定键盘语义（新公共 chooser 尚需实测）？
3. Story 关联资料的现行工作文件入口已可用；是否希望主 Story 再增加快捷入口？若否，后续单独调查旧 footer/handler 实际消费者再退出，不在本轮删除。
4. N04 页面试点目标推荐「新增同类字段只动定义与实际页面描述，不动 Controller/公共保存队列；共享状态在真实消费者中一致」；不要求四页变成视觉一模一样。是否认可这一停止线？

**交付边界：** 本轮 1372–1374 仅调查和方案，停止于 1374。没有制作样册、修改生产/测试、创建后续 Task 或启动 N02/N03/N04；未做完整浏览器验证。下一阶段需负责人独立授权。
