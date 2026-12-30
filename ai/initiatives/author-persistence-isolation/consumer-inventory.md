# 1242 · 保存入口、调用方与回执清单

调查基线：`acf4bda9`。按当前源码和已有测试证据核实，不以函数名称判断是否仍在使用。本项仅调查：未修改源码、未触碰存储、未执行新测试。基础回归另由本轮验证流程运行，下文列出既有测试而不宣称其本轮已经通过。

## 1. 三种职责不是同一种保存

| 职责 | 数据与所有者 | 返回值实际含义 |
| --- | --- | --- |
| 输入结束和离场准备 | 当前编辑实例、行内输入、访问位置、滚动、选中对象 | 同步布尔值决定能否继续导航；没有文件持久化承诺 |
| 现行作者文件 | 精确的包记录、记录 epoch、声明身份、工作副本、修改修订及 ActionTicket | 异步保存回执；受理不等于持久化，需区分 saved / failed / checking / fenced |
| 旧 Story / Runtime 恢复 | 专用 localStorage 草稿 envelope、历史恢复选择、旧编辑器表单状态 | 只对旧协议存取负责；正式启动禁用时 true/ok 不代表发生写入 |

## 2. 启动与存储的真实路径

| 入口 | 行为与可达性 |
| --- | --- |
| `src/ui/main.ts:149–184` | 运行实例创建后首先调用 `game.retireLegacyAuthoring()`；正式库 `openGameLibrary`，再 `attachAdoptionStorage`、作者工作副本恢复。临时玩法测试也先设置 retire 标志，但是可以不挂持久库。 |
| `src/arona-clicker/runtime/runtime.ts:194–200,795–797` | attachAdoptionStorage 再次设置 `fileOnlyAuthoring=true`；普通新建 runtime 初始 false，故直接构造的旧测试不能代表产品启动。 |
| `src/data-services/datapack/pack-storage.ts:128,148–171,617–623` | 产品 `openGameLibrary` 构造时 retire=true、adoptionEnabled=true；旧 work: 键删除条件是 retire && !adoptionEnabled，产品启动不走该分支。产品 store 的旧 `loadWorkingCopies` 返回空数组、`saveWorkingCopy` 抛错；直接构建旧测试 store 默认两标志 false。 |
| `src/ui/utilities/legacy-authoring.ts` | 声明两旧键及显式 discard 函数。查找调用者只有 `author-pack-indexeddb.test.ts`，未发现产品启动调用此函数。本表在隔离阶段记录其原状；1263 已删除旧 helper 源码，未执行 discard，浏览器原文保留。见 [[ai/initiatives/editor-unified-retirement/protocol-exit|1263 复核]]。 |

旧键：`acprogram_story_editor_drafts`、`acprogram_runtime_editor_draft`。现行作者文件使用 IndexedDB 作者记录及文件/修订事务，不借这两键保存或恢复。

## 3. Story：同步保存和离场仍有真实调用者

`src/ui/story-editor/document-session.ts:348–358` 的 `persist(state,force)` 正式模式早返 true，`loadDraftPersistence()` 跳过读取但记 loaded。旧模式 `src/ui/story-editor/persistence.ts:86,163–220` 才读取和写入 envelope，持有 saved/recoveryRows、dirty、persisted、error 属性；`save` 的 true 还可能表示没有变化或无需写出，false 才是旧草稿失败。

`document-session.ts:670–688` 的同步 `save(manual,refresh)` **首先执行 `inlineText.finish()`**，未 loaded 返 true；正式模式 manual 返 false；其他调用 persist 并按要求刷新。因而它不能被置空，也不能作为作者文件成功谓词。

