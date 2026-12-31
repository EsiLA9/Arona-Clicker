# 1336 · 编辑命令、文档身份、导航及输入生命周期

调查基线：main 86c97e74（1330–1332 已提交；同期 Afterclass 变更不纳入调查）。本附表以实际源码与已有测试断言为证据；没有运行游戏、真实浏览器、测试或修改产品。下文“已有测试”只说明覆盖设计，不代表本轮通过。

## 1. 职责和命令流

```text
输入控件/候选 Modal
  ├─ 仍在输入：Provider 的实例状态（另有工作副本中的 fieldInputs）
  └─ 确认候选或合法字段、领域操作
      → Provider/字段服务：地址、修订及领域验证
      → changeWorkingDefinitions / changeWorkingMember / writeFrom
      → PackWorkingCopies：接受此次文件动作，产生新 revision + 保存票
          ├─ 当前编辑投影、索引订阅、局部 UI 刷新
          └─ 每包统一 AuthorSaveQueue → 持久化结果
                 → AuthorViewSave：只向仍拥有该次输入、地址和修订的观察者发表
```

不是所有动作都先经过 Workbench 的 dispatchCommand。该入口（src/ui/workspace/editor-workbench.ts 的 activeCommand、dispatchCommand）管理注册命令及版本 Ribbon；Story、IAS、实体等页面的字段绑定经自己的 Provider 调用正式文件服务。对领域操作，这是合理的扁平调用，不是另起一套文件写入或玩家运行时。真正需要集中的是文档身份、待输入、来源/挂载失效和保存回执原则，而非建设万能 CRUD。

| 责任 | 实际所有者（路径均相对 src/） | 边界 |
| --- | --- | --- |
| 标签与打开身份 | ui/workspace/editor-workbench.ts registerDocument、openContentTarget、canRebindSource、activateContent；ui/editor-application/documents.ts registerDocument | 已打开干净的同逻辑身份允许重新解析当前正式来源；尚有输入或未结清 closePlan 则建立新实例，不把旧输入偷偷移植。Story 描述含来源、kind/id、Entry table 与 packHint；World 含 packRecordId、kind/id、版本提示；一般实体的 EntityDraft.identity 含 record/table/key。 |
| 切换/离开 | ui/editor-application/navigation.ts transitionWorkbench、closeWorkbenchInstance；editor-workbench.ts switchView、transition、prepareActiveLeave、stageNavigationLeave/commitNavigationLeave | 开始前检查全局作者候选、当前输入法、Provider beforeLeave；capture 原实例/Explorer/版本/滚动焦点，准备目标、核实 running revision、挂载确认后才 didLeave/didActivate、saveDescriptions；失败 rollback，不应把离开动作和保存数据假作已完成。 |
| 组合输入（IME）及未经接受的字段 | 各 Provider 的输入拥有者；ui/interaction/modal.ts hasUnconfirmedAuthorInput；ui/workspace/author-local-input.ts AuthorLocalInput、bindAuthorLocalInput；EditorApplication.packHasLocalInput 汇总 | Modal 有未确认候选时阻止切换及关闭；当前 IME 同样阻止离开。已完成但仍无效/待提交的字段可跟随原标签保留，不等同于未持久化的新文件。 |
| 版本语义 | ui/workspace/editor-workbench.ts changeActiveFileVersion、AuthorFileView；各 Provider 的 fileVersions 供精确地址和 replacementBlocked；ui/workspace/author-semantic-reference.ts | 试读/基线是独立选择，不是把历史写进当前。版本替换须拒绝待输入、过期目标；历史无同版引用索引不允许隐式跳到当前引用。下节发现部分 Navi 未遵守最后一点。 |
| 保存与关闭 | ui/workspace/author-workbench-close.ts confirmAuthorWorkbenchClose；ui/workspace/author-view-save.ts AuthorViewSave；ui/workspace/editor-workbench.ts closePlan/hasPendingInput | Provider 生成关闭计划。保存并关闭需精确 saved 回执；失败、冲突或失效不关闭。取消只是停止本次等待，保留标签/工作稿；放弃仅丢此标签尚未接受的输入，不删除其他标签已接受的文件。 |
| 文件事务/撤销 | data-services/datapack/working-copy.ts PackWorkingCopies；author-save-queue.ts AuthorSaveQueue；ui/workspace/author-editor-history.ts createAuthorEditorHistory | 每个包工作副本持有保存队列、修订、历史及保存票；撤销/重做也是新文件动作，不是运行时倒带。后者已被 Markdown、原始文件、定义文件工具共同使用；未查到所有 NEO 专用页面都提供独立撤销按钮，不将工作副本能力等同于每页入口已接通。 |

