# 0485 · 当前数据地图

调查基线为 2026-12-03 本地 `main`、HEAD `96a4426`，与 0485 记录一致。前一提交 `6ad8345`，两者之间只有指引和工程图文档变更。调查开始时有未提交的 0484、0485、索引与文件所有权蓝图修改。GALHCG 登记 `aronaclicker`、修订 32，以下事实来自工作树。存储说明基于源码，未读取用户浏览器中的实际数据库或键值。

## 存储与身份

| 当前记录         | 内容与位置                                                                                                                                                                                                                                                                 | 所有者和生命周期                                                                                                                                                             |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 包库快照         | [pack-storage.ts](../../src/data-services/datapack/pack-storage.ts) 的 `IndexedDbPackSnapshotStore` 打开 `arona-clicker` schema **1**，`pack-snapshots/current` 为 JSON 字符串，含 packs、启用集、顺序、选槽和 lastApplied。另有同步 `JsonPackSnapshotStore` 的默认键 `arona-clicker.pack-manager`。 | [main.ts](../../src/ui/main.ts) 恢复包库后恢复工作副本；[package-library.ts](../../src/data-services/datapack/package-library.ts) 串行发布与写快照，这条队列是单实例的。常规快照写没有跨窗口 compare-and-set。 |
| `StoredPack` | [pack-manager.ts](../../src/data-services/datapack/pack-manager.ts) 持有 manifest、解析 datapack、图片 path/url、来源类型／路径／记录 ID、导入时间及摘要。                                                                                                                                        | 内部用 `id` 查位，兼容的 `packRecordId` 缺失时以 `id` 解释。ModId 是命名与运行去重键，VersionId 加槽位用于包库辨别。不同版本可并存，每个身份限一个 fixed／editing 槽。源记录 ID 表示复制来历。                                       |
| ZIP 与资产      | [import-export.ts](../../src/ui/utilities/import-export.ts) 的 `importDatapack` 读 ZIP，确认时把解析结果交给 `registerParsedPack`。                                                                                                                                                 | 该入口没有把原始 ZIP 或任意资产的原字节交给包库。运行图片由解析结果保存。工作副本对话框可另外接受一个 ZIP Blob，其条目字节进入基线，ZIP 容器本身也不随工作副本保存。                                                                          |
| 工作副本         | [working-copy.ts](../../src/data-services/datapack/working-copy.ts) 的 `PackWorkingCopy` 含 originalId、recordId、来源／版本、文本或字节 baseline、按路径文本 changes、revision、fieldInputs。同一 IDB store 的记录键 `work:<originalId>`，值为结构化克隆对象。                                                | 内存按编辑态 recordId 找副本。原始包只许一份可写副本，`create` 和 `saveWorkingCopy` 分别守原始身份及期望修订／recordId。启动按键区间取全部，再登记到内存。                                                                 |
| Story 作者草稿   | [story-editor/persistence.ts](../../src/ui/story-editor/persistence.ts) 的 `StoryDraftPersistence` 使用 localStorage `acprogram_story_editor_drafts`。                                                                                                                    | 写入信封 version 1，草稿集合含 document、结构化编辑数据和来源线索。targetPackId 可缺失，部分 packSource 有包、源声明／摘要或位置线索，信封没有对所有草稿强制绑定文件版本。                                                          |
| Runtime 作者草稿 | [runtime-editor/persistence.ts](../../src/ui/runtime-editor/persistence.ts) 的 `RuntimeEditorDraftPersistence` 使用 localStorage `acprogram_runtime_editor_draft`。                                                                                                       | 信封 schemaVersion 1，单个编辑器快照含包线索、编辑选择、解析后的内容与表单输入等。packRecordId 可缺，声明或 UI 字段选择不能替代实际文件路径及其基础修订。切源还在 actions.ts 的 WeakMap 持有会话。                                         |
| 已应用状态        | `PackManagerSnapshot.lastApplied` 含已构建 `packs` 和编辑工作修订映射。Registry 与运行检查点在 Runtime，玩家存档另属玩家。                                                                                                                                                                           | Runtime 加载时从已构建记录做摘要及内容检查后安装；编辑头的后续写入不改变这份产物。                                                                                                                        |

