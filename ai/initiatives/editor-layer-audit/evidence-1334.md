# 1334 · 正式采用、运行实例与编辑权限证据

调查于 main `86c97e74`，本专题基线维护修订 `8b417b8d`；之间仅 Afterclass 原型提交，不影响此处产品源码。静态源码与已有测试断言核对，未运行测试、未打开真实包库或启动游戏，未改产品代码。下文风险指可由代码链推导的缺口，不代表用户数据已受损。

## 1. 不是一种「已加载」状态

```text
包库（全部记录，记录 ID 与 Mod 名不同）
    ├── 包目录、选择草案、已保存候选 → 预检 / 正式采用
    └── 独立作者文件（记录 ID + epoch + head + 文件修订）
                                   │
                           正式采用成功
                                   ↓
        adoptedHead + formalEditorRecords ───→ NEO 权威范围（可读 / 可写）
                   │                            ├─ 当前作者工作稿、历史声明只读
                   │                            └─ 关系索引仅从正式记录构建
                   └── 冻结材料 + 运行 GameInstance / Registry / 玩家存档
                                   │
                            DEV / 试播：独立候选，不授予编辑权
```

| 样本（同一时点） | 包管理看见 | 编辑器作者目录/索引 | 新建或修改作者稿 | 玩家 Registry |
| --- | --- | --- | --- | --- |
| A：正式采用的编辑态 scope@1 | 是 | 是，本次编辑的权威是当前工作修订 | 是，需精确记录、可写状态、工作副本与文件证据 | 正式采用时构建的版本，编辑稿不会自动替换 |
| B：同 Mod scope@2，库内但未采用 | 是，可选候选、显示版本、发行已有保存材料 | 否；即使同 ID 内容、曾经编辑过，也不是 A 的来源 | 不得新开/接受新的编辑行为；已受理的旧票据可结算 | 否 |
| C：另一 Mod，已改变启用草案但未成功采用 | 是 | 否；预检仅检查候选 | 否 | 否 |
| D：正式采用的普通态依赖（如 Base） | 是 | 是，固定声明用于引用，非可写作者根 | 否 | 是 |

**证据**：`src/arona-clicker/runtime/runtime.ts` 的 `getEditorPackSources`（约 2240）仅枚举 `formalEditorRecords`，并要求每个记录仍存在且 epoch 相同。不完整正式向量直接返回空，不找同 Mod 候补。记录本身是成功采用时的快照，编辑态、名称、digest 读取当前同记录的目录信息；故事、入口清单来自采用记录。不能把当前作者文件版本和玩家运行版本等同。UI `workspace/runtime-pack-source.ts` 的 `editorPackSources` 优先使用正式端口；仅嵌入测试的无该端口场景回退到非临时运行向量（不扫描库）。`authorPackAvailable` / `runtimePackAvailable` 再检查操作阻塞及目标记录。`editor-application/author-sources.ts` 的 `prepareAuthoringSources`、`worldAuthoringSources` 只加载正式编辑态并从正式普通态生成固定 ProjectRead；`createAuthoringProjectIndex(...,{selectedIds:scope})` 收束搜索范围。

## 2. 入口、权威与拒绝时机

