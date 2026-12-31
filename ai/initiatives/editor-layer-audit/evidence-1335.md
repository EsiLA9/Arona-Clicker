# 1335 · 作者文件、修订与持久化边界证据表

调查基点：main 86c97e74，作者维护修订 8b417b8d 已包含。仅调查现行源码与已存在测试源码；本表未运行测试、未修改任何产品代码、未访问实际浏览器存储。以下路径相对仓库。结论以调用链为事实，潜在风险另注明。

## A. 六种身份不是六份权威

| 层次 | 权威／读者 | 更新条件与用途 |
| --- | --- | --- |
| 原始文件字节与归档 | src/data-services/datapack/pack-file-storage.ts 的 AuthorFile、AuthorPackRoot；pack-storage.ts 的 readAuthorFileAt、readAuthorArchive、pinAuthorFiles | 同 recordId + recordEpoch + path + fileRevision 定位，旧版本保留；包 head 列出每文件版本，不以实体索引替代字节 |
| 工作副本 | working-copy-contract.ts PackWorkingCopy（baseline、changes、revision、fieldInputs）；working-copy.ts PackWorkingCopies | 以 recordId 持有；writeFrom 校验对象身份，write 校验 revision，修改后产生新不可变 copy；同一 session 共享，无页面独立工作库 |
| 作者项目投影 | working-source.ts workingPackSource → readWorkingProject，精确 copy WeakMap；parsedFiles 按 WorkingFile 与文本缓存 | 仅供解析/查询。manifest.definitions 决定声明范围，非声明 JSON 不进入实体；损坏项目保留诊断不替换原文 |
| 持久化工作 head | PackWorkingCopies 的 author.preview、disk、savedStamp；IndexedDbPackSnapshotStore.commitAuthorAction | 本地 revision 与 durable head 不可混用：只改恢复输入时 head 不前进而 auxiliaryVersion 前进。SavedStamp 包含 recordEpoch/head/auxiliaryVersion/各文件版本 |
| 历史读取 | runtime.ts readAuthorEditorFileVersion、makeAuthorEditorFileVersionCurrent、restoreAuthorEditorFile → packageLibrary.readAuthorFileAt | 固定指定版本，不用当前同路径补历史；一次明确恢复才产生新工作修订。author-declaration-restore.ts 的声明恢复另按定位和版本见证处理 |
| 已采用游戏数据 | runtime.ts 正式采用构建与 Registry | 作者改文件和保存不自动应用至运行实例；exportAuthorArchive 从已保存 pin 构建发行包、重验复用输入，不是通过 Registry 反导作者原文 |

简图（箭头表示调用／变更，不是必须增加接口层）：

    正式来源 record / epoch → 固定作者文件 head［IDB］
                             ↓ attachAuthorPreview → WorkingCopy(session, revision)
                                ↑ writeFrom/操作命令 ← 编辑者输入
                                ↓ replace / observers → 项目解析、关系索引、UI投影
                                ↓ actionTicket / AuthorSaveQueue.freeze
                      保存批次(files+recovery+expected) → IDB单事务 → exact receipt
                                                               ↓ durable head+file vector
                         另一路：基于固定保存材料的发行构建/正式采用 → 游戏 Registry

**旧存储真实宿主。** ui/main.ts 启动调用 game.retireLegacyAuthoring()，正式库 IndexedDbPackSnapshotStore.openGameLibrary（pack-storage.ts 返回 retireLegacyAuthoring=true、adoptionEnabled=true 的实例）。仍调用 game.workingCopies.restore(packStore)；此时 store.loadWorkingCopies 在 retireLegacyAuthoring=true 直接返回空数组（不读取旧 work: 键），saveWorkingCopy 则明确抛错。restore 的另一职责是安装可用 store 供 workingCopies.available；不能因为旧加载为空删除整个 restore。正式作者视图由 runtime.openAuthoringWorkingView 根据采用修订和 editing mode 授权、预览原文后 attachAuthorPreview；这里配置 save 指向 packageLibrary.saveAuthorFileAction、readBatch、protectSwitchDraft、reload。working-copy.ts 的非 author 分支 create/flush 才调用旧 saveWorkingCopy，兼用于非正式测试/旧构造；未发现正式 NEO 通过该分支写旧键。package-library.ts saveAuthorFilePack 是不带票的直接入口（runtime 对外仍有此方法，但未发现正式页面直调）；带票入口 saveAuthorFileAction 才是作者 UI 编辑常规路径。首次写入通过 createAuthorOnFirstWrite 建立作者记录后读取同一动作回执。无权威冲突证据；先隔离非正式分支的消费者再考虑清退，不删除真实用户数据。

