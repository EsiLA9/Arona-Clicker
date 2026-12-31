# 1339 · 大型模块、修改面与测试约束证据

调查修订：`86c97e74`；正式 NEO 退役基准 `ece7e857`。两者之间主产品相关变动仅 1330–1332；86c97e74 的原型并行提交不在调查范围。本文是源码、历史与已有测试断言的静态阅读，不声称重新跑过测试，也不改变产品、验收标准或架构阈值。

## 1. 文件大在哪里，真的一起改吗？

计数方法：`git log -n 300 --format=%H --name-only -- src/ tests/`；用每个完整提交 SHA 分组、路径去重，计某两文件同一提交被修改的次数，不是代码耦合的因果证明。此样本从 `4edcb843` 到 `8b417b8d`，包含一批原先重构阶段，不等同于未来频率。另抽最近 100 个触及相同路径的提交（`96a80a4b..8b417b8d`）检验趋势。

| 模块 | 300 提交中 / 最近 100 | 300 提交中高频共同变更的具体路径 | 判断 |
| --- | ---: | --- | --- |
| `src/ui/controller/controller.ts` | 76 / 10 | game-page-renderers 23、controller-events 22、controller-actions-topbar 18、controller-modals 14、Story controller 13、selector-page 13 | 主要是游戏外壳/组合入口，不能拿次数直接判定作者业务重复。 |
| `src/ui/story-editor/controller.ts` | 39 / 12 | entity-workbench 14、UIController 13、document-projection/document-session/application 各 12 | Story 业务与公共文档建立仍共同改变较多，优先查具体跨边界职责。 |
| `src/ui/workspace/editor-workbench.ts` | 19 / 10 | entity-workbench 11、application 10、workbench-view 8、Story controller 8、editor-workspace 7 | 通用生命周期与实际入口接入本来会同时改；更重要是是否每页独立决定同一种离开规则。 |
| `src/data-services/datapack/working-copy.ts` | 3 / 0 | working-definitions 3，working-copy-contract、working-source、entity-document 各 2 | 大且相对稳定，近 100 无改动；没有支持为了行数机械迁移事务所有权的证据。 |

300 提交中 UIController 与 Workbench 共改 7 次、与 Story controller 共改 13 次，与 working-copy 共改 0；Story controller 与 Workbench 共改 8，Workbench 与 working-copy 共改 1。近期密度更低：最近 100 次中 UIController 与 Workbench 共改 1，Story controller 与 Workbench 共改 3。共同变更多是阶段性架构施工；后续业务新增字段若不必碰这些中心模块才是更有用的观察指标。以 `git diff --numstat ece7e857..86c97e74 -- <四个路径>` 对比，只有 UIController 1 增 19 删（1330），其余三者不变。架构报告约 1553、2322、1070、1001 行，不是问题评分。

### 热点职责与建议

