# 1222：持久化消费者调查（不施工）

核对范围：当前 `src/ui/story-editor`、`src/ui/runtime-editor`、`src/ui/editor-application`、`src/ui/controller`、`src/data-services/datapack`。本轮按现行裁定只查调用；保留旧协议、旧数据、当前工作副本及所有入口，不申请删除。以下是源码事实、已有测试及独立验收之间的区分，不是已经迁移的记录。

## 1. 先区分四类内容

| 内容 | 保存的是什么 | 持有者 | 是否可以作为“旧协议”整体退出 |
| --- | --- | --- | --- |
| 旧 Runtime 编辑态草稿 | Mod 元数据、IAS 等定义快照、选中对象、未提交 `formDraft`、挂起/移除声明信息 | `RuntimeEditorHost` → `RuntimeEditorDraftPersistence`，localStorage `acprogram_runtime_editor_draft` V1 | 正式游戏已经禁止读写；下一轮仅在验证真实入口已替换后退出，保留存储中的原文 |
| 旧 Story 草稿 | Story/Entry 文档、节点设计、未完成结构化文本、保存与恢复两份记录、来源身份 | `StoryDocumentSession` → `StoryDraftPersistence`，localStorage `acprogram_story_editor_drafts` V1 | 同上；不能按 `StoryDraft` 类型名一律判断为古老数据 |
| 当前文件工作副本 | 作者文件、明确受理的变更、尚未修正的 `fieldInputs`、持久保存票据、历史与冲突 | `PackWorkingCopies` / 作者存储 / 作者会话；具体 UI 通过 `AuthorViewSave` 借用回执 | 现行核心，不退役；当前稿与已经采用到游戏的内容不是一份东西 |
| 当前浏览实例与临时输入 | 实例身份、选中节点、滚动、工具、组字、未完成输入、局部错误状态 | 工作台、Story 实例快照、局部字段及工具状态 | 现行职责；不能因为去掉旧存储键而清除，也不能把它们都当作正式声明写进数据包 |

`src/ui/main.ts:156` 在正式运行环境建立后调用 `game.retireLegacyAuthoring()`。`runtime.ts:795–797` 设置 file-only 标志；`runtime.ts:2962–2992` 的来源判断、`checkLegacyPackWrite` 和 `legacyRuntimeWriteBlocked` 进一步拒绝旧写入。**这证明正式启动已经走文件作者管线，不证明所有旧 UI、调用者或状态已经接管。**

## 2. Runtime 旧草稿的直接调用路径

| 调用者 | 真实职责与边界 |
| --- | --- |
| `runtime-editor/host.ts:32–44` `runtimeEditorPersistence`、`restoreDraft()` | `enabled=()=>!legacyAuthoringRetired`；另阻止已经归文件工作副本拥有的编辑对象写入旧草稿。启动时 `controller/controller.ts:766` 调用，失败显示明确诊断。 |
| `runtime-editor/persistence.ts:82–151` | `schedule` 180ms；`flush` 生成 V1 完整快照；`load` 对旧/无效结构保留原件并锁定后续写；`clear` 只有在允许旧协议且无加载错误时才会删除旧 key；`dispose` 是结束定时器，不等于成功保存。 |
| `runtime-editor/actions.ts:42–48,135–151,356,697–719` | 旧浮动编辑器的输入捕获、修改、面板同步和关闭会调 `schedule/flush`。`flushRuntimeEditorDraft` 先捕获实际 DOM 表单，若归当前工作副本拥有则直接交给文件链路，不自行持久化。旧 `form-drafts.ts` 的 `stashRuntimeDefinitionForm`、`stashSpotForm` 仍把临时表单写入 `editor.formDraft`。 |
| `actions.ts:65–119` + `recovery-tree.ts` | 当前/挂起旧会话按身份提取未提交选项；`projectRuntimeEditorRecovery` 比较旧 draft 与原包，投影 IAS 和会话恢复节点。`prepareRuntimeEditorRecovery` 校验来源/资源身份并准备切换；文件已接管时只打开旧原件核对，不覆盖文件。正式 file-only 模式 `runtimeEditorRecoveryItems` 返回空。 |
| `editor-application/documents.ts:149`、`application.ts:458–469,735–737`，`runtime-editor/world-browser.ts:315` | `runtime-draft` 仍作为注册来源，实际打开先准备恢复请求再进入 World 文档；同一实例另一恢复原件有确认；旧 World 恢复页仍提供返回旧会话按钮。并非正式文件版本历史。暂不删除这些路径。 |
| `actions.ts:123–133,198–248` | 旧退出流程区分工作副本接管与旧存储清理；旧切换包会 flush、挂起原 draft，缓存可恢复。不能用直接清空 `suspendedDrafts` 模拟切换完成。 |
| `controller/controller.ts:1128–1144`，`workspace/pack-working-files.ts:20–75` | 包编辑器优先作者文件，仍留有 `openRuntimeEditingPack` fallback；源包转换到旧 working-copy 流程时先 `preserveRuntimeDraft`。现代模式若文件来源不可用会提示从包库打开；明确接通来源失败/重试后才移除旧 fallback。 |
| `utilities/legacy-authoring.ts` | `discardLegacyAuthoringDrafts` 搜索无生产调用；测试 `author-pack-indexeddb.test.ts` 注入使用。函数能删除两个 key，用户本轮要求不执行、不以清空代替退休。 |