### 保存的两个阶段不能混为一谈

- AuthorViewSave.request（author-view-save.ts:124）优先取得 copies.actionTicket(copy)，对失败票调用 retryAction，对未确认票等待原票；result 逐一核验 actionId、sessionId、attempt、recordId、recordEpoch、revision。无正式票的兼容内存工作副本才走 flush。
- PackWorkingCopies.saveAction、retryAction、actionTicket 向数据层唯一 AuthorSaveQueue 转发，队列验证票归属（working-copy.ts:298–310），接受 copy 在 :863 的 queue.accept。多次 new AuthorViewSave 是观察者/尝试会话，不是多套物理写入队列。
- 文件改变与 UI 是否仍可发表回执是两个判断。挂载已切换不能取消已经接受的文件动作；也不能让早期 saved 回执覆盖后来输入或错误提示。已有 author-view-save.test.ts 覆盖失败重试不重做业务动作、未知响应核实原票、关闭观察者后重开独立等待；author-action-receipt.test.ts 覆盖不同动作合并回执但不把后来输入当已保存。

## 2. 代表操作的端到端成功/拒绝

### A. Story 节点增删 VS Map 节点增删：共同文件事务，领域规则不同

| | Story 节点 | Map 节点 |
| --- | --- | --- |
| 发起 | ui/story-editor/controller.ts editWorkingNodeOrder、commitWorkingNodeInsertion，neoMoveNode等实际控制器端调用 | ui/workspace/neo-area-map-inspector.ts 挂载节点控制与事件；entity-workbench.ts:335–349 建立 createNeoMapNodeEditor；neo-map-node-edit.ts create/copy/remove/rename/editNodes |
| 身份校验 | documentSession.workingTargetSource/readWorkingTarget 限定 Story、正式采用包、文件声明和工作修订；storageBlocked 或 nodes 有未完成输入时停止 | guard/writable 校验挂载、正式来源 running revision、copy 身份及输入原基准；uniqueNode/assertNewId 防止空/重复局部身份 |
| 领域验证 | planWorkingNodeOrder/planWorkingNodeInsert 生成 nodes 的合法修改计划；删除后才变更局部 selectedNodeId、insertionBeforeNodeId、inspectorView | stage 调用 validateAreaMapShapes，核对资源、目标地图、全局强化等；remove/rename 通过 externalReferences 反查当前正式采用项目，索引不完整/歧义/旧修订拒绝；删除清理相连边及本图 discovery 引用，跨图引用须先处理 |
| 接受 | StoryDocumentSession.changeWorkingDefinitions（document-session.ts:190）拒绝历史/不再采用；接收新 copy 后 workingSaveSession.recordAction 记到原实例 | stage 对 map 字段作差异，setEntityInput；同步触发上层保存提交，由 entity-workbench.submit 接受差异并记录 copy，更新 mounted editor 的 row/copy 只限该处实际产生的新 revision。 |
| 保存与刷新 | void copies.flush(next)，异常 Toast；实例保存会话负责精确回执与关闭判断；操作成功后更新选中节点/滚动 | save() 接入同一 Entity 保存观察者，working-copy 持有 undo/redo；stage 触发 changed()，画布/检查器只刷新当前 owner，保存失败由上层状态反馈。 |
| 拒绝时序 | 当前有 nodes 未确认值，或 copy/声明/历史失效：不进入 changeWorkingDefinitions；保留原 nodes、选中项与标签。不满足修改计划时直接终止，不伪写。 | 有不可安全更改的外部引用、地图已切来源、坐标/形状无效：guard/stage 抛错发生在接受前，原工作副本无此删除；仍有合法修正机会。若之后存储失败，接受的工作稿仍保留，由精确失败票重试。 |