| 直接调用方（相对 `src/ui/story-editor/`） | 用途、返回值 |
| --- | --- |
| `document-session.ts:390 selectSource` / `562 browseTarget` | false 阻止切换来源或目标；true 才进入原访问记忆、选择和来源同步。 |
| `controller.ts:1150–1179 beforeLeave/prepareWorkbenchLeave/commitWorkbenchLeave` | 同步 save false 阻离场；true 后记住实例 snapshot/scroll/visit；commit 再释放工作保存观察租约、试播及各工具。真实应用消费者 `editor-application/documents.ts:46,49` 的 beforeLeave/didLeave、`editor-application/visit.ts:74`。 |
| `controller.ts:1083 dispose`、`ui/controller/controller.ts:642 pagehide` | 调用同步 save 而不使用返回值，仍含结束输入。 |
| `identity-actions.ts:142`、`controller.ts:2264` | 新建前、旧导入切来源之前检查 false；不是新文件保存回执。 |
| `controller.ts:2452` | 旧 draft suspend 切换前检查 false。 |
| `controller.ts:1146 saveToRuntime` / `identity-actions.ts:262` | 用 bool 区分旧本地草稿失败与运行内容/Mod 已更新的提示，不能将正式模式 true 当文件写成功。 |
| `authoring-fields.ts:301` / `controller.ts:217 (端口)` | 旧发布后同步保存/刷新；保存端口仍存在，不能凭名称替换。 |
| `controller.ts:2400–2404` | 手工 save action 首先检查工作文件目标并调用异步 saveWorkingDocument；正式模式没有工作文件明确报错；旧模式才调用 manual 同步 save。 |

### 旧 persist 直接消费者

| 调用方 | 作用与返回值 |
| --- | --- |
| `controller.ts:569,588,615` | 旧节点类型、选择及字段更改；615 用 false 触发刷新。 |
| `controller.ts:705,838,847` | 无工作文件的节点结构修改、节点排序；结果未被用作当前作者回执。 |
| `controller.ts:1659,1700,2334` | 非工作稿 cast、node ID、cardGradient 修改；2334 仅 NEO 条件下调用旧 persist，也不能推断其写文件。 |
| `entry-actions.ts:87`, `identity-actions.ts:255` | 旧候选配置/ID 更新以 persist false 判失败，保留原值；正式文件分支分别走作者命令。 |
| `controller.ts:2495,2531` | 旧本地草稿删除/丢弃，依据 persist true 更新内存，false 保留/还原草稿。不能套入现行作者数据删除。 |
| `document-projection.ts:277–279` | 仅 `!working` 且页面 guard 有效的 input 监听才调用旧 persist；卸载移除监听。 |

正式模式下这些老调用不写 localStorage；不能以此为依据删除入口、清空待提交状态或破坏正式离场。旧路径测试仍可能真正执行这些行为。

## 4. Story：当前作者文件的真实保存

- `document-session.ts:180–201`：`workingTargetSource()` 定位精确包与声明；`changeWorkingDefinitions` 生成工作副本后按当前 owner/key/copy 记受理动作，历史只读时拒绝。
- `document-session.ts:213–220`：`saveWorkingDocument()` 在实际点击时捕获新的 AuthorFileView 和访问 guard，先结束行内输入，交 `StoryWorkingDocumentSaveSession.save`。
- `working-document-save-session.ts:28–96`：保存观察租约含 workbench session、browse owner、声明 key、真实 copies、输入 generation 与实际 copy；以 `AuthorViewSave` 提交或重试并观察结果。释放旧观察不撤销已经受理的保存动作。
- `document-session.ts:223–283`：`workingClosePlan` 只处理该实例已受理的 action；未提交 NEO 输入不能伪装成成功回执，保存时阻关闭。旧 action 已不再拥有当前 copy 时返回 fenced；异步过程中输入 generation 或 owner 改变，旧回执不能批准新输入被关闭。

下列文件写入路径仍是真实工作副本保存，不能在退出旧协议时一并删去。部分等待 `await flush`，部分 `void flush(...).catch(...)` 只提供失败提醒；两者不能统一解释为同步成功。

