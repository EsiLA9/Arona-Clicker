# 1257 · 旧编辑器与旧作者协议退役清单

调查快照：`821ee136`（1255 冷样式及 1256 前后证据已记录）。本清单是**退役前调查**，不是删除授权、不是 1262 核签。当前产品文件、旧作者原件、浏览器旧键、IndexedDB 旧记录均未修改。此前 1222 审批拒绝的是可能连带破坏现行保存的方案；不原样重试、不改道执行、不借清空待处理状态或空实现伪装完成。

以下分类：

- **仅旧候选**：真实作用属于将要取消的旧 UI/旧协议；仍可能有调用者或经典可见入口，必须等 1262 放行和具体授权，按 1263–1267 顺序逐项退出。
- **共用（保留）**：现有新页面、当前作者工作协议、玩家功能或数据保护的实际依赖。不能进入可删名单。
- **未裁清（阻止删除）**：运行消费者、替代能力或入口可达性尚需 1258–1261 证据；只处理明确不需要的分支，不以目录、名称、测试通过率判断。

## 1. 1263：旧草稿协议与现行文件保存

| 对象 / 符号（相对 src） | 现有消费者、替代及判定 | 关联证据与限制 |
| --- | --- | --- |
| `ui/utilities/legacy-authoring.ts` 两个旧键常量、`discardLegacyAuthoringDrafts` | 旧 `ui/story-editor/persistence.ts` 与 `ui/runtime-editor/persistence.ts` 读取常量。查得 discard 函数只有测试调用。**仅旧候选**；未来退出代码本身不等于删除用户键，绝不调用 discard 来证明退役。 | `author-pack-indexeddb.test.ts` 旧键隔离断言，1249 sentinel 对照仍须保留。 |
| `ui/story-editor/persistence.ts` 的 `StoryDraftPersistence.load/save`、旧 envelope | `document-session.ts:371–379` 的 `persist/loadDraftPersistence` 依 `legacyRetired` 决定是否调用；正式入口不读写旧键。旧直接构建测试仍真实运行。**仅旧候选**；先将旧 UI 仍依 bool 的决策隔离。 | `authoring-current-format.test.ts`、旧草稿/恢复用例；`author-persistence-isolation.test.ts` 验证现行文件版。不能用 persist 恒真掩盖未受理候选。 |
| `StoryDocumentSession.save/prepareTransition`、控制器 leave/dispose/pagehide | 1246 已拆出 `prepareTransition()`，现行 `inlineText.finish()`、组字拒绝、访问/滚动记录以及工作文档观察租约释放真实在用；旧 `save()` 仍被 `controller.ts:217,1167,2288,2476` 等调用。**共用/分支未裁清**，仅退出旧持久分支；绝不整函数删除或置空。 | `neo-story-pending-input.test.ts`、`author-story-view-save.test.ts`、1249 双隔离 profile。 |
| `ui/runtime-editor/persistence.ts` 的 `RuntimeEditorDraftPersistence`、debounce/schedule/flush/loadError；`runtime-editor/host.ts` 恢复/挂起草稿 | host 创建旧持久实例，`restoreDraft()` 仍由 controller.mount 调用，退休模式返回空；actions 的 `scheduleRuntimeEditorDraft/flushRuntimeEditorDraft` 排除真实文件 owner；pagehide/hidden/destroy 仍各有 legacy 条件。**仅旧候选**，先解开所有真实引用，不删除 host 中仍有消费者的职责。 | `authoring-current-format.test.ts`、`runtime-editor-bindings.test.ts`；1249 现行工作副本在同包双实例及失败回执下独立。 |
| `ui/controller/controller.ts` 的 pagehide/visibility/beforeunload、`openPackRecordEditor`、`preserveRuntimeDraftBeforeWorkingCopy` | 1248 已将现行 `workingCopies.freeze`、浏览器未受理输入保护及旧 flush 分离，实际正式 route 优先作者文件；fallback `openRuntimeEditingPack` 仍能在非正式构建下触发。**共用/分支未裁清**；仅可去掉经查证旧 flush/fallback，不能取消当前队列、浏览器防离场、工作台关闭或游戏存档。 | 现行失败窗口/重新打开/撤销与 beforeunload 证据，正式冷启动尚须1261。 |
| `ui/workspace/pack-working-files.ts:20–74` 的旧建立 ZIP/生成副本 fallback | `openPackWorkingFiles/openPackWorkingFile/openAuthoringWorkingView` 是正式包库工作文件工具的真实入口，当前作者源先走文件存储；仅 `legacyAuthoringRetired` false 下的旧生成分支才使用 `openPackWorkingCopy` 及旧 Runtime 草稿保护。**共用（保留整体工具）；旧 fallback 仅旧候选**。 | 1251 底栏打开实际原文件、1249、`author-integrated-buttons.test.ts`。禁止把整个文件或通用 ZIP 导入/导出删掉。 |
| `data-services/datapack/pack-storage.ts` 的 `work:` 旧记录、`loadWorkingCopies/saveWorkingCopy`、旧 IDB 升级条件；`runtime.ts` 的 `retireLegacyAuthoring/fileOnlyAuthoring`、`runtime-ui-host.ts` / `package-library.ts` 相应 gate | 正式 `main.ts:156` 先 retire，再 attach 当前 adoption storage，`openGameLibrary` 用 adoptionEnabled，绝不走旧 work: 清除分支。**未裁清/共用**：文件型作者存储、包库、游戏 adoption/存档与兼容入口同模块，另有非正式测试构建和旧读写。只列旧分支边界，不将 storage 文件、对象仓库、schema 升级或 flag 整体列可删。 | 1242 consumer-inventory，1249 对旧 localStorage 调用为零不等于 IDB 所有旧记录可以清理；`author-pack-indexeddb.test.ts`、当前 author/db 测试保护。 |