## 3. Story：不要把旧协议开关误当作现行生命周期开关

### 3.1 旧协议自身

- `story-editor/persistence.ts:79–224`：读取 `version:1`、`drafts/recoveryDrafts`，验证 pack/Entry/Story 身份、局部 flag 与结构化输入；有错误保留原件并阻止覆盖。保存区分可写、无权限及只读（保留原行）；不是 IndexedDB 工作文件历史。
- `story-editor/document-session.ts:323–350`：`draftSaveAllowed` 排除已归作者文件拥有的 draft，`persist()` 在 file-only 状态返回 true，`loadDraftPersistence()` 只标记执行，不调用旧 loader。
- `story-editor/document-projection.ts:348–443`：恢复树从 old draft bank 读取，在 file-only 时直接不投影；但 `syncStoryExplorerSource()` 同文件仍为正式浏览树选择来源、有效文档与作者索引服务。只读档案、工具名称相同不代表职责相同。
- `story-editor/controller.ts:2192` 的旧恢复转换、`2452–2531` 旧暂停/恢复和删除草稿确认；`identity-actions.ts:255`、`entry-actions.ts:87` 的非工作副本分支使用旧 `persist`。移走它们的条件必须是正式文件操作已完整接管，不是把调用设空。

### 3.2 `save(false,false)` 不是旧协议的同义词

`document-session.ts:663–679` 顺序是 **`inlineText.finish()` → 已加载检查 → 旧手动保存权限判断 → `persist` → 可能刷新**。`persist` 虽在正式模式返回 true，`inlineText.finish` 仍提交或结束正在编辑的真实输入。直接让 `save` 提前返回将跳过它。

直接消费者：

- `document-session.ts:382` `selectSource`、`:554` `browseTarget`：在更换来源/文档之前执行，接着保存访问位置、推进 visitGeneration 和切换来源/实例；失败原目标应不变。
- `story-editor/controller.ts:1161–1170` `prepareWorkbenchLeave`：先 `save(false,false)`，再 `rememberBrowseInstance()`，真实注册 `editor-application/documents.ts:46–52` 的 `beforeLeave/didLeave/endSession`。`rememberBrowseInstance`（`document-session.ts:682–698`）保存实例内容、选中节点/滚动和来源身份。`prepareManagedBrowseActivation`（`:640–659`）另有失败恢复。即便不再使用旧存储，仍需保留这些操作的事务前后顺序。
- `controller.ts:1083` 销毁路径，在丢弃输入工具之前还特意先 `inlineText.finish()`；`controller/controller.ts:640–655` 的 `pagehide/beforeunload` 既调用 Story 同步 leave/save 又调用 `flushWorkingFiles()`，`visibilitychange` flush Runtime/工作文件，`destroy()` 单独释放 Story 和 Runtime。当前作者存储 `freeze()` 的消费者不可连同旧 Runtime handler 整段删除。
- `story-editor/controller.ts:2401–2403` Ribbon 保存：当前文件入口走异步 `saveWorkingDocument`，不应改成旧同步布尔返回，历史只读时作者操作不执行。