| 工作内容 | 直接文件 flush 消费者 |
| --- | --- |
| Story 节点、字段、排列、人物、节点 ID、创建/导入与主题表现 | `controller.ts:535,704,730,771,808,1653,1696,2226,2301` |
| Entry 修改、收集与引用 | `entry-actions.ts:177,384,577` |
| 真实作者创建、改名、复制/删除操作 | `identity-actions.ts:67,244,293,362` |
| 工作文件中的故事目录及归档关系 | `directory-tools.ts:212,349,381,477` |

此清单用作后续 1245 检查回执观察和重试一致性的入口，不主张机械建新层或用旧同步保存替代真实文件提交。

## 5. Runtime：旧草稿、面板生命周期与作者文件

### 旧恢复与本地保存路径

`src/ui/runtime-editor/host.ts:35–43` 构造 RuntimeEditorDraftPersistence：canWrite 排除工作副本已拥有的包，enabled 与 `!legacyAuthoringRetired` 相连；`restoreDraft()` 调用 load 再解析旧草稿、设置 restored。`ui/controller/controller.ts:766` 实际调用 restoreDraft；正式模式 load 返回 empty，无旧键读取。

`runtime-editor/persistence.ts:94–161`：schedule 在 enabled 时进行 180ms debounce，flush 清除计时器和内存 pending 后根据 enabled/editor/canWrite 判定是否写旧键；禁用/无可写对象返回 `{ok:true}`，并不发生持久化。旧模式 flush 失败返回 `{ok:false,message}` 并通知；旧 loadError 保护原件。clear 只在 enabled 且无 loadError 时删旧键，dispose 仅清定时和内存 pending。

| 直接调用方（相对 `src/ui/`） | 实际行为 |
| --- | --- |
| `runtime-editor/actions.ts:42 scheduleRuntimeEditorDraft` | 排除真实 working copy owner；旧输入采集、面板重绘 `356`、导出 `169` 调用。正式 persistence enabled=false，不排旧计时。 |
| `runtime-editor/actions.ts:136–148 flushRuntimeEditorDraft` | 无 editor 或真实文件 owner 立即 true；旧 editor 先从 DOM 采集 mod fields、stash spot/definition formDraft，随后使用旧 flush 的 result.ok/notice。此处 `true` 既可能是文件 owner 无旧保存需要，也可能是未写旧键。 |
| `runtime-editor/actions.ts:73,86` | Recovery items 在 retired 时返回空；旧 prepareRecovery 以 flush bool 决定是否允许切换。 |
| `runtime-editor/actions.ts:221 openRuntimeEditingPack` | 切换旧编辑包前 flush，忽略 bool，再 clone 旧 editor 到 suspendedDrafts。 |
| `runtime-editor/action-bindings.ts:96` | 旧面板关闭先 flush，忽略返回值，关闭弹层和刷新。 |
| `controller/controller.ts:641,648,857` | pagehide、hidden、destroy 调用旧 flush 并忽略返回值。 |
| `controller/controller.ts:1144` | preserveRuntimeDraftBeforeWorkingCopy 只在旧当前编辑器包匹配时 flush；`workspace/pack-working-files.ts:56` 的旧生成工作副本分支才调用该端口。 |

`controller/controller.ts:1130–1139 openPackRecordEditor` 优先打开已有工作副本或可建立的真实作者文件；否则才 fallback 旧 `openRuntimeEditingPack`。`workspace/pack-working-files.ts:21–74` 正式 `legacyAuthoringRetired` 拒绝老 ZIP/旧工作副本生成 fallback。旧 UI/恢复代码仍存在于注册与测试路径，不视为已完成物理退役。

### 现行 World / Runtime authoring

- `runtime-editor/world-browser-bindings.ts:34–40` 工作副本记录和 owner 对应，`:79` 通过 `AuthorViewSave` 依据失败或 checking 状态 retry/save。
- `runtime-editor/world-browser.ts:117–121` 关闭保存使用当前 accepted copy、观察与回执，不使用旧 Runtime flush 的 result.ok。
- `runtime-editor/neo-world-document.ts:80` 选择器保存使用实时作者来源、权限、声明 owner；`create-world-definition-edits.ts:112` 创建设备等真实调用 `copies.flush(next)`。此类仍在产品实际使用的 runtime-editor 目录文件不是按文件夹名可删除的旧 UI。