## B. 四条事务链与失败归属

| 入口/场景 | 实际写入及范围 | 拒绝后的状态／对应已有证据 |
| --- | --- | --- |
| 普通实体可选字段（以 Item.sellPrice 为例） | src/ui/workspace/neo-entity-pages.ts writeNeoMember / saveNeoEntityPending → working-members.ts changeWorkingMember：精确声明位置、owner copy、字段的原值、schema 和领域校验 → working-definitions.ts changeWorkingDefinitions → copies.writeFrom。定向修改一个顶层字段，保存可能按队列规则合并独立动作；未修改字段/声明仍保留。entity-workbench.ts submit 用 AuthorViewSave 等待票据 | 未提交控件文字保留 EntityDraft.inputs／AuthorLocalInput；结构命令错误不会先改文件。普通 set/clear 显式区分未声明和空/0/false；working-members.test.ts “creates, clears and preserves absent, zero and false; rejects invalid and stale edits”，neo-entity-member-page.test.ts sellPrice 清除 |
| Story 或 Pic 改 ID + 同包多个入向引用 | StoryEditorController → identity-actions.ts changeStoryId → reviewWorkingStoryFile → runtime.openWorkingContentQuery → planContentChange；Pic 则 pic-identity.ts，也使用 planContentChange。计划核对 coverage、唯一有效声明、新 ID 无冲突、同包可写引用、pointer、文件 token 与工作 stamp，确认用 fresh query 比对计划 → applyContentChange → writeFrom 一批若干原文 JSON；不作全包序列化，不改弱文本命中。目标文件移动可同批同步 manifest | 跨包引用或不完整索引、来源/文件/会话变化均拒绝且不生成 ticket；提交后的保存失败保留已接受 working copy 而非宣称成功，UI 提示重新核对或处理原操作。working-content-query.test.ts Story+Entry、Pic 及引用、只读反向引用、过期 adopted vector、原子移动；author-action-receipt.test.ts “rolls back both halves of a move and its receipt…” |
| 删除独立实体（World、Story、Entry 等） | create-world-definition-edits.ts、identity-actions.ts、entry-actions.ts、pack-working-definitions.ts → captureEntityDeletionScope + deleteWorkingEntity；核对当前正式加载源序列/摘要/不可变 copy，与 index.coverage 完整性、coversSource 的精确项目身份一致；引用为空后才调用 changeWorkingDefinitions kind remove。直接清除最后一条声明可删除实体文件，syncScope 同批修订 manifest 索引 | 任何缺失索引或仍被引用均拒绝，不提前删文件。待修正 fieldInputs 阻止删除/替换。neo-world-deletion-fence.test.ts 真实 NEO 拒绝未完整范围、被依赖引用及允许真正无引用；低层原文写入并非此删除命令（允许修复无效 JSON），不可把低层支持文件重写当作删除保护失效 |
| Pic 更换、历史图片／文件字节恢复 | entity-workbench.ts replaceWorkingPicture → working-picture.ts 校验 64 MiB/扩展/媒体及文件头（SVG 活动内容限制），异步读取前后核对 copy/current；生成新的 images/imported/... 私有路径、修改 Pic.src 与新增 Blob 一次 changeWorkingDefinitions(...assets) → writeFrom。一张原图可服务其他 Pic 或历史，不覆盖/自动删旧路径。恢复经 author-file-versions.ts → runtime.makeAuthorEditorFileVersionCurrent → restoreAuthorBytes（stageOnly），原文件工具 restoreAuthorEditorFile 则默认 flush；读取见证、路径、字节一致性及 pending history/conflict/field input 控制，坏 UTF-8 保存 Blob 而非替换字符 | 权威仍在旧文件版/本地工作副本，失败无版本提交。恢复只拥有选中文件，允许其余文件独立变化，sameWorkingFileInput 对同文本/同 Blob 或 Uint8Array 比较，不放松文件边界。working-picture.test.ts “atomically imports and replaces…”、“rejects bad media, stale/closed views…”、“captures … historical declaration receipt…”；author-file-version-selection.test.ts 历史选择、晚到读取消、旧报告拒绝、准确版本回执 |

### 保存票据、并发与未完成输入

