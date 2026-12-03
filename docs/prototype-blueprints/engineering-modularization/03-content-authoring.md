# 03 · Content、Authoring 与 Runtime 应用

0485 的当前实现按包记录持有不可变文件版本、作者头和待修正输入。应用只固定启用组合，安装候选后写入成功记录，失败恢复旧运行。下文保留早期装配设计。见 [当前包文件合同](../../docs-830/02-data-and-state/package-io-and-source-layers.md)。

## 作者环境的实际装配和所有权

```ts
const library = createPackageLibrary({ storage, packManagerCore })
const configuration = createPackConfigurationSession(library.read, library.appliedConfiguration)
const game = createGameLifecycle({ clock, storage: gameSaveStore, createParts })
const runtimeContent = createRuntimeContentCoordinator({
  library, configuration, game: game.contentTarget,
})
const authoring = createAuthoringEnvironment({
  library: library.authoringPort, sourceHost, draftStore,
  activeContent: runtimeContent.qualification,
  runtimeApply: runtimeContent.commands,
})
mountUi({ game: game.playerPorts, packs: { library, configuration, runtimeContent }, authoring })
```

这些是候选装配函数。第一版围绕同一个现有 PackManager 划边界，由 Library 独占其实例，Runtime Apply 使用窄目标端口。迁移后 GameInstance 切换也继续使用同一 Library、配置会话及作者环境。

| 对象 | 所有者、寿命及公开边界 | 从哪里迁、谁改接 |
| --- | --- | --- |
| 本地安装记录及已提交配置 | Package Library 随应用/档案库存续，持有 PackManager、资产存储与串行快照写队列。提供精确 record 读、导入、复制、元信息、删除与已提交配置读面 | 从 `AronaClickerRuntime` 的包库、快照/持久化、`updateEditingPackMetadata` 等迁出。启动装配、Settings、Workbench 和原旧入口接同一 Library |
| 待应用启用计划 | Pack Configuration Session 随当前包库会话，持有 applied 基线、顺序/变更、draft revision 和冲突。提供 `read / edit / reset / subscribe`，应用成功按对应 revision 推进基线 | 把现有 `panelState.datapackWorkspace` 中启用草案、验证输入和恢复默认迁出。Settings 和 Tool 只保存各自选中、筛选、滚动和反馈 |
| 实际生效及临时载入集合 | Runtime Content Coordinator 随挂载的游戏，持有当前 generation、确切应用记录与临时覆盖身份。提供资格查询、显式临时加载、`prepareApply / apply` | 迁出 `applyPackConfiguration`、`applyPackSelection`、运行来源及切换组织。Settings、Workbench 和旧门面接同一协调者。候选失败不发布新 generation |
| 当前 Registry 与有效定义 | 当前 GameInstance 内容部件拥有 active Registry、资源图像及持有者窄读面。提供创建并验证候选、捕获、安装与恢复 | 复用 `createPackApplyTarget` 的可用装载原语和 Registry。协调者使用内容目标，World/Story/Map/Operation 使用所属读面。旧作者热写仅作过渡兼容 |
| 源读取与工作副本 | Project Source 读取源文件。M04 按原始包身份唯一分配工作副本，统一持有文件缓冲、撤销、恢复和版本 | `/game` 高级编辑器接 M01/M02 与 M04。0450–0453 复用现有内容写口，包迁入 M04 时切换真实消费者并退出其原写口。见 [文件内容迁移合同](07-file-content-ownership.md) |
| 固定产物 | Build Service 从固定快照生成 Artifact，按 inputId 保存报告、资产和来源；可在游戏销毁后继续用 | 高级编辑器与现有 Base 导出接实际构建。发布得到产物、安装增加记录、应用更换有效内容，分别给回执 |

配置端口接收 `expectedDraftRevision`。任一界面编辑后两个消费者重读同一草案。应用取当时固定版本；成功时若已有较新编辑，将其保留并以新应用基线提示重核，失败保留计划及拒绝原因。包库记录被外部移除时公开记录级冲突。元信息在同记录改摘要时，资格端口返回运行内容是否仍是原版本及该元信息更新回执，编辑文档可刷新可信凭据。

迁出顺序为包库写入及单实例持久队列、共享配置会话、应用/资格协调者、作者环境的旧编辑能力。每一步同时把一个现有 UI 或宿主调用改接，最后拆掉 `AronaClickerRuntime extends GameInstance` 对作者能力的依赖。过渡门面只在确有外部调用时按原签名转发。作者始终经 `/game` 高级编辑器列包、检查项目、保存草稿或构建。上述操作可在游戏实例未运行时使用。失去运行应用资格时仍可恢复草稿并查看拒绝原因。来源读取、构建、设置变更分别由各端口完成。