| 入口和消费者 | 准入 / 时间证据 | 拒绝与归属 |
| --- | --- | --- |
| 包管理：Runtime `getPackCatalog`、`readPackWorkStates`、`getPackCombinations`，NEO `editor-datapack-management.ts` | 明确为全部包库元数据、启用草案、运行/最后采用对照；读取指定记录保存状态 | 正常全库可见，不等于作者编辑权；管理页「编辑文件」「整理与检查」已用 `authorPackAvailable` 判断，B/C 显示先正式采用 |
| 作者打开：`UIController.openPackRecordEditor` → `openPackWorkingFiles` / `WorkbenchAuthorSources.prepareAuthoringSources` → Runtime `openAuthoringWorkingView` (1777) | UI 当前页面/会话，Runtime `getEditorPackSources` 精确记录 editing、未阻塞、运行修订相同；读取前后及 PackWorkingCopies.attachAuthorPreview 的异步解析后再验记录对象与当前请求 | 拒绝未采用/只读、失效请求；作者副本 attach 后有 recordEpoch、sessionId。D 可作固定索引，但不能 attach 可写作者文件 |
| 引用及改名诊断：`openWorkingContentQuery` (1751)，实际由 `author-diagnostic-review.ts`、`story-editor/identity-actions.ts`、`workspace/pic-identity.ts` 消费 | `authorSelection` 先确保完整正式向量及重命名目标可写；focus 不允许超范围；忽略传入的配置草案；固定 record 与 copy 对象，延迟 pin 后交 WorkingContentQueries.publish 检查 generation/current | 过期 report 返回 stale/unavailable；索引不使用 B/C，不将缺失原件替换为相近版本；D 的反向引用可阻止改名 |
| 普通实体 / Story / IAS 引用 | `workspace/entity-document.entityRows`、`story-editor/entry-actions.linkedStoryRows` 根据正式记录或 index 取 declaration；Navi rows/见证核对源、路径、occurrence、revision；1332 已增加旧字段失效门禁 | 拒绝同 ID 其他包或过期见证；普通实体 fallback 也限正式记录，已有可编辑副本缺失目标不可悄悄取 Registry（`neo-world-document.resolve`） |
| 文件写入：runtime-ui-host `requireEditorWrite` 包裹 `write/writeFrom/undo/redo` | 未处于写保护、正式记录 editing；`PackWorkingCopies.writeFrom` 再核对 copy 身份，write 核对 revision、路径、事务冲突；底层通过该 author session/queue 及 `PackageLibrary.saveAuthorFileAction` 提交 | 新写入拒绝非正式 B/C、只读 D；已接受的动作保留原记录和回执，不因 A→B 而丢弃。文件库则按记录 epoch、head、文件 revision、batch 保护所有者，而不是按全局采用向量保护所有库操作 |
| 作者版本：`createAuthorContentSession(true)`、`getAuthorContentSession`；历史原文 `readAuthorEditorFileVersion`、`makeAuthorEditorFileVersionCurrent` | owner 由正式 mod→record 定位；validOwner 要求正式记录和 epoch；读 baseline 后比对 generation/version；替换须当前 copy、路径、来源以及用户当前操作；`restoreAuthorEditorFile` 另有 editing guard | 历史读取不等于写入；不允许原记录被替换后按同名查历史。工作区选择不是采用材料本身 |
| 试播：`createWorkingStoryAuthoringPreview` (2780) → `working-story-preview-preparation.ts` → `runtime-game-instance.previewStoryWithContent` → `services/story/isolated-story-preview.ts` | editing 正式记录；准备租约捕获 active owner、running revision、preparationSerial、配置已接受修订、根记录与依赖、working copy、历史选择；读取后、构建后、准备凭据发布后检查 lease | 过期候选 close；独立 `new GameInstance()`，不替换正式 Registry/进度。未受理输入仍保留，试播著有说明；可能更新「上次可运行」证据，不等于已采用或直接写工作稿 |
| 旧 Story/Runtime 底层直写 | `checkLegacyPackWrite`、`legacyRuntimeWriteBlocked`、`requireRunningStoryPack` 会拒绝非正式/只读/已由作者文件管理；正式启动 `attachAdoptionStorage` 调用 `retireLegacyAuthoring`，旧 Runtime 写路径完全封闭；`PackageLibrary.savePack` 对 authorFiles 及旧协议已退役的编辑态再拒绝 | 旧测试或 DEV 临时会话仍存在非正式 API，不是现行 NEO 的新作者写入口。不能为消除 API 数量而把这些底层保护删掉 |
| 已保存 ZIP 发行、包拷贝和目录维护 | `savePackWorkForRelease` 要同 record/session/revision 的 WorkingStamp，pending 输入拒绝；`exportAuthorArchive` 核对指定编辑态原件/已提交凭据（内置 Base 的运行 ZIP 有特例） | 管理能发行旧保存材料是合理业务，不授予 B/C 新的作者输入；不能把正式采用检查机械套给全部导出、拷贝、回执 |
| 临时游戏会话 / 正式进度 | Runtime `assertTemporaryGamePort` 禁止有 AdoptionStorage 时调用旧 save/load/reset/applyEnabledPacks 等；正式 `persistProgress` 核对 head/instance 及无 runtime overlay；UIHost `adoption.mode` 区分 formal、session-only | 试播或临时内容不获得正式存档权；发布依据、玩家快照与工作原件独立 |

## 3. A→B、失败、迟到请求的实际时序

1. 配置草案选 C 或 B 不改变编辑器向量。预检 `preflightSavedConfiguration` 仅从指定待采用记录及 SavedStamp 构建候选，并反复核对 active owner、directoryRevision、记录身份，不交换游戏。用户正式选择才进入 `applyWorkspaceConfigurationInternal`。
2. 应用先捕获旧 owner、running revision、作者选择、working copy；`prepareAdoptionWorking` 保存或保护需要的工作原件，未修正字段拒绝；`buildPackageCandidate` 与 source vector 固定候选输入，必要图片也固定。构建期间旧 owner 未改。切换前进入 writeBarrier、暂停旧演出，复核 draftsStillCurrent。
3. 确定持久化 receipt 后 `takeover` 才 activateGame、清理运行 overlay、发布内容 Report、替换 formalEditorRecords；`noteAdoptedHead` 登记采用身份。B 此时才可进入 NEO。A 已受理/未提交稿按照保护规则保留，A 标签不能穿透到 B。
4. 未提交的失败丢候选、撤 barrier、按条件恢复旧局，A 向量不变；结果未知或已提交未接管时明确要求恢复，不能假装失败后继续写旧局。
5. `openAuthoringWorkingView`、`openWorkingContentQuery`、历史文件读取、试播均用捕获的 owner/generation/record/revision fence；作者 UI 的 `prepareAuthoringSources` 进一步核对工作台 session、请求对象；迟到结果失效后不发布 UI。