- working-copy.ts write 先登记文件 private version，replace 安装新的 copy、让 AuthorSaveQueue 接受动作，再发表声明连续性与工作变化观察者通知。freezeAuthor 比较 disk 与工作 copy 生成完整 file delta、expectedFileRevision、recovery 增删、batch；accept receipt 仅更新对应会话的 preview/disk/persisted，不把当前更晚 copy 误认为落盘。独立 scope/leaves 与跨结构修改区分：前者可重放审核过的字段，后者必须整文件一致。
- pack-storage.ts 准备提交材料后进单 IDB transaction，pack-file-storage.ts commitAuthorFiles 检查 recordEpoch、expected head/aux、每文件版本及 mode=editing；更新文件、清单、恢复输入、root、receipt 的请求在同一事务。失败事务不写半包；同 batchId 同材料可查原回执，材料变则拒绝。事务 await 包括真正 oncomplete，而不是只看单次 put 已发出。
- author-save-queue.ts ticket／save／retry／reconcile 管的是每个作者会话动作，现行 AuthorViewSave 管视图级通知、检查与失败重试，未发现独立 IDB 保存队列。未确认浏览器响应不等于失败：先读同一 batch，只有已证明失败才发新的 attempt；旧尝试身份保留。author-action-receipt.test.ts 覆盖独立操作合并、旧回应、新 copy、lost response、重复 batch、失败回退、记录重建、并行记录；author-view-save.test.ts 覆盖重新打开视图、真实失败重试与不重复写。
- 输入分三类有合理区别：①输入法组合或普通字段未提交属于视图候选（AuthorLocalInput/EntityDraft/Markdown Draft）；②已接受但有语法/领域错误的可恢复字段，由 changeWorkingDefinitions 保留 WorkingFieldInput（原值/原修订/raw），freezeAuthor 映射 recovery，同一事务可只推进辅助版本；③已改原文但尚未落盘，由当前工作副本及 ticket 管理。不可将这三种全变成一类 pending boolean。普通字段结构命令不接受 undefined 的 set；unset/clear 与真正 JSON null、false、0 和空字符串不同。若低级字段 raw 或 unresolved 无法解析，保留原字段和 raw 而不是写 undefined；resolveWorkingFieldConflict 区分 use-file 与更新原值保留输入。
- 未知字段：changeWorkingDefinitions 解析原文、定向操作、重序列化整个 *被触及 JSON 文件*；其余字段/文件不变，原始排版/空白有意可能改变。assertAuthorJsonRewrite 防止重复键等不可无损转换；不能把重新排版当成数据丢失，也不能用无 Schema 的整行 replace 掩盖未知字段丢失。working-content-query.test.ts 有多文件改写及直接字段写入均应在不可无损时拒绝的反例。
- 输出：runtime.savePackWorkForRelease 校验 exact WorkingStamp 并拒绝 fieldInputs，等待 saveAuthorTarget 得到 SavedStamp；editing archive 取 packageLibrary.exportEditableArchive 的已保存快照，runtime archive pin selected release inputs，校验目标输入 stamp 与 snapshot root/file vector，buildReleasePack/buildReleaseContent → writer。两种发行格式有意不同，不能直接以当前草稿替代 durable 保存。固定 Base runtime export 是合法例外；已保存旧稿仅在明确选择旧稿导出时才可作为来源。

## C. 确实存在的分叉与风险，建议判级