## 真实的包操作与文件写入

- `datapack-actions.ts → ImportExportService.importDatapack → Runtime.registerParsedPack → PackageLibrary` 是常用包库导入。 `PackageLibrary.cloneAsEditing`／`createEditingPack` 转到 `PackManager.cloneAsEditing`，深复制解析后的 datapack、manifest 和图片列表，调整身份并记录来源；同目的编辑槽已存在时返回已有记录。现有复制不消费文件修订。 `Runtime.exportPackRecord → PackageLibrary.exportPack → PackManager.exportPack` 同样从解析对象制作普通态快照。 `downloadRuntimeEditorPack` 是另外一路，编译 Runtime 编辑器状态后生成下载。普通态转换也从解析记录复制。
- `pack-working-files.ts::openPackWorkingFiles → Runtime.openPackWorkingCopy → PackWorkingCopies.create`。已有副本直接开；首次对话框选择 ZIP 或生成 `datapack.json`、`content.json` 和图片，创建前调用 `buildWorkingPack` 校验。 `Runtime.removePack → PackageLibrary.removePack → PackManager.removePack` 检查使用状态并移出目录／启用方案，未清理独立 `work:`，存在孤儿。已构建产物单独持有内容。
- 以 World 字段编辑为例， [world-browser.ts](../../src/ui/runtime-editor/world-browser.ts) 以 recordId 取内存副本，`workingDefinitionFiles` 在 baseline＋changes 的有关 JSON 中查声明。 `changeWorkingDefinitions` 准备目标文本及字段输入，`PackWorkingCopies.write` 校验内存修订后生成新对象并通知订阅者；约 150ms 自动 `flush`，按 recordId 排队，再由 `saveWorkingCopy` 事务对照旧修订并写**整个**工作副本。含基线与全部累积差量。JSON 面板直接读 `workingFileText` 并走同一 `write`，关闭也会请求保存。
- 工作副本的版号和差量随最后成功保存的对象持久化。之前的中间版号和撤销栈没有持久化历史清单；撤销取内存栈最多 30 项中的旧副本并增加版号。 `restoreWorkingDefinitions` 从 baseline 找声明重新写入。 `readWorkingProject` 按副本对象在 WeakMap 缓存全项目读取，`buildWorkingPack` 检查待修正输入后按相同副本解析成运行输入。
- `UIController → PackConfigurationSession.begin → Runtime.applyWorkspaceConfiguration` 固定启用顺序及包记录，`capture()` 后 flush 全部副本，再用该次捕获的不可变对象构建启用包，记入 `workingRevisions`。构建过程中新增编辑不改捕获对象。未启用包的 flush 失败会先返回一个可申请继续的确认，启用包保存失败会阻断。验证后安装整组 Registry、恢复会话，再 `publishConfiguration` 持久化 `lastApplied` 和配置。失败路径恢复此前运行数据、图片与检查点；独立重启通过 `restoreAppliedWorkspace → installPinnedPacks` 读取已构建产物。配置草案只持启用记录、顺序和冲突状态。

## 消费者和仍可达的旧入口

下表列调用路径与改接目的。现有护栏根据工作副本是否接管而有条件生效。施工时按表内符号及实际消费者重新搜索，核对 UI、命令和直接服务调用的覆盖。