| 热点 | 实际状态所有者与消费者 | 风险/对照/反证 | 裁定建议与验证方法 |
| --- | --- | --- | --- |
| UIController | `controller.ts:162–551` 创建外壳、AppearanceRuntime、WorkspaceColumnHost、页面 owner，传递窄操作；`panelState`、`started`、Modal、toast、已接受的玩家位置、NextPageHost 持有应用排程与挂载状态。约 684 行构造 Runtime UI Host，约 691 行构造 EditorApplication；page hide 约 621 行准备 Story transition 与工作文件 flush。 | 1330 以前残留 captureRuntimeForm/旧 PanelState，已经退出；构造函数调用多并不说明写入数据分散。普通实体字段的数据写入在 entity-workbench/working-members，不需修改 UIController。反证：最近 100 内与 working-copy 共改 0。 | **保留组合根**。以后加页面/工具若增改只转发同一端口且没有协调意义，再删重复 facade；不另设全局万能 context，不以减少行数为验收。检查真实挂载、卸载、失败导航不丢原状态、独立工具冷启。 |
| StoryEditorController | `story-editor/controller.ts:127–238` 已有 StoryDocumentProjection、StoryDirectoryTools、StoryEntryActions、StoryIdentityActions、StoryAuthoringFields、StoryDocumentSession、Property/FlagInspector、StoryPreviewSession；`viewAnchors`、`regionBindings`、selectedNode/insertion/inspector、Story 私有演出交互与命令绑定仍归 Story。约 691 行 mutateWorkingNode、723 行 editWorkingNodeOrder、777 行 commitWorkingNodeInsertion、1603 行 openNodeIdPrompt；命令构造实际已采用 working-node-commands 的 planWorkingNode*。 | 结果不是“全业务都塞在一个 controller”。具体仍有 8 处 `void copies.flush(...).catch(...toast...)`（约 517、683、709、750、787、1590、1633、2153），例如改节点 ID 后立即同步本页视图并异步发全局错误。DocumentSession.changeWorkingDefinitions（190）先校验采用/写权，再记录 owner 的 workingSaveSession action；所以直接 flush **没有另建存储队列**，可能的问题是迟到错误反馈脱离原活动实例，并非数据丢失已被证明。普通 Entity/World 使用 AuthorViewSave owner lease；Story 自身 saveWorkingDocument/workingClosePlan 也已有 lease。 | **局部核实并择取已有观察服务**。先测试 A 节点变更已接受→A 关闭/切换 B→旧 A 持久化失败，对比 Entity/World；应能在 A 重开看到待重试而不将 B 误标，允许全局提示但需标明确切源。若证据成立，集中处理 Story 接受后状态/提示观察，不另建提交器、不改变演出操作；保留 Story node insertion/choice 局部 ID 与选中语义。 |
| EditorWorkbench | `editor-workbench.ts:203–263` 持有 browseInstances、explorer、近期记录、Provider/Tool/Explorer 注册、版本选择/代数/过渡意图；switchView/transition（297/371）统一准备、挂载、提交、失败回滚；projectActive/authorFileView/changeActiveFileVersion（545/556/698）统一历史只读与见证；实际 provider 在 documents.ts、entity-workbench 等各自提供业务 UI。 | 一处合理的导航协调。如果拆成多对象各自有 activeId、intentGeneration、版本 selection，会让原子切换更脆弱。仍有明确的 raw file version（fileVersionSelection）与 declaration（AuthorDeclarationControls & content session）两个版本路径；源/文件粒度不同，不等于重复。历史引用不能跳当前这一职责已经在 1332 核实。 | **保留统一 owner**。若后续要简化只抽纯投影/描述函数或已无依赖入口；不把 switchView/transition 事务拆散。验证失败挂载、迟到读取、未确认输入拒绝、保留活动标签及历史来源。 |
| PackWorkingCopies | `working-copy.ts:234–247` 持有 copies、author queue、undo/redo、working listeners、持久化监听、author transaction、pendingHistory。writeFrom/write（720/726）、replace（856）接受工作修订；AuthorSaveQueue 处理确切票据；reconcileAuthorView（545）显式冲突裁定；moveHistory（819）、restoreAuthorBytes（431）与 write 协调；文件连续性函数、delta 等辅助实现同一事实来源。 | 旧无作者根的 copies/persisted/writes/flushTimers 分支仍存在（replace、flush、create），但是运行产品 `ui/main.ts:156` 退役旧 authoring，IndexedDbPackSnapshotStore.openGameLibrary(true,true)，loadWorkingCopies（617）在 retired 返回空、saveWorkingCopy（622）拒绝；Runtime.openPackWorkingCopy（1706）也阻止旧入口。它可能仍是测试/独立临时工具支持，不足以判定现行有两条生产保存管线。实际作者保存由 AuthorSaveQueue 管理，AuthorViewSave 仅投影观察，不是另一份队列。 | **保留文件唯一 owner**。可以独立审查旧 non-author 模式实际支持范围与测试用途，不在本轮清理。若后续有明确授权，先替换有效测试使用正式 openAuthoringWorkingView，再将无现行消费者的旧分支移出生产。不改变历史文件读取、冲突选择、事务恢复和撤销；禁止空操作式 save。 |

架构提示：`scripts/architecture/ratchet.mjs:60–83` 对静态值循环、未批准层边界、未解析本地 import 报硬错误；混合 SCC 与 ≥1000 行仅 review。沿 1332 已执行的同一基线及最终检查，混合提示为 Navi、area-map-layers/workspace、affector/effect/timed-affector、neo-reference/neo-relations、neo-area-map-inspector/neo-area-map 五组。Navi 反向仅类型 import，保留原因见 1332；其他组无需在本任务用类型循环置换证明业务重复。未重新运行架构命令。本专题不能通过提高阈值、屏蔽警告或搬代码消警。

## 2. 三类常见修改的真实影响范围