明确保留：`PackWorkingCopies` 受理→队列→保存票据，`AuthorViewSave`、`StoryWorkingDocumentSaveSession`、`workingClosePlan`、精确来源/修订历史、工作文件/诊断/冲突比对。旧协议不可依成功 bool 冒充工作文件的 saved；卸载的异步 freeze 是尝试，不保证系统终止后落盘。

## 2. 1265：模式开关、白名单、偏好

| 对象 | 当前真实消费者与替代 | 判定 |
| --- | --- | --- |
| `ui/workspace/editor-workspace.ts` `EditorLayoutState.neo`、`defaults().neo=false`、`setNeo`、`applyRecord(record.neo)`、Ribbon NEO 按钮/切换 binding | 当前实际按此决定 NEO/Classic 列；单一正式 provider 后无需视觉模式分支。现阶段经典仍可从可见开关访问，不能提前删。 | **仅旧候选（1264核签后）** |
| `editor-workbench.ts:555+` `supportsNeo/projectActive` 空列与跳过 binding，工具接口 `supportsNeo`，注册 provider 白名单 | pack-management/world/story/工具映射共同消费；无匹配会显示“此声明尚未接入 NEO”，`bindActiveTool` 跳过；NEO 业务由各真实 provider 自己投影。逐个确认所有可见工具/未知/恢复/未就绪来源都有合理结果后，才退出白名单和跳过分支。 | **仅旧候选/未裁清**；不能把 pending/unavailable provider 本身删掉。 |
| `editor-workspace.ts` `acprogram.editor-layout.v1`、`acprogram.resume-advanced-editor`、`acprogram.editor-view-preferences.v1`；`editor-workbench.ts` `arona-clicker.workbench-descriptions` | layout 同键仍含栏宽、Ribbon、视图、会话；view choices 仍服务 Pic 背景、Map 右栏、Story/Entry、包中心范围；会话描述支撑真实浏览实例启动恢复。只忽略旧 neo 偏好，不删除整个键或清 localStorage。 | **共用（保留）** |
| `EditorWorkspaceMode` classic/advanced、`EditorWorkspaceView`、`setMode/setView`、`editor-workbench.ts` 的 Ribbon choices | 当前产品默认 advanced，旧 view preset 不再读取，却有导航、工具布局、开发夹具调用；不能因移除 neo 就一并删除布局记忆。 | **未裁清**，1264/1265 逐实际消费者 |
| `application.ts:397` `storyDirectories && !editorLayout.state.neo`、Story controller/document-projection 各 mode guard、entity-workbench Classic/NEO 分支 | 部分是纯旧投影选择，部分守卫还负责 source/active ownership/历史/组字。单一模式后应保留实际生命周期条件。 | **未裁清**；不能机械全仓将 `state.neo` 改为 true 并删除 if。 |