已有测试：tests/ui/workspace/neo-area-map.test.ts 的历史迟到、镜头、跨图/拖拽取消；tests/engineering-modularization/author-editor-history.test.ts 的历史替换/冲突；tests/engineering-modularization/author-story-view-save.test.ts 的实际 Story/Entry 写入、接收失败重试；不据这些断言宣称每种地图删除/拖动失败均已有端到端复验。

### B. Entry/IAS/普通实体：都是文件写入，却存在不同的输入接受时点

| 页面 | 生效时机和链路 | 失败、切换和重开 |
| --- | --- | --- |
| Entry（Story Provider） | ui/story-editor/binding-document.ts 绑定 Entry 字段，entry-actions.ts 处理关联、奖励、触发条件；documentSession.changeWorkingDefinitions 验证历史/正式来源→文件服务→workingSaveSession 记录受理动作；部分结构命令立即 flush。 | StoryDocumentSession.hasLocalInput 包括 neoPending、composer、inlineText、IME；prepareTransition 只结束实时 inline 输入并保护 IME，不等同于成功保存。切页前 rememberBrowseInstance 将当前状态保存到标签，关闭计划若仍有不合法局部输入拒绝“保存并关闭”，取消后原输入在标签；workingClosePlan 存储失败可针对相同受理动作重试，若同包后续 copy 已变化则返回 fenced，要求处理较新工作稿。 |
| IAS（World Provider） | ui/runtime-editor/world-browser-bindings.ts bindWorldEditor 通过 available 核对挂载/历史/正式来源/workingCopies 所有权；editWorkingDefinitions 额外挡未完成局部输入，记录 acceptedWorldViewEdits。createWorldCommonEdits.editDefaults（create-world-common-edits.ts）按当前 id 校验下标后修改数组，调用统一定义写入，不将旧索引对应错误实体。普通标量直接合法即受理、组合输入使用 AuthorLocalInput；外观专业控件 neo-world-document.ts 使用 changeWorkingMember 后同样记入 acceptedWorldViewEdits。 | 直接 IME 有 compositionstart/end 与捕获门禁，局部输入 pending 会阻挡其他按钮；订阅只刷新已挂载页面。worldWorkingClosePlan 检查实例 localInput，再查看保存修订和 acceptedWorldViewEdits；复用世界标签时 reuseWorldBrowseState 仅在相同来源目标迁移本地输入和受理记录。 |
| 普通 NEO Entity | ui/workspace/neo-entity-pages.ts captureInput 将未提交/不合法值经 setEntityInput 留在 EntityDraft.inputs，组合字段有 AuthorLocalInput；commit 写入由 writeNeoMember→changeWorkingMember；entity-workbench.ts submit 在显式保存或关闭前检查 editEpoch、正式来源、局部输入，必要时 saveNeoEntityPending/saveEntity；成功记 entry.accepted。 | entityInputConflict 拒绝在更新的文件上静默重放未完成输入。closePlan 保存前检查当前输入身份，原始未提交输入可按标签保存/放弃；receipt 观察者按 editEpoch 拒绝后来状态被较早回执覆盖。 |
| Pic/Map | 同 EntityWorkbench 的 owner/accepted/save，但 Pic replaceWorkingPicture 在异步中断前后再核实 exact copy、视图存活；Map 是在共享 EntityDraft 上做结构化专业即改即受理。 | Pic 在用户离开而已受理后仍 flush 受理 copy，未进入受理前的迟到请求则失效。Map 禁外部引用不明的删除并保留地图编辑/保存错误。 |