## 作者从文件改到可运行内容的路径

在可写副本中打开 `datapack-dev/addition_test/00-world.json` 的 `addition-test:spot:scanner`。它在同文件 Area `addition-test:area:observatory` 的 `defaultSpots` 中被引用，`02-story.json` 还含 `addition-test:story:welcome` 和 `addition-test:activestory:welcome`。优先用已交付 M01 的 ProjectRead 和 M02 的目录从真实声明进。先把 scanner 名称改为“扫描仪（测试）”，同时编辑同文件 Area 的名称。正常保存由 0438 收集同文件两份修改，一次写该文件。重读确认只改目标字段、清除对应未保存状态，原字段顺序、未知键、其它文件及资产照常。将扫描仪的第二条声明放入副本，目录展示两条位置。检查器报告身份冲突或适用组合规则，作者可就地修改。将实际保存与构建输出分开显示，可从各自失败状态继续。

给反例使用原文件外改。打开后用另一个进程修改同目标字段，再点击保存。根据底稿凭据返回具体文件和字段冲突，保留两份内存编辑并提供刷新、人工选择或撤销的入口。任何写入宿主缺失或授权只读的来源仍可目录查询、检查和导出副本。作者可打开未激活的项目文件进行离线工作，游戏内高级编辑器对运行来源使用实际运行资格，失效后的工作由 0445 恢复路径承接。

检查先访问坏片段、重复声明及引用范围，能从诊断跳回字段。以明确选定的 Base 依赖和 addition-test 工作输入构建，保存报告及标准 ZIP 或目录，使用现有 `parsePack` 回读。构建和检查可选择固定的草稿快照作为输入，结果要说明未保存内容。应用测试先让同一测试世界接受产物，重新进入对应位置查看新名称，再尝试一个缺依赖或活动会话拒绝的候选并核对旧世界可继续使用。实物目录和仓库中的同版 ZIP 是两个输入，测试记录必须写清所用副本与依赖。

## 五个不同生命周期的读面

| 读面与所有者 | 输入身份与关键字段 | 消费者、寿命与失效条件 |
| --- | --- | --- |
| Source · ProjectRead / Package I/O | project、packageRef、文件路径、原字节、文件指针、表号、ordinal、occurrenceId、diagnostics、完整度 | 目录、写回、打包和诊断。位置随同次读取有效，移动或重读须重新定位 |
| Catalog · M02 | 源声明索引、logical table/key、packageRef + occurrenceId、unique/duplicate/unkeyed；正反向引用含位置、候选、未查范围 | 高级编辑器的目录及引用入口（0432）。输入快照换代后刷新。查找到单候选时只证明当前输入范围 |
| Draft · M04 | 原始包身份、底稿版本、唯一工作副本、规范文件路径、文件修订和新增／修改／删除意图、撤销记录 | 高级编辑器的文件、Story 和 World 视图，以及检查和 Build。各视图共用文件缓冲，关闭 UI 标签与清除草稿是独立动作。显式源文件写回后推进成功部分底稿，冲突保留 |
| Effective Content · M03 | 按顺序的明确包记录、相应版本或摘要、依赖和覆盖策略、有效值及来源、诊断及未覆盖的范围 | Build、对照校验、Runtime 准入。版本来自固定输入，顺序或任一记录变化即重算 |
| Active Registry · Runtime | 已激活有效定义、查询索引、索引代次、有效运行来源 | World/Story/Map/Operation 等运行领域消费已生效版本。统一文件路线按成功的全量应用切换，候选索引保持隔离 |

作者环境缓存源包原始快照，为每个原始包管理一个可独立恢复的可写工作副本。原包身份在内容版本变动时保持稳定，工作副本中的已有文件、变更字节和删除意图共同形成可读取的包视图。具体存储介质由 M04 按宿主读写能力实现，允许复用基线字节。原始文件浏览与结构化表单都读取并改写工作副本的同一路径，实体索引、目录和引用从当前文件快照派生。浏览标签只保存视图状态及缓冲引用。作者接入使用当前数据格式，按 [文件内容所有权与迁移验收](07-file-content-ownership.md) 逐项接管现用控件与退出旧写口。写回源文件、保存工作副本和发布用于游戏的快照是各自明确的动作。

原稿的“四种定义视图”所列项目包含五个读面。语义上前四个处理源、目录、作者草稿和组合结果，第五个服务当前游戏实际使用。现有 `datapack/project-source.ts:DefinitionRecord` 记录物理声明。`definition/definition-types.ts:DefinitionRecord<T>` 表示逻辑、来源层与 owned 状态。可在第一次接合时使用 `SourceDeclaration` 和 `LayerDefinitionRecord` 命名适配；类型迁移于该批次核对直接调用者，保留所有重复声明、缺键与可读的部分结果。逻辑键选择规则继续按真实表，资源 ID、文本表主键、单例或有序行分别遵守原语义。