## 6. 共享作者文件底层及卸载边界

`src/data-services/datapack/working-copy.ts`：

- `replace`（约 857–875）在真实 author owner 下调用 `author.queue.accept(next,scope)`，再公布声明变化和工作稿变化；旧非 author owner 才有 150ms flush timer。
- `flush:885–916` 对现行 authorOwner 使用 `saveAuthorTarget`，非 saved outcome 抛出 `AuthorActionNotSaved`。无 author owner 才调用历史 `store.saveWorkingCopy`；不允许旧工作稿冒充现行 author owner。
- `freeze:996–998` 对当次副本集合执行 Promise.all(flush)，本身是异步操作。

`src/ui/controller/controller.ts:641–655,800–802` 的 pagehide/beforeunload/hidden 注册：旧 Runtime flush、Story 同步结束输入、现行 `copies.freeze()` 分别调用；`flushWorkingFiles()` 只在有未保存稿时发起异步 freeze，采用 `void ...catch`，**浏览器卸载不等待它完成**。因此这是努力保存，不是卸载可靠持久化证明。`destroy:841–858` 各资源释放顺序中有旧 Runtime flush、Story dispose，但没有独立 await freeze；也不能因旧协议退役而删除现行输入结束、离场和文件保存职责。

## 7. 已有测试证据与边界

| 证据位置 | 证明范围与限制 |
| --- | --- |
| `tests/engineering-modularization/author-unadopted-source.test.ts:76–87` | 实际 retired 路径配有原旧键 sentinel，用于核对不碰两旧键。 |
| `tests/engineering-modularization/author-story-view-save.test.ts`、`neo-story-pending-input.test.ts` | 现行 Story 保存租约、输入及其回执边界；测试构造显式 retire。 |
| `tests/engineering-modularization/neo-management-boundaries.test.ts`、`author-integrated-buttons.test.ts` | 上轮真实浏览器日志 `.test-artifacts/neo-author-buttons-final-r3.log` 两测试通过，覆盖 Entry/IAS 的故障、恢复、历史、原实例、未采用包维护及作者文件/Markdown；不等于本轮新基线与所有卸载情境已通过。 |
| `tests/engineering-modularization/authoring-legacy-writes.test.ts`、`authoring-current-format.test.ts` | 有旧协议实际构造，证明特定旧行为或保护原件，不等于正式产品调用。 |
| `tests/engineering-modularization/author-pack-indexeddb.test.ts:548–554` | 显式测试调用 discard 的旧键清除断言，不是正式启动执行清除存储的证据。 |

本项没有新增测试结果。基线在其他流程执行中。需要后续专项验证：未结束行内输入、离场取消与拒绝、current exact record 和新会话失效、中途失败/冲突、保存受理与新 revision 切换、卸载与未确定回执。

## 8. 后续建议与停止边界

- 1243：把输入结束/视图记忆、异步作者文件保存、旧草稿恢复写为明确独立的职责。同步 true 不能充当文件保存回执；不能把同步 save/flush 简单改为 no-op。
- 1244–1245：沿本表真实作者 flush 消费者核实同一 action 的修订、失败、重试和冲突观察，不为旧回执造新的复杂管理器。
- 1246–1248：真正试验 Story/Entry、World 及卸载时的文件写入和失效，区分输入、受理、已保存与失败；保留暂未提交内容和现行工作副本。
- 1249：证明现行保存不依赖旧协议，不以删除旧源码或主动清除旧存储为证明手段。

旧协议物理退出仍受独立门槛与原审批阻塞约束。本轮不删旧读取、恢复、注册或源码，不清旧键、IDB 原件及待处理现行工作稿；不以重命名、提前返回或清空内存假装退役。应用正式启动禁用旧入口是当前事实，物理退役不是此清单的交付内容。