### 3.3 当前文件回执、工作稿和历史

- `document-session.ts:180–219` 的 `workingTargetSource` 检查真实作者包，按 `recordId/table/id` 得到同一份工作副本；`changeWorkingDefinitions` 禁历史写，并将 accepted action 归到 active browse owner。`entry-actions.ts:176–178`、`controller.ts:704,730,771,808` 等真实消费者已经提交 `changeWorkingDefinitions` 后 `copies.flush`，不是 `StoryDraftPersistence.save`。
- `working-document-save-session.ts:24–82`：`AuthorViewSave` 只是视图借用持久回执，精确绑定 session/owner/store/source/action/inputGeneration，旧异步结果不得盖掉新输入；切换释放 observer，不取消已受理保存。
- `document-session.ts:221–267` 的 `workingClosePlan` 按 acceptedAction、精确 copy、保存修订建立关闭方案；同包发生更新或输入代变化返回 fenced，不声称更新已保存。`editor-application/navigation.ts:274–304` 和 `workspace/editor-workbench.ts:1029–1038` 统一关闭流程；后者的普通 pending 输入查询只覆盖 `kind==='tool'`，因此 Story document 的未受理字段必须进入自己的 close plan 或共用生命周期。
- `document-session.ts:270–299`、`documents.ts:73`、`editor-workbench.ts:621–698`：真实作者历史绑定 `contentId` 与 working source，历史切换守住组字和替换；保留精确历史声明及可撤销恢复。`working-copy.ts:687–794,996` 精确 copy/修订、`fieldInputs` 和冻结保存，属于作者文件机制。

### 3.4 发现的迁移缺口：尚未被受理的 NEO 输入

`story-editor/neo-fields.ts:311–344` 中，数字不合法、必填项为空或写入被拒时只给当前 DOM 的 `data-editor-pending`、`aria-invalid`、提示文字；输入可以按 Esc 撤销。此时在 `actions.write` 之前返回，没有给 `PackWorkingCopies.fieldInputs` 或实例 pending owner 保存失败原文。普通局部 DOM patch 对 pending 元素有保留机制（`workspace/editor-dom.ts:20`），但是这不等于关闭、切换或页面刷新后能恢复。

另一个边界是 `controller.ts:708–740` `mutateWorkingNode`：`working-node-commands.ts:64–83` 只根据节点列表声明的实际变化生成文件操作；无声明变化时仍把 `editorState/structuredInputs/localFlagInputs` 还给当前 draft。部分临时状态是现代 UI 本身所需，不可按“legacy draft”统统删掉。`workingClosePlan` 当前明确 `localInput:false`，且仅追踪已经受理的 copy；若没有任何受理变更，它返回 undefined。故应先实证 pending 输入关闭策略，再删除旧保存方法。

可重复样本：临时编辑包 → Story `base:story:schale_welcome` → 节点 `p4-work` → NEO “基础次数”从 4 输入 `not-number` 并移开焦点；观察 `aria-invalid`、工作副本修订、关闭计划、关闭同一实例及重开字段。**独立 Edge 实测确认缺口**：字段红色无效状态存在，工作副本保持 r0 和原声明；`workingClosePlan=null`；点击关闭后无原生确认、无保存/放弃弹窗，实例确实关闭；重开后数字恢复4且无 pending 提醒，未受理文本已经丢失。没有页面异常，也没有真实存档或作者文件变更。证据 `.test-artifacts/neo-story-pending-audit-result.json` 和 `-before-close.png`、`-reopen.png`；复验脚本 `.test-artifacts/neo-story-pending-audit.mjs`。这是当前行为缺口，而非测试因旧协议被移除导致的回归。