已有 tests/engineering-modularization/neo-management-boundaries.test.ts 真实浏览器脚本断言 Entry 与 Init 独立标签、写存储失败保留 Entry 已接受值、切 IAS/历史/重试后落盘、来源不完整时禁旧控件。此处没有再次执行，且该测试会根据 Chrome 条件 skip。tests/ui/workspace/next-area-page-integration.test.ts 中明确测试 NEO 输入法组字时拒绝离开、失败输入保留；tests/engineering-modularization/r1-regressions-entry-pool.test.ts 与 r1-regressions-world-forms.test.ts 验证无效值保留在 fieldInputs。tests/ui/workspace/entity-document-close.test.ts 验证保存/取消/放弃在确切视图和延迟 IDB 下隔离。

### C. Markdown 和普通字段的关闭/失败恢复对照

Markdown（ui/workspace/author-markdown-workbench.ts）是 documentOnly Provider，seed 地址由 record、recordEpoch、物理 path 和 saved head 构成。打开/恢复用 authorPathContinues 检查同一文件身份；绑定 input 存 draft.input、generation；关闭或点击保存时 submit 检查 composing、origin/live、文件版本冲突；通过 workingJsonRewriteText 和 writeFrom 保护原换行/未修改字节，接受后才清 input、记 draft.accepted；AuthorViewSave 对同一 copy 重试，接到正确回执时才提示。Markdown 的保留未提交文本与普通字段输入保持相似原则，但不能照搬 Story 的节点或 Schema 解析；Markdown 允许整文件文本保存且保持原字节风格。撤销/重做用 createAuthorEditorHistory 并拦截尚未保存/核实中的历史动作。

成功关闭：点击保存并关闭 → Provider submit 校验身份与待输入 → 接受文件 revision → 确切 saved 回执 → confirmAuthorWorkbenchClose.finish → closeWorkbenchInstance(id,true) → 原标签移除、活动 successor 准备成功后提交 → dispose 释放观察者。

拒绝关闭：输入冲突、来源失效、组合输入或存储失败 → accept 未发生（输入留在 Provider）或 accept 已发生但仍 dirty（内容留在工作副本）；close dialog 只显示错误，不关闭。取消等待只 invalidate/dispose 观察者，不删除工作文件动作；重复点击核查原票而非再写。放弃关闭是用户明确放弃本标签未受理输入，已受理同包动作保留。若下一标签挂载失败 rollback 则原标签仍可访问，不能借此撤销已接受的文件动作。参见 editor-workbench.ts:271–344、navigation.ts:280–310、author-workbench-close.ts:11–65。已有 neo-markdown-preview.test.ts、author-view-save.test.ts、entity-document-close.test.ts、author-pack-indexeddb.test.ts 的失败关闭/历史输入与工作文件恢复断言。

## 3. 调查发现与必要反证

### F1（高优先，历史导航语义）· generic / specialized Navi 候选误用当前索引

**可达的源码事实：**

- entity-workbench.ts:291–370 对历史声明选择 readOnly，row 从历史来源投影、owner 不创建，现有写操作被保护；仍调用 neoEntityColumns。
- neo-entity-pages.ts:89/162 的 neoEntityRowsFor 读取 ctrl.index() 当前作者索引；:178–191 仍构造 reference Navi，readOnly 只是禁写，canBrowse:r=>!!r.source，browse 直接调用 ctrl.files.openDeclaration。neo-specialized-entity-pages.ts:48–73 同理（例如 Gacha 资源与 Variant、Gameplay B 封面 Pic）。若历史原引用在当前同 ID 已变化且当前有可解析声明，会提供当前候选及当前名字。当前实现的摘要辅助对历史会返回原 ID，这不是 Navi 候选也已经历史化的证据。
- navi.ts:111 readOnly 提供“高级查阅”，:230 打开 chooser；browse 按新鲜候选见证核对当前 scope。现有 1332 session.valid 能挡原字段/来源已被替换，不能挡本来就是历史字段但候选使用了当前索引。
- ctrl.files.openDeclaration → ui/editor-application/application.ts:179、353–386，openAuthorDeclaration/openAuthorContent 检查当前正式采用 owner、唯一当前声明、路径等；没有历史来源版本参数或同版索引门禁。navigation.ts:87 navigateEditorResource 检查工作台转换/采用阻塞，再从当前目录 resolveAuthorExplorerRequest 并 openResource。该路径没有额外阻止历史引用跳当前。
- 对照：author-semantic-reference.ts hasHistoricalAuthorReference、renderAuthorSemanticReference、resolveSemanticReferenceOpen 明确在历史返回原 ID + 历史引用未建立同版索引且不导航。这里是绕开了同版引用保护，不是绕开正式采用/写权限。