| 编号 / 代码事实 | 触发影响及反证 | 建议与验证 |
| --- | --- | --- |
| F1 · 普通字段修改在 data-services/datapack/working-members.ts changeWorkingMember 走精确字段 + retained leaf；ResourceDefinition 以 resourceId 标识，因此 changeWorkingResourceMember → resource-definition-working.ts writeResourceDefinition，定位整行后 copies.writeFrom（scope 为 undefined，declarations.coveredPaths 有值）。Singleton 也有 entity-setting-working.ts writeSetting 的单例键定位及整对象写入。 | resourceId 和单例不是普通 id，保留独特身份合理；但资源同文件两个独立字段会被视作整文件写，不能像 ordinary member 一样建立 leaf scope/同文件独立重放。如并行资源名/可选字段写入发生另一窗口变化，冲突更保守，未证明会丢数据（CAS 仍拒绝）。三个 reader 又分别进行 JSON 解析，workingDefinitionFiles 会跳过不可解析文件、resource/singleton 直接 JSON.parse 抛错；此差异可能导致一个坏的无关声明使某些页无法编辑，另一些还能修正常文件，业务一致性尚不明确。 | P2 小范围确认统一声明定位接口（id、resourceId、singleton 三个合法键形）；不要为统一形式复制整行。先写同包坏无关 JSON、同资源独立字段、另一窗口叶冲突与零/false/缺失测试，再决定统一 scope 或明确保留 whole-file。working-members.test.ts 已有 resourceId/别的资源不变证据，缺上述差异对照。 |
| F2 · src/ui/workspace/entity-document.ts saveEntity 内还手动解析/校验多个领域字段（Map metadata、Pic metadata、可选 Theme/Pic、Affector、Enhancement、Item 类型等）并构造 WorkingDefinitionChange；src/ui/workspace/neo-entity-pages.ts saveNeoEntityPending 已走结构化 changeWorkingMember；entity-workbench.ts submit 按 draft.inputs 内是否 neo 选择两者。 | 此非单纯同名：对同一实体可能从两个入口提交不同字段语义。通用旧式字段编辑允许已有字段+列举的特例，结构化命令统一 set/clear、schema/domain。专业字段和特殊列表有用途，不能整段删除；需核对实际 NEO 专业消费者（neo-specialized-entity-pages、neo-professional-input）决定哪些仍需要 raw/混合输入。源码证明分叉，尚未证明某个现行操作错误。 | P2 对真正在用的普通结构字段迁移到现有 working-members；专业 JSON 编辑继续专用解析，但共享“校验失败/保留候选/接受工作稿”边界。以一次新增可选字段的修改点、普通/专业入口一致性与异步关闭重试为验收。 |
| F3 · Story 改 ID 还有 identity-actions.ts changeStoryId 在 reviewWorkingStoryFile 未取得有效作者入口时的旧备用 planEditorStoryRename/renameWorkingStory（对完整 Datapack 比较后构造 edits）或 commands.renameStoryInPack；正常已授权文件态已经走 planContentChange，若 isAuthorView 则失败后明确 return。 | 未发现正常正式文件态退回旧改 ID 路径；不要把仍有源码当成当前上下文用户重复执行。这是退役后低风险候选；需沿非正式 DEV/测试调用证明无现行消费者，且保护老 source 不读写。 | P3 与旧辅助导出/旧储存夹层审计一起，确认入口不可达后移除，不改有效的改名预览与原子提交。 |
| F4 · author-markdown-workbench.ts submit 直接 writeFrom 整段文本，pack-working-files.ts 原文工具也直接 writeFrom，二者不同于结构实体命令；Markdown provider 额外保留原始统一 CRLF/LF，raw 文件表单用 text.value。 | 原始文件工具必须允许救援无效 JSON 与逐字节历史，不是复制实体 CRUD。但浏览器 textarea 可能归一化换行；仅 Markdown 专业页明确把未改正文恢复为原换行风格。原文工具只在实际 input 时提交，这降低无操作改写风险；是否在 CRLF 原文输入/恢复时产生意外改写尚待实测。 | P3 保留专业文本与 raw 字节修复行为；新增混合/统一 CRLF、BOM、坏 UTF-8、内容未改与真实编辑对照，需要才抽公共文本策略。禁止全局规范化外部资料（1331 仅开发包）。 |
| F5 · working-source.ts parsedFiles/projectReads 显式共享不可变快照；editor-application/author-sources.ts 另持有 ready/generation/cache 并据精确 project 构造 authoringProjectIndex；resolveEntityDocument 在索引未赶上当前 revision 时 fallback locateWorkingEntity 重新读取工作声明。 | 投影层二次缓存/同步读取为防 DOM 暂时消失的真实原因，不是第二权威。当前定位 reader 仍反复从定义文件解析文本，可能在大包、密集输入中造成额外耗时；尚无采样，且数据服务需要可变的改写 document，不能直接复用冻结对象。 | P3 不强行取消 cache。先采样新增/改名/连续单字段、损坏源、同 record 新 session，核对索引确实不把旧项目作为当前。如果性能有实证，在 data-services 复用不可变定位结果而不是跨页私建解析缓存。 |

## D. 结论与未验范围

当下作者原文事实来源、正式采用隔离、提交和回执的底层路径基本收束，同一页面直接调用 changeWorkingDefinitions 或 writeFrom 不代表独立持久化。最值得后续局部调查的是 F1/F2 的实际字段语义与事务粒度，而不是重写工作副本、IDB 或统一游戏/作者数据。F3–F5 先证明现行消费者、实际缺陷或成本才施工。

本专项只读源与测试源码；上述测试名称是可追溯的存量测试，不代表本轮执行通过。未对真实浏览器用户资料、长期多窗口并发、历史大包性能做实操。后续若授权修正建议优先运行 working-members、neo-entity-member-page、working-content-query、author-action-receipt、author-view-save、working-picture、neo-world-deletion-fence、author-file-version-selection 及实际 NEO 代表入口；任何原始字节/删除/事务保护不得削弱。