## 最小工作合同

下列签名用于说明边界，优先扩展 M 系列已有合同。opaque revision 由所属服务分配，主键字段的具体命名随当前已合入版本复核。

```ts
type SourceRef = {
  packageRef: string
  readRevision: string
  path: string
  documentPointer: string
  occurrenceId: string
}
type DraftEdit =
  | { op: 'edit-text'; path: string; expectedFileRevision: string; start: number; end: number; text: string }
  | { op: 'set-field'; source: SourceRef; expectedFileRevision: string; fieldPointer: string; value: unknown }
  | { op: 'remove-declaration'; source: SourceRef; expectedFileRevision: string }
type SaveRequest = {
  workingCopyId: string
  expectedWorkingRevision: string
  filePreconditions: readonly FileRevision[]
}
type ContentInput = {
  packages: readonly PinnedPackInput[]
  workingCopies: readonly { workingCopyId: string; revision: string }[]
}
type BuildOutput = {
  inputId: string
  manifest: PackManifest
  artifact: BuildArtifact
  originIndex: BuildOriginIndex
  diagnostics: readonly AuthorDiagnostic[]
}
type ApplyRequest = {
  inputId: string
  expectedActiveRevision: string
  selection: readonly ActivePackRecordRef[]
}
```

`occurrenceId` 现在能从路径和指针构造，外部移动、重排或删除会改变定位。编辑器保持已读版本，保存拒绝后重新定位和确认，不能用相同逻辑键自动覆盖外部新声明。`FileRevision` 起初以现行宿主能提供的文件凭据和内容摘要为准，内容摘要用于发现相同 mtime 下的替换。诊断保留阶段、严重程度、规则 ID、源位置、涉及逻辑键、范围和可恢复动作。动态引用、运行期可选分支、候选歧义和缺依赖各有描述。

写回物理源时，Source Save 固定并写入工作副本中对应文件的完整字节。按 0438 写回与恢复合同（归档条目 `ai/plan/task-0438-datapack-source-save.md`）准备：原字节备份、暂存文件及恢复记录都位于 Datapack 扫描范围之外。物理替换前持久化路径、原件是否存在、前后摘要、备份、目标和阶段；若宿主无法可靠获得所需隔离和持久语义，返回能力不足，可导出副本。跨文件移动先目标后源，两份回读验证同一实体只在目标后才推进基线。进程退出后按备份和前后摘要核对实际文件，不仅依赖进程内异常。恢复只覆盖可证明仍为本次写入的版本；外改时返回 `partial`、两侧实际状态及恢复入口。相关文件继续写入与发行等待恢复核对，草稿仍可查看。

多文件独立写入可分别推进成功底稿。源保存返回新底稿及成功、冲突或部分恢复结果。包记录保存返回记录和摘要。游戏全量应用返回实际运行版本及生效状态。相关命令分别使用作者宿主、包库和运行授权，重试选择相应入口。以高级编辑器及其实际接入的文件宿主验证能力。

## Registry 分区和规则复用

`Registry` 继续作为有效运行索引的门面。单域候选分区通过类型化装载，移出 World 的有效索引、索引归属及校验接线后再迁 Story Directory、Character/Presentation、Map 和 Operation。首例选 World 中 AreaMap 及其现存 `validateAreaMapRefs`。原 `tableSteps` 可委派所属域的加载动作，不要求把所有定义抹平为任意字符串表。

```ts
interface WorldContentSection {
  merge(input: Pick<Datapack, 'inits' | 'areas' | 'spots' | 'areaMaps'>,
    origin: RegistryLoadOrigin): void
  clear(): void
  query(): WorldContentQueries
  validateReferences(scope: EffectiveReferenceScope): readonly ContentIssue[]
}
```

回归迁移顺序为固定包及组合顺序、对照候选索引、迁一个现有读面、验证全量装载及回退、删除门面内部的第二份规则。全量加载后检查跨域引用，完整度和首次合法落点保持目前语义。跨域引用通过显式查询输入，源提取按 M02；静态语义优先从 Registry 或独立 `validateDatapack` 抽出领域规则，让 M03 检查和 Runtime 校验共用实际适用的一段。入口允许不同严重度或上下文，须以规则 ID、输入和诊断阶段追溯差异。先迁一条 AreaMap/Area 引用和高级编辑器的实际消费者，再扩全量；现有 Runtime 浏览目录若还被系统调用继续保持自己的语义。