禁止把玩家 Next 渲染偏好、包库 classic/development 目录分类、菜单 Ribbon 密度、三栏记忆和开发地图/预览混成旧编辑器开关。关联测试：`workbench-registration.test.ts`、`editor-workbench-host.test.ts`、`neo-world-host.test.ts`、`neo-entry.test.ts`、`neo-enhancement-host.test.ts`、各测试 `setNeo(true/false)` 设定；仅旧切换断言可退出，真实源隔离、生命周期、文件编辑与权限制约应改为正式路径下的断言。

## 3. 1266：Runtime 旧投影、恢复和仍共用能力

| 对象 | 实际调用与替代关系 | 判定 |
| --- | --- | --- |
| `runtime-editor/actions.ts` `openRuntimeEditorLauncher/openRuntimeEditorPanel/openRuntimeEditingPack/syncRuntimeEditorPanel`、`action-bindings.ts`、`launcher.ts`、`view.ts` 旧 launcher/form/browser/Codex panel、`apply-actions.ts/collection-actions.ts/form-drafts.ts` | controller 仍注册 `bindRuntimeDatapackEditorActions/syncRuntimeEditorCreateActions`，旧 Runtime panel 的创建/编辑/授权、旧草稿恢复或 non-file fallback 都会触及它。正式替代为作者包管理、NEO IAS、通用实体专业页、当前工作副本保存/校验/发行。 | **仅旧候选，仍需1258验证每个可见入口及 Codex 是否仅旧 panel**。 |
| `runtime-editor/recovery-tree.ts`、`actions.ts` `runtimeEditorRecoveryItems/prepareRuntimeEditorRecovery/openRuntimeEditorRecovery`、`documents.ts:154` 的 `runtime-draft` provider、`world-browser.ts:319` 恢复跳转 | 正式 mode 的 recovery items 明确返空；注册仍在，路由是恢复到真实 World 实例的转接（project undefined），实际删除不能留下空 provider。 | **仅旧候选**，此前拒绝范围；需要核签及正常审批后移除链路，不删当前恢复/维护。 |
| `runtime-editor/state.ts` `RuntimeDatapackEditorState/runtimeEditorHasUnsavedChanges` | 游戏侧 `pages/datapack.ts:64` 真正 hasUnsavedPack 端口（包移除保护）；`workspace/panel-state.ts` 类型，controller 旧编辑器状态。正式路径有独立 `packHasLocalInput/readPackWorkStates`，必须确认当前安全保护保留。 | **未裁清**；清退旧 state 时迁移真实消费者，不删游戏数据包页。 |
| `runtime-editor/pack-export.ts` `compileRuntimeEditorPack/writeRuntimeEditorPack` | 当前源码直接消费者只有旧 actions 导出；正式作者包发行走 `package-library`、exportAuthorArchive、统一实体文件及版本发行。 | **仅旧候选**，但 `entity-files.test.ts` 保护实体路径/资产的真实语义，应提取至现行发行测试而不是一起废掉。 |
| `runtime-editor/form.ts/collections.ts`、`definition-descriptor/diagnostics/sections/reference-options`、`dsl-editors.ts` | World 旧/现行公用的标签、字段、组合工具；`working-list-controls`、`neo-world-service-rows`、`neo-value-expression`、`neo-cultivate-curve` 直接依赖 `dsl-editors` 的 EFFECT_OP_LABELS / MAX_VALUE_EXPRESSION_DEPTH / valueExpressionWithinLimit。 | **共用/部分未裁清**。应先细化纯元数据/校验与旧 renderer 归属，不能整文件删。 |
| `runtime-editor/create-world-*-edits.ts`、`world-browser*/world-edit-*/world-authoring-source.ts`、`neo-world-*.ts`、`working-area/spot-*/world-reveal.ts` | 文件型 World 的精确来源、现行作者命令、支付/功能/揭示和共同组件；是真实 NEO 消费者。 | **共用（全部保留现行职责）** |
| `runtime-editor/codex/`、`codex-details/` 与 `css/codex.css` | 旧面板 view 调用 Codex parts；玩家 Collection 另有正式 `surface-styles.collection` 加载 `css/codex.css`。目录中可否有跨用资源需具体入口核对。 | **未裁清**，不可根据 codex 名称整清。 |