**已有测试断言（本轮未执行）**：

- `tests/engineering-modularization/author-unadopted-source.test.ts`：直接证明 A/B/C/D 矩阵中的精确记录；正式 A/base 时 C 启用草案不进入查询；spy 证实未调用 B/C 的 getPackRecord/open/preview；未采用写入口拒绝；失败双版本采用保持同一向量，A→B→A 保留 A 真实作者稿，玩家 Registry 不随文件写入更新。另有实际 NEO Entry 打开和旧键不读写。
- `working-content-query.test.ts`：普通态反向引用及 stale vector 拒绝改 ID；并行迟到 query stale、旧 query 不能 retarget；Pic 改 ID 与 typed reference 原子操作。
- `adoption-atomicity.test.ts`：未提交 r3 与明确采用 r2 分离、失败采用、跨连接 stale writer；试播无效输入、租约失效、迟到「上次运行」记录均有专项断言。
- `author-content-session.test.ts`：显式同 Mod 未采用历史与正式 owner 不混淆、慢读和切换后 stale、dispose 不能发布迟到候选。
- `neo-specialized-entity-pages.test.ts`、`neo-markdown-preview.test.ts`、`neo-management-boundaries.test.ts`：各真实入口的未采用拒绝、索引不含同 Mod 竞争包；其中后者曾是浏览器见证型测试，是否本机本次运行不在此报告承诺内。

## 4. 发现与建议（已定位真实消费者，仍需专项反例）

### A. 切换恢复和文件组织命令的授权线没有完全一致（优先核验）

- **源码事实**：`runtime-ui-host.ts` 仅对工作副本 write、writeFrom、undo、redo 加 `requireEditorWrite`。同一个 RuntimeWorkingCopyPort 将 `commitAuthorOrganization`、`reconcileAuthorView`、`restoreBaselineFile` 直接绑定服务。文件组织 UI `author-organization-controls.ts`、冲突处理 `author-save-conflicts.ts` 真实调用前两项并传 isCurrent；文件服务核对 copy/preview/epoch 与并发，但其默认 isCurrent 是 true，未自行知道正式采用。
- **更具体的缺口**：Runtime `restoreAuthorSwitchRecovery` (1815) 只在第一次 await 前校验目标是正式 editing；之后取得封存证据、校验 digest，**若 A 已有 author view 就不会再走有权限 fence 的 openAuthoringWorkingView**；再调用 `PackWorkingCopies.restoreSwitchDraft` (342)，等待 reload/解析后只检查 copy 与 queue 是否变化，不核对采用向量或当前操作。服务 `replace` (856) 会 queue.accept 新 revision。实际 UI `pack-working-files.ts` (325) 的「恢复到工作文件」在调用前检查 editable，await 后才检查 dialog/canEdit（仅挡住显示，不保证挡住写入）。
- **反例推断**：打开 A 的恢复材料，延迟读原件或解析，期间从另一正式路径完成 A→B，A copy 未被替换且仍为 clean；旧操作可能将 A 恢复为新的作者 revision 并进入自动保存队列。正常同一 Modal 的用户操作不一定能复现；需要受控异步见证而非宣称已发现线上事故。检查 A 的 baseline/epoch 一致仍不足以证明正式操作授权有效。现有 adoption 测试能证明 A 的 copy 保留及正常恢复，未见这个跨采用迟到恢复反例。
- **最小方案**：复用 runtime 现有 generation/当前记录/编辑态三项校验，传播到恢复、文件组织、版本恢复和冲突确认在接受新 revision 的最后一个同步边界；与 `openAuthoringWorkingView`、`restoreAuthorEditorFile` 的 fence 对齐。只挡「尚未接受的新操作」，不阻止 A 已接受的 save/retry/flush 回执；否则会破坏用户原稿保护。测试停点应放在 await capsule read、reload 和 workingViewFromAuthor，A→B 后 A revision/queue/history 不变、B 不受影响；旧已受理 A action 可仍结算。
- **同类需区分**：Runtime `saveAuthorFilePack` 仅检查 `canOpenAuthorFilePack` 后调用库保存；注释明示 direct import/metadata callers，不在 UIHost author keys，目前 grep 只发现测试中的直接 Runtime 消费。它不是已证实的常规页面越权。决定未来能否删/收窄前核对导入与测试内部 fixture，底层库不应统一受当前游戏采用约束。旧 `saveStoryAuthoringToPack(checkOnly=true)` 只读校验也绕过 checkLegacyPackWrite，普通写仍被拦；目前不等同于新作者写路径。