现有 `Registry.load` 在 merge 之前以已装载索引作为校验上下文，检查按 pack 命名的 canonical Tag 重复，合并后补有 Tag 的实体来源。AreaMap 的最终引用检查还有独立入口。候选组合按每个规则原执行阶段留来源。例如 addition-test 的 `adjacentAreaIds[0]` 指向 Base 的 `base:area:schale_main`，Catalogue 从声明输出位置与候选。有效世界还需从选定 Base 记录获得合法目标。去掉 Base 的对照应能解释缺依赖或范围未给全，记录仍可在源目录里定位。域分区迁移同时看有效值、canonical Tag、实体归属及热改回执，防止接口返回的值一致而归属变化。

## 构建、应用与失败恢复

构建器固定输入，完成源诊断、语义检查、引用/依赖及组合，生成可 install 的规范 Datapack、来源映射与报告。用相同选定输入回读检查资产字节、表序、关键字段和生效结果，再暂存替换产物。失败保留前一成功产物。正式 Base 权威源暂沿实际代码和现有 M03/0439 裁定路径，首批对照产物可从可复写副本构建。

Runtime 应用由宿主协调者接收固定输入与预期活动版本。先取得确切包记录、当前启用快照、活动会话和可恢复状态，建隔离候选 Registry 并运行当前引用与世界线/读档校验，应用前复核活动版本和候选记录。随后沿现有 `PackManager` apply target 和 `AronaClickerRuntime.applyPackConfiguration`／`applyPackSelection` 的行为编排切换。成功记录实际生效的包版本，刷新运行资格、Explorer、相关投影。准备失败原会话继续。安装失败应恢复原运行快照、配置和可见状态，持久写失败按现有存储副作用核实内存与重启结果；落盘与恢复的细粒度协议作为 M03-D 试验条件。

现有 `createPackApplyTarget` 捕获活动 Datapack 和 SaveData，恢复时重载定义再读档，资源图像也经 target 接线。`persistPackManagerSnapshot` 异步排队，保存失败写开发日志。当前 apply 成功返回只可证明内存切换成功。M03-D 第一轮应分别从 reload、旧档恢复、资源注册和异步快照存储注入失败，记录包记录、资产、玩家位置、活动会话及重新启动所见状态。

有活动会话、旧档不兼容、缺依赖、同记录替换或切换预检失败时，给出原会话、拒绝原因和可重试动作。区分计划、正在应用、已应用但持久化失败的结果，避免将尚未证实原子恢复的组合承诺给调用方。Game Runtime 只接有效输入，游戏读取启用状态不会采样未提交草稿。Story 预览通过隔离装配按指定快照和受控动作运行，见 [04](04-runtime-domains.md)。

R04-B 的测试往返用显式「应用并继续测试」作为提交点。进入高级编辑器时暂停当前测试。回游戏时比较实际有序包及版本，输入相同则直接恢复，输入改变则校验并全量重建 Registry，从兼容的临时检查点续接。失败时保全编辑内容和旧测试，给出具体阻塞及可用的继续方式。现行行为见[高级编辑器的文件保存与返回游戏](../../docs-830/07-tooling/runtime-editor-and-project-checks.md#高级编辑器的文件保存与返回游戏)。测量要求与样本见已归档的 Task 0454，可按 [归档说明](../../../ai/archive/README.md) 查询。

| 验证批次 | 真实入口和对照 |
| --- | --- |
| M02 / 0432 | `createDefinitionCatalog`、`reference-index.ts`，高级编辑器内的 duplicate scanner、Entry.storyId 和缺依赖位置 |
| M03 检查/组合 | `tests/engine/runtime-content/registry.test.ts`、`tests/data/area-map/area-map-registry.test.ts`。Base、addition-test、额外覆盖测试包测试覆盖顺序和候选失败 |
| M04 / 0438 | 用可写目录副本做双实体写回、只读、外改以及回读。当前工作流须补真实文件宿主证据 |
| 0439 / M03 发布 | `tests/data/datapack/base-datapack-folder-export.test.ts`、`pack-parser.test.ts`、`addition-test-pack.test.ts`。运行既有 Base 实际导出，并对照 `/game` 高级编辑器构建产物回读 |
| M03-D | `tests/engine/runtime-content/arona-runtime-pack.test.ts`、`runtime-hot-content.test.ts` 实际应用、拒绝、恢复和旧档场景 |

现有 Task 的分工见 [05](05-staged-roadmap.md)。机制阅读入口为[包 I/O 和来源层](../../docs-830/02-data-and-state/package-io-and-source-layers.md)及 [Registry](../../docs-830/02-data-and-state/datapack-and-registry.md)。Schema 字段如有实际变化，按 [Schema 同步](../../../ai/guide/conventions/schema-sync.md)处理和生成。