| 场景 | 现行链路与最小预期修改面 | 历史实际例证、风险及反证 |
| --- | --- | --- |
| 普通新可选字段，如 Item 的备用图标、资源 order | `neo-entity-pages.ts` 的 specs/field、scalarKind/Value、writeNeoMember（128–134）→ `working-members.ts` changeWorkingMember/changeWorkingResourceMember → `working-definitions.ts` 接受具体成员变更。未完成输入由 setEntityInput + saveNeoEntityPending 重定位同一声明校验，已有普通 renderer。若新增实际 schema 字段，最小通常为契约/schema 同步 + 对应 data validator/policy + 一个 specs 项 + 行为回归；不是每个 controller、每个页面分别添加 save。 | `39699bf8` 建设 generic member/page 共 18 文件（多项功能，不能当作单字段成本），`41dfcde2` 收束专业 local input 时 12 文件；当前可选字段的已存在/不存在、0/false、清除由 working-members.test.ts（32、126）验证；neo-entity-member-page.test.ts 真实 Item 入/离焦、保留失败文本、Tag Navi 清除、Resource order=0。反例：Pic/Enhancement 专用页继续使用 entity-document 的 saveEntity 手动可编辑字段白名单及 unset；通用字段走 saveNeoEntityPending，所以给 Pic/Enhancement 新可选成员可能需要同时查 renderer、白名单、转换、校验，而不是直接给所有实体共享一个反射表单。后续先统一可选/清除规则、分清例外合法性，不改变图片字节、嵌套强化业务操作。 |
| 新关系选择，例如从 Story/IAS 选择引用 | `shared/navi.ts` renderNavi/bindNavi → `navi-directory.ts` 复用实际树，Provider 提供 rows/save/browse；`author-semantic-reference.ts` 和 workbench authorFileView 提供精确来源、修订与历史只读门禁。添加一个引用通常仅页面字段定义、候选来源/类型映射以及有必要的新关系索引契约，复用现有选择和提交见证；估算 2–4 个实际实现入口加对应测试/契约（条件、跨包引用仍需另查）。 | `a946e3e5` 是跨消费者收束的真实提交（25 文件，包括 7 测试、18 生产，既含引用又含值表达式，不能视为单项模板改造）。表明服务存在不等于消费者都已经接通。现有 1332 修复了原字段被换掉的异步筛选与 browse 门禁；`neo-navi-witness.test.ts` 证明目标源见证变化拒绝，`author-file-version-selection.test.ts` 历史缺同版索引拒绝。无需为消类型循环另建目录控件。 |
| 修改保存冲突提示 | `author-view-save.ts` readAuthorViewSaveState / authorViewSaveLabel（158/168）提供 saving/checking/saved/failed/conflict/fenced；`author-save-conflicts.ts` authorConflictControls + bindAuthorConflictControls 一处构造核对、采用已保存、保留我的输入/稍后。消费者 entity-workbench（普通和 Pic/Enh 两支）、neo-world-document + world-browser-bindings、story-editor/document-projection、pack-working-files。纯提示通常 1 组件或 label 文件 + 提示/互动测试；如果改变业务冲突裁决则另涉及 reconcileAuthorView 与 AuthorSaveQueue、存储、跨窗口回归。 | `f61563c6` 实际实现显式冲突选择共 15 文件（包含数据层/Runtime 以及 UI），working-copy 内容净减少；不是提示文字也不是“每个 NEO 页面重复决定冲突”。风险在部分消费者原位易用性和提示/挂载时机，而不是独立实现整份事务：普通实体、IAS、Story 用不同位置展示相同控制，也有 Story node 的直接 flush 全局错误。需考察错误是否绑定本实例，以及保留本地与重新读取真实文件在权限变动后是否拒绝。 |

## 3. 测试保护什么，而什么只是历史实现形状？