### B. 正式来源与运行来源仍有少量 UI 混用，不宜扩大作者读取

- **源码事实**：`workspace/datapack-explorer.ts` 从 getRunningPackSources/Registry 建树；`editor-application/application.ts` 中 datapacks explorer provider 与 `single-tree.ts` 将它纳入目录投影。 `workspace/runtime-pack-source.runtimeWorldPack` 依据 Registry + running mod→record。 `pack-working-files.ts.loaded` (366) 用 running sources 判断跨文件关联跳转；`shared/active-editing-pack-picker.ts.isActiveEditingPack` 用 getRunningStoryPackId + getPackRecord，实际 Directory tools 调用。与 `authorPackAvailable/editorPackSources` 的权威不是同一个查询。
- **现有保护/限制**：`openWorldResourceRequest`、显式 requestedPack 的 `worldResourceSeed`、`openAuthorDeclaration` 的正式源校验及 Runtime 写端口仍拦越界；正式运行通常等于采用向量；独立试播不换 active。无证据表明用户当前正式 NEO 会自动读取 B/C。风险是在临时模式、未指定 sourceKey 的 runtime fallback、或目录提示先于 guard 时产生错误候选/不可打开链接，与正式范围语义不一致。
- **最小方案**：将这几个「作者目录/可进入」判断改用已有正式记录查询，显示运行资料的功能仍明确使用独立运行来源；不要取消 DEV 查看玩家运行内容。用一份假的 running vector 多出临时源而 formal vector 不变的测试，验证 NEO 树/Navi/Directory/文档均拒绝临时源，真正 DEV 诊断仍可看其运行证据。还需检查无来源提示的 worldResourceSeed fallback 是否有独立入口明确要求只读运行内容，再决定改法。

### C. 重复复制固定依赖的整包数据，已有缓存失去命中条件（性能直接证据，非越权）

- **源码事实**：Runtime `getPackRecord` (1610) 对指定库记录 cloneJson(datapack/images)；`runtime-ui-read-model.ts.methods` 与 `runtime-ui-host.ts.bindings` 又结构化复制返回值。返回值每次是新对象，未采用 B/C 若直接传 ID 也能读取整包，因此它是广义包库口，不是正式作者读口。现行正常作者索引已显式按 scope 枚举，这一点已有测试，不应误判为当前每页扫描全部库。
- **实际代价**：`WorkbenchAuthorSources.worldAuthoringSources` (约 200) 对每个已采用普通态依赖重复调用 getPackRecord；`fixedProjects` 使用 `fixed.datapack !== record.datapack` 判断是否重编译，用上述真实端口每次不相等，会重复 `compiledProject`，使 `authoringProjectIndexCache` 的 project 对象比较也不断失效。即使只修改 A 的单字段，该固定 D 也会被重新读/构建。未做 CPU 或浏览器性能测量；是确定的对象身份失效，不是量化卡顿结论。
- **对照**：`workspace/entity-document.ts` 已用 WeakMap<object,PackCatalogRecord> 按稳定 EditorPackSource 对象缓存整包快照；`runningPackSourceReader` 只有 runtime 替换向量才生成新的冻结 source rows。另有 `author-source-coalescing.test.ts` 保护编辑稿异步读合并，但需检查是否覆盖真实 read-model 深拷贝路径。
- **最小方案**：沿现有正式 source identity + 固定内容 digest 缓存普通依赖 ProjectRead，先验 source 而不是后验克隆对象；仅依赖修订/记录失效或 scope 变化时重建；不返回可写的原 Registry 引用。真实端口测试在 A 连续改字段时 spy D 的 getPackRecord/compiledProject 调用数，换 D 后只重建一次；检查对象身份与旧索引 fencing。若进一步缩窄读取口，先把作者内容查询与包库元数据用途拆清，不建议重建通用读取框架。

## 5. 结论边界

正常正式作者读取、引用、试播与玩家 Registry 的四重身份在现行实现已有明确分工，这不是需要再建一套引擎或通用权限系统。首要投资应是少数新的写接受点与正式采用租约一致（A），其次修正实际缓存失效（C），再收束残留运行来源判断（B）。未直接从文件库清理旧作者数据、未运行会触发旧协议升级或持久化的操作。后续独立验证应复用测试中的临时 IndexedDB/受控异步停点，而非用户原资料。