## 4. 已有证据与尚未验证

| 证据 | 已证明的范围 | 不能据此声称 |
| --- | --- | --- |
| `.test-artifacts/neo-source-final-summary.json` 3 files / 12 tests；`author-unadopted-source.test.ts` | 正式 file-only 状态下两个旧 localStorage key 预置为不支持的数据，NEO Entry 能打开未采用作者包，精确来源与运行组合互不影响，key 原文不变 | 旧注册/回退已物理移除；所有 Story 未受理输入都受保护 |
| `author-story-view-save.test.ts`、`author-view-save.test.ts` 已有实际业务测试 | 真实 Story/Entry Ribbon、旧修订保存失败后新受理输入、关闭取消、回执重试、丢失响应的精确票据、历史只读 | 尚未写入 `PackWorkingCopies` 的 NEO 字段原文必定有关闭保护 |
| `author-editor-history.test.ts`、`r1-regressions-file-persistence.test.ts`、`r1-regressions-story-forms.test.ts` 已有独立行为用例 | 文件跨视图、引用和历史、精确 source/revision、Story/World/Effector 真实文件写入和采用语义 | 文件历史是旧 Story 恢复树，或旧持久化可直接删 |
| `.test-artifacts/current-neo-settings-result.json` + `neo-settings-summary.json` | 实际 Edge 三配置编辑、未采用工作副本独立修改、历史只读；Vitest 5 tests。可复用的作者输入守卫和回执模式 | 其他工具自动拥有了全部未受理输入保护 |
| `authoring-current-format.test.ts`、`authoring-legacy-writes.test.ts` | 历史协议自身的现存约束；不支持的旧 envelope 原文保存、文件接管阻止旧 writer | 本轮仍须兼容旧格式；今后不删这些历史约束也不能证明当前职责 |
| `.test-artifacts/neo-story-pending-audit-result.json` （本轮独立 Edge） | r0 Story 非法数字未写入，关闭无确认、重开未受理的文本消失（0 pageerrors） | 已保存文件有丢失；所有类型临时输入都存在同样缺口 |

## 5. 下一轮建议（先保护当前，后退休旧协议）

1. **先定义当前输入的归属与离开原子边界**。统一清点 Story/Entry、World、实体、配置、文件工具的“已受理修订”“未受理输入”“仅 UI 视图”三类状态；明确离开/关闭、切换实例、历史查看和页面卸载分别要保存、等待、拒绝还是经确认放弃。已有工作副本 `fieldInputs` 继续复用，不新增整份 Shadow JSON；无合法声明的纯临时输入可由实例保存原文或者关闭时明确拒绝，不能静默丢失。组字先完成/拒绝离开。重点为 Story 实例补 `localInput` 真实检测，避免先改旧方法。
2. **以当下 file-only 模式作独立回归**：各页面有效字段、数字非法/必填为空、选项半成品、异步保存失败/冲突、同包其他实例改写、关闭取消与明确放弃、页签切换前后和重开。测试区分接受进文件但未 durable 与从未受理的输入。保留历史只读及恢复，原件及新的输入不混合。确认现行 Story 回执 ownership 不依赖旧持久化。
3. **再分开纯旧恢复路由**：`runtime-draft` 的独立注册、旧恢复树、旧浮动 Runtime fallback、Story 非作者文件分支，逐条核对没有现行消费者；旧协议 loader/writer、旧键操作应最后裁定退出。保留源码或逐模块移出都必须基于实际替代，不能把函数变空、移除调用或清空 pending/suspended 伪装完成。
4. **最后核对正式启动与存储**：空环境和预置两个旧 key 均能启动文件编辑，旧 key 未读取、未覆盖、未删除；当前工作文件/历史可恢复，未采用包和运行 Registry 继续隔离。每个删除都列明其原消费者及证明替代的测试。

本轮不修改生产文件，不执行任何旧存储删除，不宣布 1222 完成。以上为后续裁定与分拆建议。