| 既有测试与真实断言 | 裁定 | 推荐替代/保留行为 |
| --- | --- | --- |
| `author-view-save.test.ts` 真实 fake-indexeddb：r2 写盘等待/失败与 r3 同时输入、取消 observer 后同一票据重新观察、失败显式重试、丢失响应只核对票据。内部 `view.save(r2,...)` 返回同一 Promise、`noticed` 精确序列属于当前实现形状，但“一次存储调用、r3 不被 r2 回写覆盖、旧活动页不收到 r2 状态”是实义。 | **保留核心**，若未来简化 observer 只允许放宽相同 Promise 对象身份、无害重复通知等具体实现，不以删掉次数/最终状态断言通过。 | 按每个 revision/record 观察、最终持久化内容、无旧 A 错误覆盖 B、失败/成功/未知回执的可重试表现；保留 exactly-once 存储与冲突语义。 |
| `author-action-receipt.test.ts` 对保存头移动、record replaced、两窗口冲突、恢复失败输入 raw '-' 等断言；`author-save-conflict-choice.test.ts` 对整份替换、未完成输入、manifest 替换危害、取消不调用持久化和第二次核对的新 head 选择断言。 | **必须保留**。DOM 选择器是交互测试抓真实按钮的手段，不是要求所有页面结构永不变；警示文字可调整但意思不能减损。 | 若美学修改将按钮位置/类变更，同步测试用语义入口而不删除“取消零写入”“第二次确认”“同一工作副本未提交坏输入”等。 |
| `neo-navi.test.ts` 展开树时 retained DOM 控件引用相同（82），`editor-explorer-structure.test.ts` 1000 placements 搜索/行/scroll owner 保持挂载；neo-navi-witness/author-file-version-selection 检查主键同 ID 但修订失效、历史缺准确同版索引时不导航。 | DOM 身份不是一概过严：树滚动与焦点稳定、拒绝迟到操作与历史安全是用户明确要求。单纯 .nv-xxx CSS 类/行包装可改，但需保留相同体验证据。 | 新控件替换若产生合理 DOM 更新，验证焦点、滚动锚点、行选择和展开不丢、点击一次只确认一次，旧源候选不写入或跳转。 |
| **退役后仍只靠测试存在的 Runtime 草稿工具**：`git grep -n -E 'runtime-editor/(index|form|state|pack-export|collection-prototypes|collections)' -- src tests` 与同文件夹内部实际导入追查发现，createRuntimeDatapackEditorState、snapshotRuntimeEditor、compileRuntimeEditorPack、writeRuntimeEditorPack 的活动消费者仅 authoring-legacy-writes、leaf-editor-inputs、entity-files 测试；没有产品入口。1330 已删除 actions/host/form-drafts 面板生产/收集；这不是应恢复旧 Runtime panel 的理由。 | **候选小清理而非本轮执行**。旧草稿零访问测试仍是重要用户数据保护；旧快照 clone 独立性测试纯测退役实现，不应阻止删除死代码；旧导出测试仍保护“所有声明、未知表/资源及精确字节”意图，但不证明正式导出使用旧实现。 | authoring-legacy-writes 改用静态旧协议 fixture 并保留 Storage spy、不可打开旧源、旧原件零改动、Registry/工作副本保护；leaf-editor-inputs 删除旧 snapshot 专属子测试（同文件 syncEditorThemeControls 的实际消费者为 controller-theme 与 appearance-runtime，必须保留）；entity-files 的 runtime-draft export 测试迁移至 Runtime.exportAuthorArchive（1161，包管理 data export 的真实消费者）验证含 NPC 宣告、原 IMG 字节、缺资源拒绝。然后才核对 state/pack-export 等无主代码实际是否可删，不整目录删除（working-*、world-browser、dsl-editors 等现役消费者存在），不动浏览器/磁盘中的旧原文。 |

## 4. 顺序、代价与未验证项

- 优先查真实写入/权限/生命周期问题；Story 直接 flush 反馈只能作为有证据的候选，先用旧文档/新文档的迟到错误用例证明影响。
- 次选清退测试人为维持的退役工具（只删除源码并迁移行为测试，严格区分个人资料的旧协议存储。不需要为了早期 preview clone 测试维持架构）。
- 拒绝按行数拆分 Workbench/PackWorkingCopies，因为它们管理原子事务/会话身份。现有历史数据、失败时恢复、撤销、跨来源权限与精确保存回执不能拆散。合并两种 provider 的业务命令也必须证明它们是相同行为。
- 估算修改面为静态预期，不是施工排期；未重新测性能、现行产品浏览器真机或全量回归。没有证明所有 direct flush 的错误消息必然跨文档污染，无法确认每个非正式工作副本测试是否能立即迁移。若另获施工授权，先在相关 1333–1338 的跨层证据中核对所有真实消费者，再以 `npm test -- <相关文件> --maxWorkers=1`、类型/Schema（若成员声明变化）与架构检查验收。