重点测试：`runtime-editor-bindings/payment-actions.test.ts`、`r1-regressions-document-lifecycle.test.ts` 的旧恢复样本、`author-world-entity-sources.test.ts`、`r1-regressions-world-forms.test.ts`、1252 父子效果/支付提交、1254 世界主题、1255 冷加载、1256 真实跨专业页。后四类保留。

## 4. 1266：Story 旧页面与恢复

| 对象 | 当前真实依赖 | 判定 |
| --- | --- | --- |
| `story-editor/view.ts` 中 Classic 分列/表单分支、`authoring-fields/authoring-view` 的旧草稿写、`binding-inspector` 旧输入路径 | `document-projection.ts` 依据 NEO/Story/Entry/preview 分派；Classic 仍可由现有开关访问。实际另有 Story 节点、Entry 字段、条件、目录、演出预览共用。 | **未裁清**，仅逐函数/分支去掉无当前消费者的旧表单，不删完整 view/controller/authoring 文件。 |
| `story-editor/recovery-tree.ts`、`document-session.ts` 与 `controller.ts` 内 `draft:`、`parkedDrafts/suspendedDraftId`、旧恢复导入/复制/丢弃 | 正式文件型工作稿不是旧 envelope，但 StoryDraft 当前仍是渲染/试播、临时输入和节点编辑的数据模型；restoreRecord 仍接 `draft:`。 | **未裁清**。旧恢复路由可列候选，但不能清 parked/suspended、原作者文件或当前 StoryDraft/历史。具体逐路径复验；不能把内存投影误认为旧存储。 |
| `story-editor/directory-tools.ts`、`directory-management*`、`directory-reference-projection`、`documents.ts` storyDirectory provider | NEO 普通 `storyDirectories` 声明已接 entity-document，但 Story/Entry 当前目录查看、树管理、精确引用与历史仍有该 provider；Entry 实际“查看目录”是可见入口。 | **未裁清/共用**，1258 真实目录路由须核对；禁止因为 NEO 不采用旧路径而删除它。 |
| `story-editor/neo-collection.ts`、`structured-value.ts`、`property-options/condition-fields`、`reference-navi*` | Map inspector、Affector、Working List 直接导入 neo-collection；World 多种字段命令直接导入 structured-value；作者引用选择/关系仍真实使用。 | **共用（保留）**，后续若迁移模块路径须迁所有实际消费者。 |
| `document-session/projection/working-document-save-session/working-entry-commands/working-node-commands/working-*fields`；`preview-preparation/session/view`、`controller`、`node-clipboard`、`identity-actions` | 真实 Story、Entry 接受文件修订、行内输入、当前与历史、试播、节点复制/删除、关系/局部 Flag、作者文件保存失败回执。 | **共用（保留）**。只有已确定的旧模式和旧 envelope 分支可退出。 |

关联测试：`story-recovery-golden.test.ts`（区分旧草稿和当前演出恢复）、`story-editor-command-plans.test.ts`、`author-unadopted-source.test.ts`、`neo-story-pending-input.test.ts`、`neo-story-relations.test.ts`、`r1-regressions-entry-pool.test.ts` 与1249实机。不能依命名一次性移除 Story 测试；现行 Story 运行、Chat、演出条件与游戏进度/存档保护不在退役范围。