| 消费者 | 当前读取与写入 | 目标边界与旧入口 |
| --- | --- | --- |
| Story、Entry、Directory | [story-editor/controller.ts](../../src/ui/story-editor/controller.ts) 私有 `readWorkingTarget → workingDefinitionFiles`；结构命令走 `changeWorkingDefinitions` 与 `working-entry-commands.ts`，并有来源、状态和本地草稿分支。 | 同一包文件地址及修订。旧 `saveStoryAuthoringToPack`、原运行来源提交和 `openLegacyDraftReview` 的 Story 导入回调仍需移除或在命令层限制。 |
| Init、Area、Spot | [world-browser.ts](../../src/ui/runtime-editor/world-browser.ts) 取工作源、定义及默认声明，字段和结构命令写工作副本。 [actions.ts](../../src/ui/runtime-editor/actions.ts) 还处理独立 Runtime 表单与应用。 | Spot 首链，其余消费相同文件命令。未接管的 Runtime 保存有 `applyRuntimeWorldEditorDraft`、`applyRuntimeEditorDraft`，经 Runtime 命令进入 `persistRuntimeEditingPack`；另核对 Spot 及奖励等直接调用。 |
| JSON、通用声明列表 | [pack-working-files.ts](../../src/ui/workspace/pack-working-files.ts) 与 [pack-working-definitions.ts](../../src/ui/workspace/pack-working-definitions.ts) 读副本文本或 `readWorkingProject`，修改工作副本。 | 定位到确切文件版本，独立读坏文件和健康同伴。工作副本对话框及旧稿 review 退出。 |
| 引用索引、Explorer、工作台 | [controller.ts](../../src/ui/controller/controller.ts) 汇集已知记录与工作副本，通过 `readWorkingProject → createAuthoringProjectIndex` 建投影；另汇入两个编辑器的恢复项。 Story 与 World 通过投影找资源。 | 按记录及修订产生声明／引用和定位；恢复提示来自包内字段输入；Explorer 不读旧信封。 |
| 试播 | Story Controller 的工作文件读取／试播路由调用 Runtime 的 `createWorkingStoryAuthoringPreview`；既有运行来源另能提供只读试播输入。 | 对显式的作者修订或运行快照试播，试播无权回写正式 Registry 或作者文件。 |
| Story 草稿读写与恢复 | Controller 构建 `StoryDraftPersistence`；`recoveryItems`、打开或初始化触发 `load`；Controller 将编辑会话及来源状态交 `save`。恢复 Explorer 被 UIController 消费；旧稿详情打开 `openLegacyDraftReview`，其受控回调可以导入部分旧 Story。`confirmResetDraft`、`confirmDelete` 与 `confirmRestoreSource` 还会更新信封或调用 `restoreStoryDefinition`。Directory 的 archive 是资源管理动作，需与旧信封导出或恢复区别。 | 清除历史内容读取、自动保存、恢复／查看及认领入口。保留必要的当前表单、画布和导航内存状态。 |
| Runtime 草稿读写与恢复 | UIController 创建 Persistence，启动 `debug.ts::restoreRuntimeEditorDraft → load`。 `actions.ts::scheduleRuntimeEditorDraft`、`flushRuntimeEditorDraft` 在编辑、切换、隐藏／退出前持久化，关闭时 `clear` 或 `dispose`。Explorer 经 `runtimeEditorRecoveryItems → prepareRuntimeEditorRecovery` 恢复会话或查看 legacy 内容。 | 包内恢复输入替换持久化需求。退出这两处恢复视图及缓存中的旧内容入口。对未绑定文件的临时运行会话明确其独立用途和退出行为。 |
| 应用、包库导出及发布 | Runtime 使用捕获的工作副本与包库解析记录混合构建；导出和转普通态可直接消费记录或 Runtime 草稿。见上节调用链及 `datapack-services.ts` 的薄适配。 | 只读固定文件修订或明确的正式构建产物。所有作者导出及转换路由核对，不留含糊回退。 |

## 风险与验证依据

工作副本写有跨窗口 compare-and-set，包库快照写没有同样的判定。两个存储记录分别提交，包库删除不能推导出文件是否已清理；应用已有快照持久化与回退，但无须读取的停用包也会加入保存前置。存在生成基线与原本 ZIP 分片不等价、旧信封定位不充分、导出漏掉仅存于副本的内容三类风险。原件和当前数据库内是否实际存在孤儿、损坏键或空间瓶颈尚未核实。

源码走查的回归入口包括 `tests/engineering-modularization/{authoring-project-index,authoring-legacy-writes,authoring-current-format,r1-regressions}.test.ts`、`tests/ui/workspace/content-columns.test.ts`。本轮只核对路径及代码，没有运行产品测试。未来需增加真实 IDB API 的事务、关闭重开及竞态覆盖。