**最小建议：** 让历史引用字段使用统一历史语义（只展示已知历史 ID，不读当前候选作为历史事实或提供当前来源跳转；日后有同版索引另行支持）。不要在 openAuthorDeclaration 全局阻止所有从历史工作台发起的主动新导航，否则会伤害本来合法的目录打开、切换标签。以历史普通实体及 Gacha 的单选、多选引用构造同 ID 当前改名/不存在/路径变更，核对候选不可冒充同版；验证明确主动目录导航仍能正常打开当前内容。已有 author-file-version-selection.test.ts 历史语义测试只覆盖 shared semantic resolver，尚不足以证明两条专业 Navi 入口。静态可达证据明确；本轮未操作真实历史 UI。

### F2（中优先，维护成本）· 各 Provider 自行拥有“接受后的保存观察”和关闭条件

文件层已经统一，但 Story 的 workingSaveSession/workingClosePlan、World 的 acceptedWorldViewEdits/mountedWorldSaves/worldWorkingClosePlan、Entity 的 savedViews/submit/closePlan、Markdown 的 draft.save/accepted/submit 接近一类职责。共同部分包括：所属实例/来源 → 受理动作 → 观察票与刷新 → 迟到结果/版本切换 → cancelWait 与关闭计划。不同点有合法字段何时受理（Story/World 常立即、普通字段会先保留失败值、Markdown 显式整文本）、是否能在关闭时补交局部输入、何种索引/基线可重定向。**不是发现四套物理保存队列**：全部复用 AuthorViewSave/PackWorkingCopies，因而不应该删除 Provider 的领域验证或强制相同输入时机。

最小建议：若下一轮统一管理，先提取目前重复的受理动作记录、确切 owner witness 与关闭等待逻辑（能扩展现有 AuthorViewSave 或公共会话就用现有能力），以 Story+World 两个真实消费者证明，不建设通用表单。保持 owner 不活跃只拒绝 UI 回执而不撤回动作、无源/旧 copy 拒绝、关闭计划不误判较新输入已保存。特别测同包 A/B 标签交错受理→A 关闭→存储失败后再重试，验证各 Provider 原有不同语义。源码差异属实，尚未测出数据损坏，因此不建议以“队列重复”名义优先重建。

### F3（低优先，使用成本）· 文件历史基础共享，但不同页面对用户暴露的撤销并不相同

createAuthorEditorHistory 在原文/定义文件/Markdown 中直接被使用，Map stage 与 Story 节点受理进入统一工作副本历史（不另建地图/Story 存储撤销队列）。未查明各专业 NEO 页面都具有一个相同的可操作撤销 Ribbon。不要因方法名存在就宣称已完成用户入口；是否需要统一入口及包级撤销跨标签的影响归下一轮产品裁定。若建设，应首先验证撤销对象是同包文件动作，不是当前页面局部缓冲，且失败/未知回执不能重播历史。

## 4. 结论与验证边界

统一管理层已真正承担文档/标签身份、切换、候选保护、关闭计划和历史入口；文件服务统一承接作者动作。各页面仅直接调用文件接口，本身不足以判定倒置。最需要先改的是 F1 已查实的候选/导航越过历史语义，其次才是精简 F2 重复管理；F3 为需裁定的体验差异。已有测试范围列于各项，尚未独立运行任何测试、真实浏览器、存储升级、采用切换或全仓回归，不以源码阅读代替负责人验收。