## 5. 1267：样式、动态入口、资源

| 对象 | 真实当前消费者及替代 | 判定 |
| --- | --- | --- |
| `ui/css/runtime-editor.css` 与 `runtime-editor/codex/codex.css`、`surface-styles.ts.runtime` | 动态 runtime 样式为旧 panel 入口加载；其中 selector/导入资产需在旧 UI 退役后逐条确认 Codex/玩家/共同工具是否仍用。 | **未裁清**，1267 才清理，不按文件名删除。 |
| `ui/css/story-editor.css` 私有 Classic 规则与 `surface-styles.story` | 现行 Story/Entry 编辑器仍直接加载；独立公共组件已于1255移入 `neo-document-shared.css`。Story 专属 chat/preview/composer、Entry 页、Flag、卡面渐变与现行对话仍在用。 | **共用/部分仅旧候选**，只删经验证未匹配的旧 selector。 |
| `css/editor-shared.css/editor-workspace.css/editor-directory.css/navi.css/neo-conditions.css/neo-document-shared.css` | 1255 共同组件生命周期，已静态就绪，World→Pic→Entry 和反序实际计算样式一致；私有 Story 仍 lazy，游戏退出不串色。 | **共用（保留）** |
| `css/game.css`、`story-nav.css`、`codex.css`、`next-*`、地图/游戏/演出/主题资源/内置 SVG | 游戏入口、玩家 Next、Story 卡、世界地图、图片、主题是当前可见功能；程序原资源非旧 UI 制品。 | **共用（保留）** |

1267 需独立冷开 Story/Entry/IAS/Pic/Map/播放器/玩家 Next，比对1255实机（`.test-artifacts/neo1255-cold-style-result.json`）、1256基线。验证CSS动态class、modal与退出后主题scope，不使用整文件导入作为依赖修复。

## 6. 保留的正式边界与下一步

- **1258**：逐查启动壳、树/搜索、引用与目录、恢复/未就绪、包管理/维护、诊断、工作文件、预览、版本、所有已接实体入口。确认被取消的旧入口与当前必须的入口，尤其旧 Runtime fallback、故事目录和 Codex 的真实可达性。
- **1259–1261**：独立复核 accepted/failed/checking、冲突、撤销、跨实例、当前工作文件、旧键隔离、正式 /game 冷启动与完整作者旅程。1249 两 profile 是实际控制器/真实存储的专项，但不是正式启动壳；1255/1256 是 NEO 页面及样式实机证据，不代替全部作者工作旅程。1260 区分过期实现断言与真实产品回归，保留测试保护的资源、引用、进度、文件、权限与失败原件。
- **1262**：以全部独立证据逐条核签清单，任何共用/未裁清对象继续挡住物理动作，不能把暂未复验解释为“已删除安全”。有阻塞先回准备组，不偷改旧协议。
- **1263–1269**：只有独立放行且获得另外操作授权后，依次按正常审批实施，单工作树、逐小单元精确 Git。任何审批阻塞保留原件停止相关动作；不清浏览器存储、不删用户工作文件、包库原件、存档、历史、当前未受理输入，不绕过授权；不推送。1268 仅替换真正旧格式/旧UI断言、保留实际行为，1269 全仓回归及人工验收前交接。

### 已有证据与未核实项

- 1249 `.test-artifacts/neo-isolation-proof-r6.log`、`neo-isolation-final.log`：现行保存/失败重试/撤销/冲突/冷重载，指定旧键访问零、哨兵不变。限制：非正式启动壳。
- 1251 真实 Entry/Init/强化普通和窄栏；1255 冷入口及公共绑定异常回归；1256 跨消费者阶段证据。旧存储、正式入口完整清单和集中退出后的回归不能用这些证据代替。
- 本项的新证据为上述当前静态源码/引用检查。未执行物理退役后的任何测试（尚不允许实施），未遍历全部旧 panel 可见路径，未断言全部 CSS 无消费者。所有上述“未裁清”项不在可删名单。

**结论：清单已建立；目前仍不放行物理退役。**
