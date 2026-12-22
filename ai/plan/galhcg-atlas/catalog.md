# AronaClicker 模块、子模块与概念卡片

本页由当前候选图直接生成。**主责文件数**来自逐文件唯一归属；**证据入口数**是 GALHCG 的多对多映射数。主责为零而有证据的概念是另一种业务阅读切面，不是没有实现。只需定位某一个文件时，请在 [files.tsv](files.tsv) 中搜索完整相对路径。

## Application

「Application」模块创建并接线游戏 Runtime，读取已采用的内容组合，协调启动、工作版本应用与测试恢复。

### Content Application

「Content Application」模块冻结本次应用使用的包和工作修订，验证候选组合，安装运行内容并尝试续接测试进度。

**Applied Content Snapshot**（主责 2，证据入口 4）：AdoptionStore 把采用头、内容材料、进度槽和回执分别保存；正式启动依据已采用头恢复，而不是读取任意较新的工作文件。

可从这里核对：[src/arona-clicker/runtime/runtime.ts](../../../src/arona-clicker/runtime/runtime.ts) · `restoreAppliedWorkspace(): boolean`；[src/data-services/datapack/pack-manager.ts](../../../src/data-services/datapack/pack-manager.ts) · `export interface AppliedPackSnapshot`。

相关：Content Assets；相关：Cross-pack Validation；相关：Working Copy Write Ownership；消费者：Application Startup、Browser Pack Storage、PackageLibrary。

**Authoring Checkpoint**（主责 0，证据入口 1）：编辑器与运行宿主以存档检查点和正式采用状态为续接依据，而不把正在浏览的工作稿当成玩家进度。

可从这里核对：[src/arona-clicker/runtime/runtime.ts](../../../src/arona-clicker/runtime/runtime.ts) · `this.authoringCheckpoint = { revision: this.runningPackRevision, instanceId: owner.id }`。

消费者：Runtime Reconstruction。

**Runtime Reconstruction**（主责 2，证据入口 4）：内容采用路径先用既定顺序与来源构建候选，再绑定存档依据并装配独立实例。工作稿已保存并不等于游戏已经采用它。

可从这里核对：[src/arona-clicker/runtime/runtime.ts](../../../src/arona-clicker/runtime/runtime.ts) · `async applyWorkspaceConfiguration`；[src/arona-clicker/runtime/runtime-author-candidate.ts](../../../src/arona-clicker/runtime/runtime-author-candidate.ts) · `compileAuthorCandidate(`。

依赖：Applied Content Snapshot；依赖：Authoring Checkpoint；依赖：GameInstance；消费者：AronaClickerRuntime。

**Runtime Rollback**（主责 0，证据入口 2）：候选实例的构建、图片注册或检查点恢复失败时，createPreparedGame 释放候选并抛回原错误。候选失败与对当前正式实例逐字段执行逆操作不是同一件事。

可从这里核对：[src/arona-clicker/runtime/runtime.ts](../../../src/arona-clicker/runtime/runtime.ts) · `recoverable: false`；[src/arona-clicker/runtime/runtime-installation.ts](../../../src/arona-clicker/runtime/runtime-installation.ts) · `try { game.dispose(); }`。

相关：Runtime Reconstruction。

### Host and Protocol

宿主与协议模块组织写入资格、采用记录、检查点及开发命令，使读者能区分候选实例和当前正式实例。

**实例写入授权**（主责 1，证据入口 1）：GameWriteGate 按实例及当前阶段决定写入资格。运行时切换所有者时，旧服务或已经取得的写入口也不能因此获得新实例的权限。

可从这里核对：[src/arona-clicker/runtime/game-write-gate.ts](../../../src/arona-clicker/runtime/game-write-gate.ts) · `export class GameWriteGate`。

消费者：AronaClickerRuntime。

**领域命令提交**（主责 6，证据入口 6）：CommandCommit 组织父工作态、领域结果与提交后通知；命令回执不能替代尚未正式安装的玩家状态。

可从这里核对：[src/arona-clicker/runtime/command-commit.ts](../../../src/arona-clicker/runtime/command-commit.ts) · `export function ready`；[src/arona-clicker/state/command-state-draft.ts](../../../src/arona-clicker/state/command-state-draft.ts) · `export function prepareCommandState`。

消费者：StateMutationService、Story Sessions。

### Runtime Composition

「Runtime Composition」模块从应用入口创建产品 Runtime，装配单个游戏实例和共享服务，启动界面前先准备运行内容。

**Application Startup**（主责 7，证据入口 7）：游戏页面启动入口创建包库与 Runtime、恢复已采用组合，再把可工作的宿主交给界面；根目录的诊断入口不是这条产品恢复路径。

可从这里核对：[src/ui/main.ts](../../../src/ui/main.ts) · `runtimeBootstrap.createAppRuntimeWithLibrary(`；[src/app/runtime-bootstrap.ts](../../../src/app/runtime-bootstrap.ts) · `export function createAppRuntimeWithLibrary`。

依赖：Applied Content Snapshot；依赖：AronaClickerRuntime；依赖：Browser Pack Storage；消费者：Development Bootstrap。

**AronaClickerRuntime**（主责 1，证据入口 1）：AronaClickerRuntime 协调正式宿主的启动、采用、存档和暂时作者会话，持有跨实例的提交边界，而不是每一条领域规则本身。

可从这里核对：[src/arona-clicker/runtime/runtime.ts](../../../src/arona-clicker/runtime/runtime.ts) · `export class AronaClickerRuntime`。

依赖：GameInstance；依赖：Runtime Reconstruction；依赖：作者候选与有效声明；消费者：Application Startup。

**GameInstance**（主责 2，证据入口 2）：GameInstance 持有一次游戏实例所使用的规则、领域服务与实例寿命；候选实例尚不是可供 UI 写入的当前实例。

可从这里核对：[src/arona-clicker/runtime/runtime-game-instance.ts](../../../src/arona-clicker/runtime/runtime-game-instance.ts) · `export class GameInstance`；[src/arona-clicker/runtime/runtime-options.ts](../../../src/arona-clicker/runtime/runtime-options.ts) · `export type GameInstanceWiring`。

依赖：Area Map Navigation；依赖：Runtime Wiring；消费者：AronaClickerRuntime、Runtime Reconstruction、Story Authoring Preview。

**Runtime Wiring**（主责 2，证据入口 2）：wireGameInstance 创建总线、Registry、统计和状态写入服务，并把同一个读取资源归属的函数传给表达式与条件系统。

可从这里核对：[src/arona-clicker/runtime/runtime-wiring.ts](../../../src/arona-clicker/runtime/runtime-wiring.ts) · `export function wireGameInstance`；[src/arona-clicker/runtime/owned-affector-sources.ts](../../../src/arona-clicker/runtime/owned-affector-sources.ts) · `export function createOwnedAffectorSources`。

依赖：EventBus；依赖：Registry；依赖：Resource Balances；消费者：GameInstance。

**Startup Diagnostics**（主责 0，证据入口 2）：启动界面区分当前阶段、内容装载与启动异常；诊断报告不是正式采用成功的凭据。

可从这里核对：[src/ui/main.ts](../../../src/ui/main.ts) · `[StartupTiming] ${id} failed after`；[src/ui/startup/startup-phase.ts](../../../src/ui/startup/startup-phase.ts) · `export interface StartupLogReport`。

相关：Application Startup。

**公开入口与类型出口**（主责 6，证据入口 6）：各层入口文件重导出类型和服务供调用者引用。导航索引将这些入口与实际写入或执行规则的文件分开。

可从这里核对：[src/engine/index.ts](../../../src/engine/index.ts)；[src/arona-clicker/index.ts](../../../src/arona-clicker/index.ts)。

依赖：AffectorEngine。

## Authoring

「Authoring」模块读取来源文件、定位声明和引用，以工作副本组织编辑、保存和候选包构建。作者数据保留真实文件位置和各自修订。

### Definition Navigation

「Definition Navigation」模块按来源和单次声明标识查找重复定义及引用，记录索引范围和缺失输入。

**Authoring Project Index**（主责 6，证据入口 7）：作者工程索引将声明目录、来源与引用查询连接起来，使当前内容与位置能按有效定义解析，而非靠扫描界面文本。

可从这里核对：[src/ui/story-editor/author-story-analysis.ts](../../../src/ui/story-editor/author-story-analysis.ts) · `createAuthoringProjectIndex(`；[src/data-services/authoring/authoring-project-index.ts](../../../src/data-services/authoring/authoring-project-index.ts) · `export function createAuthoringProjectIndex`。

依赖：DefinitionCatalog；依赖：ReferenceIndex；消费者：Story Explorer Resources、Story Travel Editing、Story Working File Editing。

**DefinitionCatalog**（主责 1，证据入口 2）：声明目录从作者索引中检索候选记录，保留多个来源各自的位置。

可从这里核对：[src/data-services/authoring/authoring-project-index.ts](../../../src/data-services/authoring/authoring-project-index.ts) · `const catalog = createDefinitionCatalog`；[src/data-services/authoring/definition-catalog.ts](../../../src/data-services/authoring/definition-catalog.ts) · `export function createDefinitionCatalog`。

依赖：DefinitionRecord；依赖：ProjectRead；相关：Definition Source Layers；消费者：Authoring Project Index、ReferenceIndex。

**ReferenceIndex**（主责 1，证据入口 2）：引用索引记录声明间可识别的实际引用并支持反查；文本相似不等于业务调用。

可从这里核对：[src/data-services/authoring/authoring-project-index.ts](../../../src/data-services/authoring/authoring-project-index.ts) · `const referenceIndex = createReferenceIndex`；[src/data-services/authoring/reference-index.ts](../../../src/data-services/authoring/reference-index.ts) · `export function createReferenceIndex`。

依赖：DefinitionCatalog；相关：Datapack Fragment Decoding；消费者：Authoring Project Index。

### Project Reading

「Project Reading」模块从来源读取实际文件、清单和声明位置，保留读取不完整时仍可调查的结果。

**DefinitionRecord**（主责 0，证据入口 1）：DefinitionRecord 保存表、键、出现位置与来源，使作者能定位某个文件里的那一次声明而不仅是一个名字。

可从这里核对：[src/data-services/datapack/project-source.ts](../../../src/data-services/datapack/project-source.ts) · `export interface DefinitionRecord`。

消费者：DefinitionCatalog、ProjectRead。

**Project Diagnostics**（主责 0，证据入口 1）：项目读取产生带文件上下文的诊断；不完整的读取不能假装成完整的定义目录。

可从这里核对：[src/data-services/datapack/project-source.ts](../../../src/data-services/datapack/project-source.ts) · `export interface ProjectDiagnostic`。

相关：DefinitionCatalog。

**Project Layout**（主责 1，证据入口 2）：项目布局服务定义包根、分片路径和可读取文件的关系。

可从这里核对：[scripts/datapack-layout.mjs](../../../scripts/datapack-layout.mjs) · `async function layoutRequest(`；[src/data-services/datapack/project-layout.ts](../../../src/data-services/datapack/project-layout.ts) · `export function planProjectLayout(`。

相关：ProjectRead。

**ProjectRead**（主责 1，证据入口 1）：项目读取结果把实际文件、声明位置和读取诊断保持在同一来源上下文中。

可从这里核对：[src/data-services/datapack/project-source.ts](../../../src/data-services/datapack/project-source.ts) · `export type ProjectRead`。

依赖：Datapack Fragment Decoding；依赖：DefinitionRecord；依赖：PackSource；消费者：DefinitionCatalog、Story Source Projection。

**Schema Generation**（主责 4，证据入口 4）：作者 Schema 协议及生成命令从约定的类型产生工具使用的描述；生成 JSON 是结果而非人工同时维护的第二份定义。

可从这里核对：[scripts/gen-engine-schema.mjs](../../../scripts/gen-engine-schema.mjs) · `export function parseCurrentContentSchema`；[src/data-services/authoring/schema/read.ts](../../../src/data-services/authoring/schema/read.ts) · `export function currentContentSchema`。

相关：Datapack Parsing。

**作者声明文档**（主责 3，证据入口 3）：声明文档与项目读取器把文件路径、文档指针、表和实体键关联起来；同一包中的多份实际声明不能简单折叠成文件名。

可从这里核对：[src/data-services/datapack/declared-project.ts](../../../src/data-services/datapack/declared-project.ts) · `export async function readDeclaredLocations`；[src/data-services/datapack/declared-document.ts](../../../src/data-services/datapack/declared-document.ts) · `export function declaredDocumentFacts`。

依赖：Datapack Fragment Decoding。

### Versioned Declarations

版本声明模块以包记录和实体身份定位所选内容，并区分选择历史、替换当前工作稿和生成运行候选。

**作者候选与有效声明**（主责 5，证据入口 5）：候选编译器把被选中的历史声明叠放到对应输入，再根据链接后的有效来源挑出可记账的声明。上次可运行记录只来自本次按当前编辑身份进入组织结果的声明。

可从这里核对：[src/data-services/datapack/content-build.ts](../../../src/data-services/datapack/content-build.ts) · `export function compiledProject`；[src/data-services/datapack/author-leaf-replay.ts](../../../src/data-services/datapack/author-leaf-replay.ts) · `export function decodeLeafAddress`。

依赖：声明版本选择；消费者：AronaClickerRuntime。

**声明版本选择**（主责 5，证据入口 5）：AuthorContentSession 以包记录、纪元和声明键组织当前编辑、上一大版本与上次可运行；切换显示某个声明不冻结整棵编辑树。

可从这里核对：[src/data-services/authoring/content-id.ts](../../../src/data-services/authoring/content-id.ts) · `export function isContentType`；[src/data-services/datapack/author-last-runnable.ts](../../../src/data-services/datapack/author-last-runnable.ts) · `export function authorLastRunnableRange`。

消费者：作者与工作台回归、作者候选与有效声明、版本选择与写入能力。

### Working Copy

「Working Copy」模块为编辑包保存文件基线、差量和未完成输入，用工作修订区分编辑、持久化与构建。

**Authoring Policy**（主责 6，证据入口 7）：作者策略定义允许修改的声明形状与业务操作；解析出的原文、普通声明的创建与建图规则不是可任意拼接的运行指令。

可从这里核对：[src/ui/runtime-editor/world-browser.ts](../../../src/ui/runtime-editor/world-browser.ts) · `const policy = requireContentPolicy(working.table)`；[src/data-services/authoring/content-policy.ts](../../../src/data-services/authoring/content-policy.ts) · `export function requireContentPolicy(`。

依赖：事件与身份基础值；相关：World Working File Fields；消费者：作者表单与声明诊断。

**Definition Editing**（主责 1，证据入口 2）：声明改写工具在指定工作副本与位置上写回合法字段，并保留不能直接提交的输入。

可从这里核对：[src/ui/workspace/pack-working-definitions.ts](../../../src/ui/workspace/pack-working-definitions.ts) · `export function openPackWorkingDefinitions`；[src/data-services/datapack/working-definitions.ts](../../../src/data-services/datapack/working-definitions.ts) · `export function changeWorkingDefinitions`。

依赖：PackWorkingCopies；消费者：Story Declaration Creation、Story Directory File Ordering、Story Identity Changes。

**PackWorkingCopies**（主责 0，证据入口 1）：工作副本集合按包记录管理各自的编辑内容；两个打开的编辑页不必产生两个包副本。

可从这里核对：[src/data-services/datapack/working-copy.ts](../../../src/data-services/datapack/working-copy.ts) · `export class PackWorkingCopies`。

依赖：PackWorkingCopy；消费者：Definition Editing、Working Copy Write Ownership、Working File Text Editor。

**PackWorkingCopy**（主责 4，证据入口 4）：作者工作副本持有当前包的编辑内容。字段编辑、设置编辑与资源定义写入作用于工作副本，不直接修改运行实例。

可从这里核对：[src/data-services/datapack/working-copy.ts](../../../src/data-services/datapack/working-copy.ts) · `export interface PackWorkingCopy`；[src/data-services/datapack/author-switch-draft.ts](../../../src/data-services/datapack/author-switch-draft.ts) · `export function authorSwitchDraftKey`。

依赖：WorkingFieldInput；依赖：作者包组织与发布；消费者：PackWorkingCopies、Story Source Projection、Working Copy Persistence。

**Working Copy Persistence**（主责 4，证据入口 6）：作者保存队列与来源证明固定保存输入并处理并发修订；包文件存储为作者编辑持久化，并不是正式进度槽。

可从这里核对：[src/data-services/datapack/pack-storage.ts](../../../src/data-services/datapack/pack-storage.ts) · `async saveWorkingCopy(copy: PackWorkingCopy`；[src/data-services/datapack/working-copy.ts](../../../src/data-services/datapack/working-copy.ts) · `flush(copy: PackWorkingCopy)`。

依赖：Browser Pack Storage；依赖：PackWorkingCopy；相关：Working Pack Build；消费者：Runtime Reconstruction、Working File Text Editor。

**Working Copy Write Ownership**（主责 0，证据入口 2）：工作副本写入端口核对目标与修订，避免异步回执把后来修改的输入当成旧工作态。

可从这里核对：[src/arona-clicker/runtime/runtime.ts](../../../src/arona-clicker/runtime/runtime.ts) · `private legacyRuntimeWriteBlocked(`；[tests/engineering-modularization/authoring-legacy-writes.test.ts](../../../tests/engineering-modularization/authoring-legacy-writes.test.ts) · `preserves old drafts, package records and Registry`。

依赖：PackWorkingCopies；相关：Applied Content Snapshot；相关：Runtime Content Coordination。

**Working Pack Build**（主责 0，证据入口 1）：工作包构建从冻结输入准备内容和诊断，是否被游戏正式采用另有提交边界。

可从这里核对：[src/data-services/datapack/working-copy.ts](../../../src/data-services/datapack/working-copy.ts) · `export async function buildWorkingPack`。

依赖：Datapack Parsing；依赖：PackSource；依赖：WorkingFieldInput；消费者：Runtime Reconstruction。

**WorkingFieldInput**（主责 0，证据入口 2）：未完成字段输入保留原始文本及编辑上下文；不能解析的文本不应被悄悄当成有效游戏值。

可从这里核对：[src/data-services/datapack/working-definitions.ts](../../../src/data-services/datapack/working-definitions.ts) · `export function resolveWorkingFieldConflict`；[src/data-services/datapack/working-copy.ts](../../../src/data-services/datapack/working-copy.ts) · `export interface WorkingFieldInput`。

消费者：PackWorkingCopy、Working Pack Build、World Working File Fields。

**作者包组织与发布**（主责 4，证据入口 4）：作者组织服务读取关联、标注与发行规则，发行与归档服务选择输出文件；运行候选的组织结果与归档载体有不同消费者。

可从这里核对：[src/data-services/datapack/pack-release.ts](../../../src/data-services/datapack/pack-release.ts) · `export class PackReleaseError`；[src/data-services/archive/archive-writer.ts](../../../src/data-services/archive/archive-writer.ts) · `export class ArchiveWriteError`。

消费者：PackWorkingCopy。

## Authoring UI

「Authoring UI」模块在游戏内提供作者工作台和具体资源工具。工作台协调资源入口和浏览实例，各工具把编辑动作提交到对应作者服务。

### Editor Workbench

「Editor Workbench」模块组合作品资源入口、活动实例、业务投影和布局，协调打开、切换与退出。

**Editor Browse Instances**（主责 9，证据入口 9）：浏览实例服务区分文档身份与各标签自己的选区、视图及返回位置；切换实例不应覆盖另一个实例的输入。

可从这里核对：[src/ui/workspace/browse-instance-manager.ts](../../../src/ui/workspace/browse-instance-manager.ts) · `export class BrowseInstanceManager`；[src/ui/workspace/editor-browse-instances.ts](../../../src/ui/workspace/editor-browse-instances.ts) · `export type EditorBrowseInstanceState`。

消费者：EditorWorkbench、Story Browse Instance State、Story Directory Browse State。

**Editor Explorer**（主责 8，证据入口 9）：编辑器目录树从位置结构计算可见行和筛选投影，点击、展开和滚动保留由对应实例使用；搜索不是重新造一套资源身份。

可从这里核对：[src/ui/workspace/editor-workbench.ts](../../../src/ui/workspace/editor-workbench.ts) · `explorerColumn(ctx: UIContext`；[src/ui/workspace/editor-explorer-service.ts](../../../src/ui/workspace/editor-explorer-service.ts) · `export class EditorExplorerService`。

消费者：EditorWorkbench、剧情引用选择。

**Editor Workspace Frame**（主责 0，证据入口 1）：编辑器外框将注册的栏位安置进统一布局；外框不替代文档提供器编辑领域字段。

可从这里核对：[src/ui/workspace/editor-workspace-frame.ts](../../../src/ui/workspace/editor-workspace-frame.ts) · `export function createEditorWorkspaceColumn(`。

相关：WorkspaceFrame。

**EditorLayoutService**（主责 3，证据入口 3）：编辑器布局服务保存视图和栏宽，壳组件依据可用宽度计算实际布局。折叠控制与文档实体的写权限相互独立。

可从这里核对：[src/ui/workspace/editor-workspace.ts](../../../src/ui/workspace/editor-workspace.ts) · `export class EditorLayoutService`；[src/ui/workspace/editor-dom.ts](../../../src/ui/workspace/editor-dom.ts) · `export function patchEditorDOM`。

依赖：编辑偏好存储；消费者：EditorWorkbench。

**EditorWorkbench**（主责 4，证据入口 4）：EditorWorkbench 注册工具、文档提供器与放置目标；Ribbon 把可用命令投影成组合按钮，不能据图标推断存在一条独立业务管线。

可从这里核对：[src/ui/workspace/editor-workbench.ts](../../../src/ui/workspace/editor-workbench.ts) · `export class EditorWorkbench`；[src/ui/workspace/editor-ribbon.ts](../../../src/ui/workspace/editor-ribbon.ts) · `export function editorToolIcon`。

依赖：Editor Browse Instances；依赖：Editor Explorer；依赖：EditorLayoutService；消费者：UIController。

**Workbench Pack Configuration**（主责 0，证据入口 2）：工作台包配置入口让作者选择包与顺序，只有经过采用流程的结果才成为正式组合。

可从这里核对：[src/ui/workspace/datapack-actions.ts](../../../src/ui/workspace/datapack-actions.ts) · `export function bindDatapackPart(`；[src/ui/workspace/editor-datapack-management.ts](../../../src/ui/workspace/editor-datapack-management.ts) · `export function createPackManagementTool(`。

相关：Pack Configuration Session。

**Working File Text Editor**（主责 1，证据入口 1）：工作文件文本编辑器读写指定包内文件，并以工作副本的保存回执更新状态。

可从这里核对：[src/ui/workspace/pack-working-files.ts](../../../src/ui/workspace/pack-working-files.ts) · `export function openPackWorkingFiles(`。

依赖：PackWorkingCopies；依赖：Working Copy Persistence。

### Story Authoring

「Story Authoring」模块在游戏内高级工作台按包来源定位 Story、Entry 与目录。编辑当前工作文件时使用声明位置和预期修订；目录管理有独立浏览状态，试播在独立游戏实例执行，返回游戏的全量应用由 Runtime 协调。

#### Story Authoring Resources

「Story Authoring Resources」模块按编辑包和当前工作修订组织 Story、Entry 与目录资源。查找和打开保留业务身份及源码声明位置，浏览状态按实例持有。

**Story Browse Instance State**（主责 0，证据入口 2）：故事浏览实例按资源身份维护选择与位置；同一文档的多个视图不应互相覆盖输入现场。

可从这里核对：[src/ui/story-editor/controller.ts](../../../src/ui/story-editor/controller.ts) · `private restoreBrowseInstance(`；[src/ui/story-editor/workspace-session.ts](../../../src/ui/story-editor/workspace-session.ts) · `export function storyBrowseIdentity`。

依赖：Editor Browse Instances；消费者：Story Explorer Resources。

**Story Explorer Resources**（主责 1，证据入口 2）：故事目录资源按当前包来源投影成树节点，资源键与树上的显示位置分别承担不同职责。

可从这里核对：[src/ui/story-editor/controller.ts](../../../src/ui/story-editor/controller.ts) · `const authoringDiagnostics =`；[src/ui/story-editor/sidebar-tree.ts](../../../src/ui/story-editor/sidebar-tree.ts) · `export function buildStoryExplorerNodes`。

依赖：Authoring Project Index；依赖：Story Browse Instance State；依赖：Story Source Projection。

**Story Source Projection**（主责 0，证据入口 2）：剧情来源投影根据包、当前修订和版本选择读取有效声明，而不是无条件使用当前编辑副本。

可从这里核对：[src/ui/story-editor/controller.ts](../../../src/ui/story-editor/controller.ts) · `private readScopedSource(`；[src/ui/story-editor/pack-source.ts](../../../src/ui/story-editor/pack-source.ts) · `export function storySourceContext`。

依赖：PackWorkingCopy；依赖：ProjectRead；消费者：Story Explorer Resources、Story Working File Editing。

**剧情引用选择**（主责 6，证据入口 6）：剧情选择工具在树或快捷输入中定位候选，向调用表单返回引用身份；附加导航组件决定如何显示和跳转。

可从这里核对：[src/ui/story-editor/reference-navi.ts](../../../src/ui/story-editor/reference-navi.ts) · `export function prepareReferenceNavi`；[src/ui/story-editor/local-flag-navi.ts](../../../src/ui/story-editor/local-flag-navi.ts) · `export function renderLocalFlagNaviButton`。

依赖：Editor Explorer。

#### Story Authoring Validation

「Story Authoring Validation」模块严格投影待运行的 Story 定义，在应用入口报告可定位的文件错误。试播使用独立实例验证编辑内容。

**Ordinary Click Text Validation**（主责 0，证据入口 3）：普通点击节点校验要求文案为非空文字；构建过程报告实际出错节点而不是补造文案掩盖问题。

可从这里核对：[src/ui/story-editor/controller.ts](../../../src/ui/story-editor/controller.ts) · `...ordinaryClickButtonTextIssues(fields)`；[src/data-services/datapack/content-build.ts](../../../src/data-services/datapack/content-build.ts) · `ordinaryClickButtonTextIssues(value)`。

相关：Story Click Interactions；消费者：Runtime Reconstruction、Story Definition Projection。

**Story Authoring Preview**（主责 0，证据入口 3）：故事试播按所选作者内容创建独立预览环境；关闭预览不应把其演出进度写成正式游戏进度。

可从这里核对：[src/ui/story-editor/controller.ts](../../../src/ui/story-editor/controller.ts) · `private startAuthoringPreview`；[src/arona-clicker/runtime/runtime.ts](../../../src/arona-clicker/runtime/runtime.ts) · `owner.game.previewStoryWithContent(`。

依赖：GameInstance；依赖：Story Definition Projection；相关：Story Working File Editing。

**Story Definition Projection**（主责 5，证据入口 6）：Story 声明投影把文件中的节点和入口转换为编辑查询可用的模型，并保留校验信息；目录引用与剧情身份使用普通声明来源。

可从这里核对：[src/data-services/registry/registry-story-mutation.ts](../../../src/data-services/registry/registry-story-mutation.ts) · `const result = projectStoryDefinition(value, refs)`；[src/data-services/authoring/story-definition-projection.ts](../../../src/data-services/authoring/story-definition-projection.ts) · `export function projectStoryDefinition`。

依赖：Ordinary Click Text Validation；消费者：Runtime Reconstruction、Story Authoring Preview。

**剧情有效来源与关系分析**（主责 6，证据入口 6）：剧情分析服务从实际选择的有效声明推导引用、潜在调用和 Flag；关系页不应把当前工作稿与历史选择拼成两份事实。

可从这里核对：[src/ui/story-editor/flag-catalog.ts](../../../src/ui/story-editor/flag-catalog.ts) · `export function flagImportKey`；[src/ui/story-editor/relations-view.ts](../../../src/ui/story-editor/relations-view.ts) · `export function renderStoryRelations`。

依赖：Authoring Project Index。

#### Story Directory Authoring

「Story Directory Authoring」模块按来源及 Init 打开剧情目录管理，读取目录定义和逻辑位置。已接工作文件的目录资料与同级顺序提交到实际声明所在文件。

**Story Directory Browse State**（主责 5，证据入口 6）：故事目录浏览器保持树、目录实例及状态，与中栏正在编辑的故事相区别。

可从这里核对：[src/ui/story-editor/controller.ts](../../../src/ui/story-editor/controller.ts) · `createDirectoryBrowseSeed(resource: StoryDirectoryResourceRef`；[src/ui/story-editor/directory-instance.ts](../../../src/ui/story-editor/directory-instance.ts) · `export function storyDirectoryResourceKey`。

依赖：Editor Browse Instances；消费者：Story Directory File Ordering。

**Story Directory File Ordering**（主责 0，证据入口 2）：剧情目录排序将可写同级位置的变化归还对应声明文件，其他来源的排列不应被误写。

可从这里核对：[src/ui/story-editor/controller.ts](../../../src/ui/story-editor/controller.ts) · `private saveWorkingDirectory(`；[src/ui/story-editor/directory-management.ts](../../../src/ui/story-editor/directory-management.ts) · `const editableChildren =`。

依赖：Definition Editing；依赖：Story Directory Browse State。

#### Story Structured Editing

「Story Structured Editing」模块读取工作文件中的当前声明，编辑标题、节点、动作与身份。提交时核对目标位置、当前修订和待修正输入，再通过公共写入口修改文件。

**Story and Entry Text Fields**（主责 0，证据入口 2）：故事和入口的文本表单定位实际声明并提交修改；不同语言文字不是由界面猜测补全。

可从这里核对：[src/ui/story-editor/view.ts](../../../src/ui/story-editor/view.ts) · `data-editor-key="working-description"`；[src/ui/story-editor/controller.ts](../../../src/ui/story-editor/controller.ts) · `const field = target.dataset.storyWorkingField`。

依赖：Story Working File Editing。

**Story Click Interactions**（主责 4，证据入口 6）：剧情互动编辑器提供节点上下文操作、文本与结构输入，作者选中节点后才修改声明。

可从这里核对：[src/ui/story-editor/controller.ts](../../../src/ui/story-editor/controller.ts) · `private editWorkingInspectorInput(`；[src/ui/story-editor/condition-tree-dialog.ts](../../../src/ui/story-editor/condition-tree-dialog.ts) · `export function openConditionTreeDialog(`。

依赖：Story Working File Editing；相关：Ordinary Click Text Validation。

**Story Declaration Creation**（主责 0，证据入口 1）：剧情创建服务在目标包的可用声明文件中生成常规定义，并以真实文件位置衔接后续编辑。

可从这里核对：[src/ui/story-editor/controller.ts](../../../src/ui/story-editor/controller.ts) · `private addWorkingStoryDeclaration(`。

依赖：Definition Editing。

**Story Entry Editing**（主责 4，证据入口 6）：入口编辑服务记录触发、结局与入口字段并按来源写入，正文与入口保持独立身份。

可从这里核对：[src/ui/story-editor/controller.ts](../../../src/ui/story-editor/controller.ts) · `private editWorkingEntryTrigger(`；[src/ui/story-editor/authoring-view.ts](../../../src/ui/story-editor/authoring-view.ts) · `export function renderStoryEntryFields(`。

相关：Working File Condition Editing。

**Story Identity Changes**（主责 0，证据入口 3）：剧情身份修改先定位声明及相关引用，再按文件位置形成更改；名称相同不足以确认同一处写入。

可从这里核对：[src/ui/story-editor/identity.ts](../../../src/ui/story-editor/identity.ts) · `export function planEditorStoryRename`；[src/ui/story-editor/controller.ts](../../../src/ui/story-editor/controller.ts) · `private renameWorkingStory(`。

依赖：Definition Editing。

**Story Node List Editing**（主责 0，证据入口 2）：节点列表工具有序地增删与重排剧情节点，并处理与舞台结构的对应关系。

可从这里核对：[src/ui/story-editor/controller.ts](../../../src/ui/story-editor/controller.ts) · `private insertWorkingDialogue(`；[src/ui/story-editor/property-fields.ts](../../../src/ui/story-editor/property-fields.ts) · `data-story-working-node-body`。

依赖：Definition Editing；依赖：Story Working File Editing。

**Story Operation Editing**（主责 0，证据入口 2）：操作节点编辑器定位当前剧情节点并变更相应的动作声明，运行时再根据合同执行这些动作。

可从这里核对：[src/ui/story-editor/controller.ts](../../../src/ui/story-editor/controller.ts) · `private insertWorkingAction(`；[src/ui/story-editor/property-fields.ts](../../../src/ui/story-editor/property-fields.ts) · `export function renderStoryNodeBasicProperties`。

依赖：Definition Editing；依赖：Story Working File Editing。

**Story Travel Editing**（主责 0，证据入口 2）：剧情转移编辑器区分故事内部转移、世界位置变更和角色目标；编辑声明本身不会移动当前玩家。

可从这里核对：[src/ui/story-editor/controller.ts](../../../src/ui/story-editor/controller.ts) · `private insertWorkingAction(`；[src/ui/story-editor/property-options.ts](../../../src/ui/story-editor/property-options.ts) · `function authoringReferenceOptions(`。

依赖：Authoring Project Index；依赖：Story Working File Editing。

**Story Working File Editing**（主责 22，证据入口 23）：剧情作者组件通过工作文件命令编辑节点、入场、条件、操作与身份；选择链接、展示属性和正式修改使用不同的交互入口。

可从这里核对：[src/ui/story-editor/controller.ts](../../../src/ui/story-editor/controller.ts) · `private workingTargetSource()`；[src/ui/workspace/pack-working-definitions.ts](../../../src/ui/workspace/pack-working-definitions.ts) · `export function openPackWorkingDefinitions`。

依赖：Authoring Project Index；依赖：Definition Editing；依赖：Story Source Projection；消费者：Story Click Interactions、Story Node List Editing、Story Operation Editing。

### Tool Forms

作者表单模块组织基于字段和领域定义的编辑控件，不要求所有表单退化成通用 JSON 编辑器。

**作者表单与声明诊断**（主责 9，证据入口 9）：高级编辑器的字段描述、DSL 表单、初始值和诊断组成可复用的声明输入层，普通字段提交与文档导航各自有边界。

可从这里核对：[src/ui/runtime-editor/form.ts](../../../src/ui/runtime-editor/form.ts) · `export function runtimeEditorFieldViews`；[src/ui/runtime-editor/sections.ts](../../../src/ui/runtime-editor/sections.ts) · `export function editorSections`。

依赖：Authoring Policy。

### Workbench Interaction

编辑交互模块把声明浏览、同一对象的多个视图与领域专属编辑区分开来。

**作者引用与书签**（主责 4，证据入口 4）：引用与书签组件定位编辑目标并记住导航位置，而不是取得目标声明的写入能力。

可从这里核对：[src/ui/workspace/author-navi.ts](../../../src/ui/workspace/author-navi.ts) · `export function storyNaviRows`；[src/ui/workspace/author-bookmarks.ts](../../../src/ui/workspace/author-bookmarks.ts) · `export function bookmarks`。

依赖：Authoring Project Index。

**版本选择与写入能力**（主责 5，证据入口 5）：声明控件将版本选择与可写资格交给同一个领域视图；预览历史时只读，但引用仍按实体身份导航。文件级选择与声明级选择各有实际入口。

可从这里核对：[src/ui/workspace/author-view-save.ts](../../../src/ui/workspace/author-view-save.ts) · `export class AuthorViewSave`；[src/ui/workspace/author-file-versions.ts](../../../src/ui/workspace/author-file-versions.ts) · `export function hasAuthorFileVersionTarget`。

依赖：声明版本选择。

**编辑包维护与诊断**（主责 15，证据入口 15）：维护页面把作者组织、诊断、核查和包配置展示为可操作入口；它与运行采用流程通过作者会话而不是直接改动游戏状态相接。

可从这里核对：[src/ui/workspace/editor-review.ts](../../../src/ui/workspace/editor-review.ts) · `export function renderEditorReviewSection`；[src/ui/workspace/pack-work-state.ts](../../../src/ui/workspace/pack-work-state.ts) · `export const packSelectionHelp`。

依赖：Authoring Project Index。

### World Authoring

「World Authoring」模块在工作台浏览 Init、Area 和 Spot 资源，按包与目标建立实例，并为声明编辑提供当前项目语境。

**World Authoring Projection**（主责 16，证据入口 16）：世界作者工具将 Area、Spot、支付和暴露规则从当前工作文件投影到表单；工作台的显示实例并不是运行中的世界实体。

可从这里核对：[src/ui/runtime-editor/world-browser.ts](../../../src/ui/runtime-editor/world-browser.ts) · `export function renderWorldSessionDetail`；[src/ui/runtime-editor/view.ts](../../../src/ui/runtime-editor/view.ts) · `export function getRuntimeEditorCodexView`。

相关：World Resource Navigation；相关：World Working File Fields。

**World Resource Navigation**（主责 0，证据入口 2）：世界资源导航按包与实体身份定位对应工作台实例；从历史声明点出引用不应复制一套编辑器。

可从这里核对：[src/ui/controller/controller.ts](../../../src/ui/controller/controller.ts) · `createWorldEditorBusinessProjection(worldSource`；[src/ui/runtime-editor/world-browser-provider.ts](../../../src/ui/runtime-editor/world-browser-provider.ts) · `const sourceKey = item.packId`。

依赖：Authoring Project Index；依赖：Editor Browse Instances；相关：World Authoring Projection。

**World Working File Fields**（主责 0，证据入口 2）：世界表单把 Area、Spot 等字段与工作文件中的声明关联起来，提交时以对应实例和来源为准。

可从这里核对：[src/ui/controller/controller.ts](../../../src/ui/controller/controller.ts) · `private worldAuthoringDeclarationUnique(`；[src/ui/runtime-editor/world-browser.ts](../../../src/ui/runtime-editor/world-browser.ts) · `function worldWorkingFields(`。

依赖：Definition Editing；依赖：WorkingFieldInput；相关：Authoring Policy。

**Content Inspector**（主责 15，证据入口 18）：内容编目组件按类型、字段树和语义说明呈现有效定义，让读者查阅实体而不必查看原始结构。

可从这里核对：[src/ui/runtime-editor/view.ts](../../../src/ui/runtime-editor/view.ts) · `export function renderRuntimeEditorCodexParts(`；[src/ui/runtime-editor/actions.ts](../../../src/ui/runtime-editor/actions.ts) · `action === 'runtime-codex'`。

相关：Registry。

**Payment Editor**（主责 0，证据入口 2）：设施支付表单把可表示的购买与升级选项写回工作文件；复杂费用不能因为普通输入框显示不下而被静默改写。

可从这里核对：[src/ui/runtime-editor/actions.ts](../../../src/ui/runtime-editor/actions.ts) · `if (spot.unsupportedPaymentOptionPaths?.length)`；[src/ui/runtime-editor/collections.ts](../../../src/ui/runtime-editor/collections.ts) · `export function renderPaymentOptionList(`。

相关：Economy Definitions。

**Runtime Content Coordination**（主责 12，证据入口 14）：运行内容协调器、配置会话和规则订阅分别连接内容查询、启用顺序、运行效果与可重试操作；它们不等同于作者稿的永久保存。

可从这里核对：[src/arona-clicker/runtime/runtime.ts](../../../src/arona-clicker/runtime/runtime.ts) · `applyRuntimeWorldDraft(draft: RuntimeWorldDraft)`；[src/arona-clicker/services/world/runtime-world-content-coordinator.ts](../../../src/arona-clicker/services/world/runtime-world-content-coordinator.ts) · `export class RuntimeWorldContentCoordinator`。

相关：Working Copy Write Ownership。

**Working File Condition Editing**（主责 6，证据入口 8）：条件表单共同编辑声明中的条件树；局部字段编辑器负责具体叶值，并不拥有整个剧情。

可从这里核对：[src/ui/story-editor/controller.ts](../../../src/ui/story-editor/controller.ts) · `private editWorkingEntryTrigger(`；[src/ui/runtime-editor/world-browser.ts](../../../src/ui/runtime-editor/world-browser.ts) · `const editEnterCondition =`。

依赖：Definition Editing；相关：ModalManager；相关：Story Entry Editing。

## Content

「Content」模块管理包读取合同、包库、启用顺序与运行定义。Registry 提供游戏当前采用的定义和索引。

### Authored Game Content

内置内容模块把编写游戏定义的 TypeScript 作者资料与读取发布版的入口分开，避免把内容样例误读为引擎实现。

**地图与训练示例内容**（主责 16，证据入口 16）：玩法 B 和训练的 TypeScript 内容定义展示地图、卡牌、状态和效果怎样填入既有合同；它们既不是默认世界轮次，也不是独立的引擎框架。

可从这里核对：[src/arona-clicker/content/gameplay-b/gameplay-b-map-datapack.ts](../../../src/arona-clicker/content/gameplay-b/gameplay-b-map-datapack.ts) · `export const gameplayBCardModifierExampleMap`；[src/arona-clicker/content/gameplay-b/variant-training-content.ts](../../../src/arona-clicker/content/gameplay-b/variant-training-content.ts) · `export const VARIANT_TRAINING_VARIANT_ID`。

依赖：声明构造器。

**基础包编写与发行来源**（主责 31，证据入口 31）：基础包的 TypeScript 作者源组合世界、角色、经济、成长和主题定义；发布快照的读取与测试样例入口在覆盖表中单列。

可从这里核对：[src/data/base/datapack.ts](../../../src/data/base/datapack.ts) · `export const baseDatapack`；[src/arona-clicker/content/index.ts](../../../src/arona-clicker/content/index.ts) · `export const DEFAULT_INIT_ID`。

依赖：数据包领域合同。

**声明构造器**（主责 26，证据入口 26）：定义工厂把常用作者参数变成普通声明，而不是另一种内容协议；游戏和引擎工厂分别提供领域和基础表达式的构件。

可从这里核对：[src/engine/def-factory/expr.ts](../../../src/engine/def-factory/expr.ts) · `export const value`；[src/engine/def-factory/extra.ts](../../../src/engine/def-factory/extra.ts) · `export const extra`。

消费者：地图与训练示例内容、故事目录与作者剧情。

**故事目录与作者剧情**（主责 16，证据入口 16）：内置剧情作者资料提供剧情、入口、闲聊池与章节目录。它们是供运行时和编辑器消费的数据定义，不是播放服务本身。

可从这里核对：[src/arona-clicker/content/story/stories.ts](../../../src/arona-clicker/content/story/stories.ts) · `export const baseStories`；[src/arona-clicker/content/story/story-pools.ts](../../../src/arona-clicker/content/story/story-pools.ts) · `export const basePassivePools`。

依赖：声明构造器。

### Datapack Sources

「Datapack Sources」模块以文件相对路径、文本与二进制来源描述包输入，供解析器和作者工具读取。

**Datapack Fragment Decoding**（主责 1，证据入口 2）：分片解码器识别声明表及单例，将具体文件转成结构化输入。

可从这里核对：[src/data-services/datapack/project-source.ts](../../../src/data-services/datapack/project-source.ts) · `parseFragmentValue(entry.path, structuredClone(raw))`；[src/data-services/datapack/fragment-parser.ts](../../../src/data-services/datapack/fragment-parser.ts) · `export function parseFragmentValue`。

相关：ReferenceIndex；消费者：Datapack Parsing、ProjectRead、作者声明文档。

**Datapack Manifest**（主责 4，证据入口 5）：清单解析器读取包身份、版本及声明范围，分片解析器再识别各表内容；两者共同界定包输入而不是编辑器状态。

可从这里核对：[src/data-services/datapack/manifest.ts](../../../src/data-services/datapack/manifest.ts) · `export interface PackManifest`；[src/data-services/datapack/pack-parser.ts](../../../src/data-services/datapack/pack-parser.ts) · `const manifestEntry = entries.find(`。

相关：PackManager。

**Datapack Parsing**（主责 1，证据入口 1）：包解析器按来源读取清单及分片，组织数据包输入，不承担玩家进度恢复职责。

可从这里核对：[src/data-services/datapack/pack-parser.ts](../../../src/data-services/datapack/pack-parser.ts) · `export async function parsePack(`。

依赖：Datapack Fragment Decoding；相关：Schema Generation；消费者：Working Pack Build、公共界面工具。

**PackSource**（主责 4，证据入口 5）：包来源服务把作者文件、导入物和快照转为统一读取入口，同时保留文件身份；已经编译的包不虚构磁盘文件。

可从这里核对：[src/data-services/datapack/project-source.ts](../../../src/data-services/datapack/project-source.ts) · `export async function readProject`；[src/data-services/datapack/source.ts](../../../src/data-services/datapack/source.ts) · `export interface PackSource`。

消费者：ProjectRead、Working Pack Build。

### Definition Resolution

「Definition Resolution」模块依据装载顺序形成运行有效定义，提供查询索引及定义完整性检查。

**Character Definitions**（主责 0，证据入口 2）：角色、差分和角色档案的定义共同描述可制作的人物内容；玩家已获得谁仍由运行状态记录。

可从这里核对：[src/data-services/contracts/character-data.ts](../../../src/data-services/contracts/character-data.ts) · `export interface CharacterData`；[src/data-services/contracts/character-variant.ts](../../../src/data-services/contracts/character-variant.ts) · `export interface CharacterVariantDef`。

相关：Roster Progression。

**Content Assets**（主责 3，证据入口 5）：图片存储与 Pic 解析器将已登记的图片定义解析为可呈现来源。包中的字节与页面实际展示的 URL 不是同一对象。

可从这里核对：[src/data-services/assets/pic-service.ts](../../../src/data-services/assets/pic-service.ts) · `export class PicService`；[src/arona-clicker/runtime/runtime-installation.ts](../../../src/arona-clicker/runtime/runtime-installation.ts) · `game.pics.register(mod, entries)`。

相关：Applied Content Snapshot。

**Cross-pack Validation**（主责 0，证据入口 2）：内容构建对组合后的有效定义执行跨包校验；单个文件结构合法不代表整个组合的引用都可用。

可从这里核对：[src/arona-clicker/runtime/runtime.ts](../../../src/arona-clicker/runtime/runtime.ts) · `private validatePackDatapacks(`；[src/data-services/registry/registry.ts](../../../src/data-services/registry/registry.ts) · `validateAreaMapRefs(): void`。

依赖：Registry；相关：Applied Content Snapshot。

**Definition Source Layers**（主责 0，证据入口 2）：定义链接器从来源有序的声明计算有效项，同时保留作者定位信息。实体 ID、来源记录与文件中的位置分别回答不同问题。

可从这里核对：[src/arona-clicker/runtime/runtime.ts](../../../src/arona-clicker/runtime/runtime.ts) · `private validatePackDatapacks(`；[src/data-services/registry/registry.ts](../../../src/data-services/registry/registry.ts) · `spotOwnerOf(spotId: string)`。

依赖：Registry；相关：DefinitionCatalog。

**Economy Definitions**（主责 0，证据入口 3）：经济声明定义资源钱包归属、物品、费用与商品；运行时的支付事务依据这些定义处理玩家余额。

可从这里核对：[src/data-services/contracts/common.ts](../../../src/data-services/contracts/common.ts) · `interface ResourceDefinition`；[src/data-services/contracts/cost.ts](../../../src/data-services/contracts/cost.ts) · `export interface PaymentOptionDef`。

相关：Payment Editor；相关：PaymentService；相关：Resource Balances。

**Map and Operation Definitions**（主责 0，证据入口 2）：玩法地图和作战声明分别规定局内地图、行动及作战事件，不能依据两者都有 Run 就合并其存档合同。

可从这里核对：[src/data-services/contracts/operation.ts](../../../src/data-services/contracts/operation.ts) · `export interface OperationEventContentDef`；[src/data-services/contracts/gameplay-map.ts](../../../src/data-services/contracts/gameplay-map.ts) · `export interface GameplayMapDef`。

相关：MapRun。

**Registry**（主责 18，证据入口 18）：Registry 接收有效内容并提供运行时定义查询；区域和剧情的引用校验基于已装载的声明，而不是页面当前打开的实体。

可从这里核对：[src/data-services/registry/registry.ts](../../../src/data-services/registry/registry.ts) · `export class Registry`；[src/data-services/registry/registry-validate.ts](../../../src/data-services/registry/registry-validate.ts) · `export class RegistryError`。

依赖：Story Entry Activation Validation；相关：Content Inspector；相关：DefinitionCatalog；消费者：Cross-pack Validation、Definition Source Layers、Runtime Reconstruction。

**Story Definitions**（主责 0，证据入口 3）：剧情定义包含节点、入口和闲聊池等不同声明；剧情正文并不自动规定每个入口何时可触发。

可从这里核对：[src/data-services/contracts/story.ts](../../../src/data-services/contracts/story.ts) · `export interface StoryDef extends`；[src/data-services/contracts/story-node.ts](../../../src/data-services/contracts/story-node.ts) · `export interface StoryNodeDocument`。

相关：Story Entry Activation Validation。

**Story Entry Activation Validation**（主责 0，证据入口 3）：入口校验器检查主动或被动入口的字段与激活约束；这是内容检查，不是一次实际播放。

可从这里核对：[src/ui/story-editor/entry-activation.ts](../../../src/ui/story-editor/entry-activation.ts) · `validateStoryEntryActivation(candidate`；[src/data-services/validation/story-entry.ts](../../../src/data-services/validation/story-entry.ts) · `export function validateStoryEntryActivation`。

相关：Story Definitions；消费者：Registry。

**World Definitions**（主责 0，证据入口 2）：世界、区域和设施声明给出游戏可用的位置及设施；某玩家首次抵达或拥有设施是运行事实。

可从这里核对：[src/data-services/contracts/world.ts](../../../src/data-services/contracts/world.ts) · `export interface InitDef`；[src/data-services/contracts/area-map.ts](../../../src/data-services/contracts/area-map.ts) · `export interface AreaMapDef`。

相关：Registry。

**声明业务校验**（主责 10，证据入口 10）：声明校验器验证地图效果、剧情节点、延续与运行 Flags 的结构和引用；规范化器在运行前把地图程序转换成统一形状。

可从这里核对：[src/data-services/validation/story-entry.ts](../../../src/data-services/validation/story-entry.ts) · `export class StoryEntryError`；[src/data-services/validation/story-run-flags.ts](../../../src/data-services/validation/story-run-flags.ts) · `export const validStoryFlagName`。

消费者：玩法局内遭遇。

**数据包领域合同**（主责 33，证据入口 33）：数据包合同定义资源、角色、剧情、区域、地图和商店的可编写字段；合同本身不会在运行时支付、移动或播出剧情。

可从这里核对：[src/data-services/contracts/pic.ts](../../../src/data-services/contracts/pic.ts) · `export function parsePicId`；[src/data-services/contracts/cost.ts](../../../src/data-services/contracts/cost.ts) · `export type CostItem`。

依赖：引擎端口与身份类型；消费者：基础包编写与发行来源。

### Package Management

「Package Management」模块登记包记录，管理启用顺序与依赖，保存可恢复的包库和已采用组合。

**Browser Pack Storage**（主责 1，证据入口 3）：浏览器包存储持久化包记录；作者文件、正式采用头和游戏检查点分别有自己的写入归属。

可从这里核对：[src/ui/main.ts](../../../src/ui/main.ts) · `await library.restore(packStore)`；[src/data-services/datapack/pack-storage.ts](../../../src/data-services/datapack/pack-storage.ts) · `function decodeSnapshot(`。

依赖：Applied Content Snapshot；消费者：Application Startup、Working Copy Persistence。

**Pack Configuration Session**（主责 0，证据入口 1）：配置会话维护待启用的包和应用顺序，并将草案与正式接受的配置分开。

可从这里核对：[src/arona-clicker/services/runtime/pack-configuration-session.ts](../../../src/arona-clicker/services/runtime/pack-configuration-session.ts) · `export class PackConfigurationSession`。

相关：Workbench Pack Configuration；消费者：Application Startup。

**PackageLibrary**（主责 1，证据入口 1）：包库向宿主提供已登记的包记录、启用顺序及对应的作者源。

可从这里核对：[src/data-services/datapack/package-library.ts](../../../src/data-services/datapack/package-library.ts) · `export class PackageLibrary`。

依赖：Applied Content Snapshot；依赖：PackManager；依赖：StoredPack。

**PackManager**（主责 3，证据入口 3）：包管理器与包库维护包记录、依赖顺序与来源；准备启用哪些包是配置决策，生成正式采用头是后续提交。

可从这里核对：[src/data-services/datapack/pack-manager.ts](../../../src/data-services/datapack/pack-manager.ts) · `export class PackManager {`；[src/data-services/datapack/dependency-order.ts](../../../src/data-services/datapack/dependency-order.ts) · `export function dependencyOrder`。

相关：Datapack Manifest；消费者：PackageLibrary。

**StoredPack**（主责 0，证据入口 1）：StoredPack 标识包库登记的一份包记录；玩家正在编辑的某次文件修订用另一身份表示。

可从这里核对：[src/data-services/datapack/pack-manager.ts](../../../src/data-services/datapack/pack-manager.ts) · `export interface StoredPack`。

消费者：PackageLibrary。

## Engine

「Engine」模块执行条件和数值求值、事件、效果、触发、可挂卸贡献及 Tick 计算，通过产品提供的查询和写入端口协作。

### Events and Effects

「Events and Effects」模块分派游戏事件，以触发规则匹配条件后解释效果，再把领域请求交给相应产品端口。

**Affector Contributions**（主责 0，证据入口 2）：已挂载的影响实例给产量、效果或功能提供有效贡献；卸载来源时，贡献也必须退出。

可从这里核对：[src/engine/expression/game-num.ts](../../../src/engine/expression/game-num.ts) · `syncAffectorProjection`；[src/arona-clicker/services/world/spot-functionality.ts](../../../src/arona-clicker/services/world/spot-functionality.ts) · `export class SpotFunctionalitySystem`。

相关：AffectorEngine；相关：Spot Functionality。

**AffectorEngine**（主责 3，证据入口 3）：AffectorEngine 挂载和撤走影响来源，按条件刷新有效贡献。

可从这里核对：[src/engine/effect/affector-engine.ts](../../../src/engine/effect/affector-engine.ts) · `export class AffectorEngine`；[src/engine/effect/affector-text.ts](../../../src/engine/effect/affector-text.ts) · `export function describeValueExpression`。

依赖：ConditionSystem；相关：Affector Contributions；消费者：公开入口与类型出口。

**EffectEngine**（主责 1，证据入口 3）：效果执行器解释声明式效果并交给相应的写入端口或运行端口；触发器和持续影响通过自己的注册生命周期与其协作。

可从这里核对：[src/engine/effect/effect-engine.ts](../../../src/engine/effect/effect-engine.ts) · `export class EffectEngine`；[src/arona-clicker/state/effect-ops.ts](../../../src/arona-clicker/state/effect-ops.ts) · `export function applyEffect(this: EffectMutationPort`。

消费者：Enhancements、Inventory、Spot Purchase and Upgrade。

**EventBus**（主责 1，证据入口 1）：事件总线在实例内按事件分发通知；基础 ID、标签、主题默认值和种子随机工具为引擎提供无界面依赖的基础语义。

可从这里核对：[src/engine/core/event-bus.ts](../../../src/engine/core/event-bus.ts) · `export class EventBus`。

消费者：Chat Flow、Production Invalidation、Runtime Wiring。

**TriggerSystem**（主责 2，证据入口 2）：触发器在事件到达时匹配当前注册与条件，再请求执行效果。

可从这里核对：[src/engine/effect/trigger-system.ts](../../../src/engine/effect/trigger-system.ts) · `export class TriggerSystem`；[src/engine/effect/event-driven-reactor.ts](../../../src/engine/effect/event-driven-reactor.ts) · `export abstract class EventDrivenReactor`。

依赖：ConditionSystem；依赖：EffectEngine；依赖：EventBus。

**事件与身份基础值**（主责 11，证据入口 11）：引擎基础值工具定义实体 ID、标签、颜色与诊断标识的操作。事件总线所在目录还含这些基础类型，不能把它们都称作事件分派。

可从这里核对：[src/engine/core/tag.ts](../../../src/engine/core/tag.ts) · `export const TAG_MOD`；[src/engine/core/color.ts](../../../src/engine/core/color.ts) · `export const THEME_LIGHTNESS_THRESHOLD`。

消费者：Authoring Policy。

**引擎端口与身份类型**（主责 37，证据入口 37）：引擎合同定义规则求值、故事播放、效果回执、状态读写及事件的接口。领域服务实现端口，规则模块不依赖游戏页面。

可从这里核对：[src/engine/types/ids.ts](../../../src/engine/types/ids.ts) · `export type InitId`；[src/engine/types/theme.ts](../../../src/engine/types/theme.ts) · `export type ThemeToken`。

消费者：数据包领域合同。

### Expressions and Production

「Expressions and Production」模块用条件和值表达式计算状态相关结果，分层计算产量并在帧推进中交由宿主结算。

**ConditionDepIndex**（主责 1，证据入口 2）：条件依赖索引维护事件与受影响判断的对应，帮助系统避免无关重算。

可从这里核对：[src/engine/expression/condition-deps.ts](../../../src/engine/expression/condition-deps.ts) · `export class ConditionDepIndex`；[src/engine/visibility/visibility-index.ts](../../../src/engine/visibility/visibility-index.ts) · `new ConditionDepIndex<EntityKey>()`。

相关：ConditionSystem。

**ConditionSystem**（主责 1，证据入口 1）：条件系统使用显式读取端口解释条件，不自行更改玩家余额。

可从这里核对：[src/engine/expression/condition-system.ts](../../../src/engine/expression/condition-system.ts) · `export class ConditionSystem`。

相关：ConditionDepIndex；消费者：AffectorEngine、PaymentService、Spot Purchase and Upgrade。

**Extra**（主责 7，证据入口 8）：Extra 工具集构造、读取、合并并校验带路径的扩展值，为规则表达式提供输入，不承载通用前端配置。

可从这里核对：[src/engine/extra/extra-path.ts](../../../src/engine/extra/extra-path.ts) · `export function getAtPath(`；[src/engine/extra/extra-merge.ts](../../../src/engine/extra/extra-merge.ts) · `export function mergeExtra(`。

相关：ValueSystem。

**Funclet**（主责 1，证据入口 3）：函数定义执行器按 ID 取得可重复使用的数值规则，独立于 UI 的输入控件。

可从这里核对：[src/engine/expression/value-system.ts](../../../src/engine/expression/value-system.ts) · `读取 funclet 定义`；[src/engine/expression/game-num-build.ts](../../../src/engine/expression/game-num-build.ts) · `export function exprResourceDepsOf(`。

相关：ValueSystem。

**GameNumSystem**（主责 6，证据入口 7）：产率与条件求值模块组织表达式、依赖、标签和资源读取。生产式的依赖变化与余额最终落在哪个钱包是不同问题。

可从这里核对：[src/engine/system/tick-system.ts](../../../src/engine/system/tick-system.ts) · `this.numbers.evaluateResourceGain(`；[src/engine/expression/game-num.ts](../../../src/engine/expression/game-num.ts) · `export class GameNumSystem`。

相关：Production Invalidation；消费者：TickSystem。

**Production Invalidation**（主责 0，证据入口 2）：生产系统按表达式依赖和有效来源使缓存失效，下一次计算使用新的状态；设施经理玩法不是现行失效条件。

可从这里核对：[src/engine/expression/game-num.ts](../../../src/engine/expression/game-num.ts) · `onResourceChanged(resource: string)`；[src/engine/expression/game-num-build.ts](../../../src/engine/expression/game-num-build.ts) · `export function buildResourceGain(`。

依赖：EventBus；相关：GameNumSystem。

**TickSystem**（主责 1，证据入口 1）：TickSystem 驱动在线 tick 的产出与事件。离线压缩收益有独立的时间窗和结算边界，不通过补跑一串 UI 帧获得。

可从这里核对：[src/engine/system/tick-system.ts](../../../src/engine/system/tick-system.ts) · `export class TickSystem`。

依赖：EventBus；依赖：GameNumSystem；依赖：StateMutationService。

**ValueSystem**（主责 3，证据入口 3）：值求值器从调用上下文取值，并使用资源读取器和统计表达式解释参数。

可从这里核对：[src/engine/expression/value-system.ts](../../../src/engine/expression/value-system.ts) · `export class ValueSystem`；[src/engine/expression/stat-dsl.ts](../../../src/engine/expression/stat-dsl.ts) · `export function isFlowMetric`。

相关：Extra；相关：Funclet；消费者：PaymentService。

**StatsService**（主责 3，证据入口 3）：统计服务记录实际发生的领域变化，并按归属提供查询；展示预期产量或打开支付预览不能制造实际消费记录。

可从这里核对：[src/engine/stats/stats.ts](../../../src/engine/stats/stats.ts) · `export class StatsService`；[src/engine/stats/world-tilt.ts](../../../src/engine/stats/world-tilt.ts) · `export const WORLD_TILT_TAIL_DIGITS`。

相关：TagStats；消费者：StateMutationService。

**TagStats**（主责 1，证据入口 2）：标签统计服务保存已收录实体及其标签，供规则按标签查询与计数。

可从这里核对：[src/engine/stats/tag-stats.ts](../../../src/engine/stats/tag-stats.ts) · `export class TagStatService`；[src/arona-clicker/runtime/runtime-wiring.ts](../../../src/arona-clicker/runtime/runtime-wiring.ts) · `g.tagStatService = new TagStatService(`。

相关：StatsService。

**VisibilityEngine**（主责 4，证据入口 4）：可见性引擎根据揭示规则维护可见结果和依赖索引；它不负责界面如何绘制已揭示内容。

可从这里核对：[src/engine/visibility/visibility-engine.ts](../../../src/engine/visibility/visibility-engine.ts) · `export class VisibilityEngine`；[src/engine/visibility/reveal.ts](../../../src/engine/visibility/reveal.ts) · `export function existenceTriggers`。

依赖：ConditionSystem。

## Engineering and Verification

工程与验证模块定义项目如何打包、交付、审查与复现问题，它不持有玩家状态。

### Build and Maintenance

构建维护模块把作者声明、发布包、Schema 与文档检查连接到仓库的实际命令。

**Development Bootstrap**（主责 12，证据入口 12）：开发入口和诊断面板在独立的场景里暴露开发命令、帧检查或示例包；这些工具不能证明正式游戏数据库已经启动。

可从这里核对：[src/ui/development/area-map-demo.ts](../../../src/ui/development/area-map-demo.ts) · `export async function mountAreaMapDemo`；[src/ui/development/dev-navigation.ts](../../../src/ui/development/dev-navigation.ts) · `export function devNavigationRequestFromSearch`。

依赖：Application Startup。

**发行内容同步**（主责 8，证据入口 8）：包输出与同步脚本把作者资料转为发行分册和内置包，并检查仓库里的预生成产物是否匹配。

可从这里核对：[scripts/base-datapack-export.mjs](../../../scripts/base-datapack-export.mjs) · `export async function prepareBaseExports`；[scripts/migrate-story-content.mjs](../../../scripts/migrate-story-content.mjs) · `export function convertSourceText`。

消费者：构建与测试配置。

**工程边界与任务登记**（主责 12，证据入口 12）：工程脚本检查架构、文档、工作结构和链接，辅助审查源码依赖；Task 状态不能代替运行证据。

可从这里核对：[scripts/archive-docs.mjs](../../../scripts/archive-docs.mjs) · `export async function add`；[scripts/work-structure.mjs](../../../scripts/work-structure.mjs) · `export const taskName`。

消费者：构建与测试配置。

**构建与测试配置**（主责 4，证据入口 4）：工程配置指定依赖、Vite 入口、编译目标以及测试环境；这些键不属于游戏存档或内容定义。

可从这里核对：[package.json](../../../package.json)；[tsconfig.json](../../../tsconfig.json)。

依赖：发行内容同步；依赖：回归执行与测试清单；依赖：工程边界与任务登记。

### Development Evidence

验证证据模块区分自动断言、浏览器操作、测试夹具和测量工具，以便读者知道不同证据可以证明什么。

**作者与工作台回归**（主责 72，证据入口 66）：作者与工作台回归套件检查文档、声明来源、视图状态和 UI 行为。测试辅助文件提供夹具，而不是业务实现。

可从这里核对：[tests/ui/theme/selector-theme.test.ts](../../../tests/ui/theme/selector-theme.test.ts) · `describe('选择页动态主题投影`；[tests/ui/theme/header-brand-color.test.ts](../../../tests/ui/theme/header-brand-color.test.ts) · `describe('header brand background text color`。

依赖：声明版本选择。

**内容与采用回归**（主责 18，证据入口 18）：内容与采用套件覆盖作者资料到准备内容、采用头与恢复的边界；断言验证已有的失败反例而不是宣布所有组合都已通过。

可从这里核对：[tests/data/datapack/pack-parser.test.ts](../../../tests/data/datapack/pack-parser.test.ts) · `describe('parsePack`；[tests/data/area-map/area-map-pack.test.ts](../../../tests/data/area-map/area-map-pack.test.ts) · `test('real fragmented ZIP retains AreaMap content and finalizes circular navigation references`。

依赖：GameCommands。

**回归执行与测试清单**（主责 11，证据入口 11）：测试运行器、资产清单与摘要脚本负责发现套件、汇总结果，工具测试核对这些流程而非玩家交互。

可从这里核对：[scripts/regression-assets.mjs](../../../scripts/regression-assets.mjs) · `export function buildInventory`；[scripts/test-output-summary.mjs](../../../scripts/test-output-summary.mjs) · `export function parseTestOutput`。

消费者：构建与测试配置。

**引擎与跨域回归**（主责 66，证据入口 57）：引擎与跨域套件检查命令、领域提交、离线结算、游戏进展及服务之间的集成，夹具提供可复现输入。

可从这里核对：[tests/engine/story/story-test-fixtures.ts](../../../tests/engine/story/story-test-fixtures.ts) · `export function finishWelcome`；[tests/engine/theme/user-theme-service.test.ts](../../../tests/engine/theme/user-theme-service.test.ts) · `describe('UserThemeService：Affector 能力闸门与全局保存`。

依赖：离线窗口与压缩收益。

**浏览器验收与性能探针**（主责 12，证据入口 12）：浏览器探针操作正式 UI 或受控场景，记录采用、主题、历史选择及性能等证据；脚本存在不代表本次已经实际执行。

可从这里核对：[scripts/browser/adoption-ui-proof.mjs](../../../scripts/browser/adoption-ui-proof.mjs) · `export async function runAdoptionUiProof`；[scripts/browser/editor-theme-proof.mjs](../../../scripts/browser/editor-theme-proof.mjs) · `export async function runEditorThemeProof`。

相关：构建与测试配置。

## Game Runtime

「Game Runtime」模块推进玩家状态、世界线、资源交易、角色、剧情和玩法会话。领域服务读取当前定义并通过语义操作提交结果。

### Characters and Progression

「Characters and Progression」模块按角色身份和差分提供可用性与培养流程，区分当前培养视图和已提交的成长。

**Affection Progression**（主责 1，证据入口 1）：好感系统从配置计算经验和等级边界，再把结果交还写入流程。

可从这里核对：[src/arona-clicker/services/character/affection-system.ts](../../../src/arona-clicker/services/character/affection-system.ts) · `export function affectionLevelCapOf`。

消费者：Roster Progression。

**Color Equipment**（主责 8，证据入口 9）：色彩、装备、培养及强化服务根据玩家进度与有效定义计算可用选项，并把已装备与仅解锁的内容区分开。

可从这里核对：[src/arona-clicker/state/state-mutation-service.ts](../../../src/arona-clicker/state/state-mutation-service.ts) · `entry.colorEquipment = equipmentId;`；[src/arona-clicker/services/progression/color-equipment-system.ts](../../../src/arona-clicker/services/progression/color-equipment-system.ts) · `export class ColorEquipmentSystem`。

依赖：StateMutationService。

**Enhancements**（主责 1，证据入口 1）：强化服务校验效果与玩家已有状态，经领域提交更新拥有记录；购买预览不会自行生效。

可从这里核对：[src/arona-clicker/services/progression/enhancement-service.ts](../../../src/arona-clicker/services/progression/enhancement-service.ts) · `export class EnhancementService`。

依赖：EffectEngine；依赖：StateMutationService。

**Roster Progression**（主责 12，证据入口 13）：角色和差分服务结合可用定义、队伍、星级与培养状态查询玩家拥有的成员；角色定义与玩家经历分属不同对象。

可从这里核对：[src/arona-clicker/services/character/roster-system.ts](../../../src/arona-clicker/services/character/roster-system.ts) · `export class RosterSystem`；[src/arona-clicker/services/progression/cultivate-system.ts](../../../src/arona-clicker/services/progression/cultivate-system.ts) · `export function resolveVariantLevelCap`。

依赖：Affection Progression；相关：Character Definitions；相关：Contacts Workspace。

**Variant Training Scenario**（主责 7，证据入口 8）：差分训练与转译服务处理训练场景、差分身份和可转换条件；差分不是同名角色的展示别名。

可从这里核对：[src/arona-clicker/runtime/runtime-game-instance.ts](../../../src/arona-clicker/runtime/runtime-game-instance.ts) · `enterVariantTraining(spotId:`；[src/arona-clicker/services/character/variant-training-scenario.ts](../../../src/arona-clicker/services/character/variant-training-scenario.ts) · `export function prepareVariantTrainingScenario`。

依赖：MapRun；消费者：Variant Training Entry UI。

**角色全局经历**（主责 1，证据入口 1）：角色历史按玩家的全局归属关联角色与差分，并校验定义来源；更换世界轮次不等于新建角色历史。

可从这里核对：[src/arona-clicker/state/character-history.ts](../../../src/arona-clicker/state/character-history.ts) · `export const characterHistoryKey`。

消费者：StateMutationService。

### Game Economy

「Game Economy」模块处理支付、商店、物品及招募结算，把选定成本和结果交给状态写入服务。

**GachaService**（主责 4，证据入口 4）：抽取服务根据池、随机源与领域结算生成结果；掉落和物品服务维护奖励与背包，不由商店界面自行补发。

可从这里核对：[src/arona-clicker/services/economy/gacha-service.ts](../../../src/arona-clicker/services/economy/gacha-service.ts) · `export class GachaService`；[src/arona-clicker/services/economy/gacha-random.ts](../../../src/arona-clicker/services/economy/gacha-random.ts) · `export function isGachaPoolProgress`。

依赖：StateMutationService。

**Inventory**（主责 2，证据入口 3）：库存和掉落服务依据物品及掉落定义组织可用物与奖励，背包写入由领域端口实施。

可从这里核对：[src/arona-clicker/runtime/runtime-commands.ts](../../../src/arona-clicker/runtime/runtime-commands.ts) · `useItem: itemId => game.items.useItem(itemId)`；[src/arona-clicker/services/economy/item-service.ts](../../../src/arona-clicker/services/economy/item-service.ts) · `export class ItemService`。

依赖：EffectEngine；依赖：StateMutationService；消费者：Map Encounter Settlement。

**PaymentService**（主责 8，证据入口 8）：支付服务先确认成本与扣款账户，再由交易边界处理扣除与联动；支付选项的展示值不等于实际扣除回执。

可从这里核对：[src/arona-clicker/services/economy/payment-service.ts](../../../src/arona-clicker/services/economy/payment-service.ts) · `export class PaymentService`；[src/arona-clicker/services/economy/payment-accounts.ts](../../../src/arona-clicker/services/economy/payment-accounts.ts) · `export function bindPaymentAccount`。

依赖：ConditionSystem；依赖：ValueSystem；相关：Economy Definitions；消费者：Spot Purchase and Upgrade。

**Resource Balances**（主责 1，证据入口 2）：资源定义为每种资源指定 Global 或 InitRun 钱包。读取器先解析具有所有者身份的地址，再读取单一余额桶；它不会把两者相加。

可从这里核对：[src/arona-clicker/state/resource-balances.ts](../../../src/arona-clicker/state/resource-balances.ts) · `export function resolveResourceAddress`；[src/arona-clicker/services/world/init-service.ts](../../../src/arona-clicker/services/world/init-service.ts) · `getResourceAmount(resourceId: string)`。

相关：Economy Definitions；消费者：Runtime Wiring、离线窗口与压缩收益。

**Shop Settlement**（主责 2，证据入口 2）：ShopService 处理当前商店会话和选中的购买意图；支付资格、库存变更和实际反馈以领域回执为准。

可从这里核对：[src/arona-clicker/services/economy/shop-service.ts](../../../src/arona-clicker/services/economy/shop-service.ts) · `export class ShopService`；[src/arona-clicker/contracts/economy/shop-query.ts](../../../src/arona-clicker/contracts/economy/shop-query.ts) · `export interface ShopCartLine`。

依赖：StateMutationService；相关：Shop Workspace。

### Game State

「Game State」模块保存玩家进度、当前世界线及跨世界线数据，通过状态写入和快照规则提交与恢复。

**Game Save**（主责 13，证据入口 14）：游戏检查点由当前格式的编解码器检查，并通过采用身份恢复不同领域的数据。一个可解析的对象不必然适用于当前游戏。

可从这里核对：[src/arona-clicker/runtime/runtime-save.ts](../../../src/arona-clicker/runtime/runtime-save.ts) · `export function restoreFromSave`；[src/arona-clicker/runtime/runtime-save-codec.ts](../../../src/arona-clicker/runtime/runtime-save-codec.ts) · `export function buildSaveData`。

依赖：PlayerState；相关：InitSnapshot；相关：MapRun Checkpoint。

**InitSnapshot**（主责 4，证据入口 4）：轮次快照描述离开一条世界线时哪些局部数据应保存、返回时哪些数据应恢复。玩家的长期身份不是这个快照里的一个临时世界。

可从这里核对：[src/arona-clicker/state/init-savepoint.ts](../../../src/arona-clicker/state/init-savepoint.ts) · `export class InitSavepoint`；[src/arona-clicker/state/per-init-fields.ts](../../../src/arona-clicker/state/per-init-fields.ts) · `export const PER_INIT_FIELD_SPECS`。

相关：Game Save；消费者：Init Lifecycle。

**PlayerState**（主责 4，证据入口 4）：玩家状态类型与初始状态工厂共同定义实例持有的持久数据；类型声明本身既不发布事件，也不提交存档。

可从这里核对：[src/arona-clicker/types/state.ts](../../../src/arona-clicker/types/state.ts) · `export interface PlayerState`；[src/arona-clicker/types/ids.ts](../../../src/arona-clicker/types/ids.ts) · `export enum Resource`。

消费者：Game Save。

**Save Storage**（主责 1，证据入口 3）：正式游戏的进度槽与采用记录关联；浏览器偏好适配器不是正式存档后端。

可从这里核对：[src/data-services/datapack/adoption-store.ts](../../../src/data-services/datapack/adoption-store.ts) · `class AdoptionStore`；[src/arona-clicker/runtime/current-save-codec.ts](../../../src/arona-clicker/runtime/current-save-codec.ts) · `decodeSaveCheckpoint(`。

相关：Game Save。

**SessionService**（主责 1，证据入口 2）：SessionService 管理在线计时器和租约失效。离线资格、时间上限策略与压缩产量不在这个类中计算。

可从这里核对：[src/engine/runtime/session-service.ts](../../../src/engine/runtime/session-service.ts) · `export class SessionService`；[src/arona-clicker/runtime/runtime-wiring.ts](../../../src/arona-clicker/runtime/runtime-wiring.ts) · `g.sessionService = new SessionService(`。

相关：TickSystem。

**StateMutationService**（主责 3，证据入口 3）：StateMutationService 把经过实例授权的资源、物品与领域状态变更送入共同提交边界，并把实际变化提供给事件和统计。

可从这里核对：[src/arona-clicker/state/state-mutation-service.ts](../../../src/arona-clicker/state/state-mutation-service.ts) · `export class StateMutationService`；[src/arona-clicker/state/effect-ops.ts](../../../src/arona-clicker/state/effect-ops.ts) · `export function applyEffects`。

依赖：EventBus；依赖：StatsService；依赖：角色全局经历；消费者：Color Equipment、Enhancements、GachaService。

### Gameplay Sessions

「Gameplay Sessions」模块为地图与作战玩法持有各自活动 Run 和版本，向界面提供操作和只读快照。

**Map Encounter Settlement**（主责 0，证据入口 2）：地图遭遇的提交识别当前 Run、请求与草案版本，并将局内结算和外部消耗结合；界面上的行动预览不产生正式回执。

可从这里核对：[src/arona-clicker/services/map/map-run-service.ts](../../../src/arona-clicker/services/map/map-run-service.ts) · `prepareEncounterRoundCommit(command:`；[src/arona-clicker/runtime/runtime-game-instance.ts](../../../src/arona-clicker/runtime/runtime-game-instance.ts) · `commitMapEncounterRound(command: MapRunEncounterCommitCommand)`。

依赖：Inventory；依赖：MapRun。

**MapRun**（主责 11，证据入口 11）：MapRun 服务处理玩法地图中的行动、候选目标、指令及遭遇结算。此处的局不是 Init 的一次游玩，二者有独立的身份。

可从这里核对：[src/arona-clicker/services/map/map-run-service.ts](../../../src/arona-clicker/services/map/map-run-service.ts) · `export class MapRunService`；[src/arona-clicker/services/map/map-card-catalog.ts](../../../src/arona-clicker/services/map/map-card-catalog.ts) · `export function parseMapRunCardRef`。

相关：Map and Operation Definitions；相关：MapRun Checkpoint；消费者：Map Encounter Settlement、MapRun Workspace、Variant Training Scenario。

**MapRun Checkpoint**（主责 0，证据入口 2）：地图局检查点记录该玩法的身份与局内状态，恢复时仍须校验对应定义及版本。

可从这里核对：[src/arona-clicker/services/map/map-run-service.ts](../../../src/arona-clicker/services/map/map-run-service.ts) · `createSaveSnapshot(): MapRunSaveSnapshot`；[src/arona-clicker/runtime/runtime-game-instance.ts](../../../src/arona-clicker/runtime/runtime-game-instance.ts) · `private restoreMainMap(`。

相关：Game Save；相关：MapRun。

**Operation Action Planning**（主责 11，证据入口 12）：作战计划模块检查行动、卡牌、干预、路线、目标和结算候选，为作战局提供可提交的计划。

可从这里核对：[src/arona-clicker/services/operation/operation-runtime-service.ts](../../../src/arona-clicker/services/operation/operation-runtime-service.ts) · `function assertCommandMatchesRun(`；[src/arona-clicker/services/operation/operation-plan-preparation.ts](../../../src/arona-clicker/services/operation/operation-plan-preparation.ts) · `export function prepareOperationBeat(`。

依赖：Operation Run。

**Operation Admission**（主责 6，证据入口 6）：作战准入模块从事件、内容与参与者档案中准备一次有效开局。

可从这里核对：[src/arona-clicker/services/operation/operation-participant-admission.ts](../../../src/arona-clicker/services/operation/operation-participant-admission.ts) · `export class OperationParticipantAdmission`；[src/arona-clicker/services/operation/operation-entry-service.ts](../../../src/arona-clicker/services/operation/operation-entry-service.ts) · `export function createOperationEntry`。

相关：Operation Run。

**Operation Outcome Reward**（主责 0，证据入口 1）：作战结果奖励与回合内变化分别记录；领奖命令判定结果及已领状态，不能从再次打开结果页推导一次新发奖。

可从这里核对：[src/arona-clicker/services/operation/operation-runtime-service.ts](../../../src/arona-clicker/services/operation/operation-runtime-service.ts) · `prepareOutcomeReward(`。

依赖：Operation Run；依赖：StateMutationService。

**Operation Run**（主责 15，证据入口 16）：作战服务组织入场、参与者、行动预备、回合提交、路线及结果；它通过作战自己的内容解析器获得定义。

可从这里核对：[src/arona-clicker/services/operation/operation-entry-service.ts](../../../src/arona-clicker/services/operation/operation-entry-service.ts) · `export function createOperationEntry`；[src/arona-clicker/services/operation/operation-runtime-service.ts](../../../src/arona-clicker/services/operation/operation-runtime-service.ts) · `export class OperationRuntimeService`。

相关：Operation Admission；相关：Operation Run Recovery；消费者：Operation Action Planning、Operation Outcome Reward、Operation Workspace。

**Operation Run Recovery**（主责 0，证据入口 3）：作战恢复服务校验保存的局与当前定义是否可续接，并重建参与者及局内状态。

可从这里核对：[src/arona-clicker/runtime/runtime-game-instance.ts](../../../src/arona-clicker/runtime/runtime-game-instance.ts) · `const operationResume = this._operationEntry.restoreSaveSnapshot`；[src/arona-clicker/services/operation/operation-entry-service.ts](../../../src/arona-clicker/services/operation/operation-entry-service.ts) · `restoreSaveSnapshot(snapshot:`。

相关：Game Save；相关：Operation Run。

**地图局投影**（主责 7，证据入口 7）：玩法地图投影把遭遇、结算回执与结果转换成可读视图；显示候选行动并不自动提交该行动。

可从这里核对：[src/arona-clicker/services/map/projection/result-view.ts](../../../src/arona-clicker/services/map/projection/result-view.ts) · `export function projectFailure`；[src/arona-clicker/services/map/projection/source-view.ts](../../../src/arona-clicker/services/map/projection/source-view.ts) · `export function projectEncounterSources`。

依赖：MapRun。

**玩法局内遭遇**（主责 13，证据入口 13）：地图局遭遇模块处理局内状态、目标选择、效果计划与回执校验，地图运行服务据此接受或拒绝一次提交。

可从这里核对：[src/arona-clicker/services/map/map-card-effects.ts](../../../src/arona-clicker/services/map/map-card-effects.ts) · `export function mapCardActorKey`；[src/arona-clicker/services/map/map-effect-planner.ts](../../../src/arona-clicker/services/map/map-effect-planner.ts) · `export class MapEffectPlanError`。

依赖：声明业务校验。

### Story and Chat

「Story and Chat」模块组织剧情入口、播放游标、回看和角色聊天，按会话所有者取得当前播放状态。

**Chat Flow**（主责 4，证据入口 5）：聊天流服务组织对话进度和呈现投影，界面读取聊天流而不是从演出 DOM 反推领域进度。

可从这里核对：[src/ui/controller/controller-events.ts](../../../src/ui/controller/controller-events.ts) · `on('chatFlowCleared'`；[src/arona-clicker/services/story/chat-flow-service.ts](../../../src/arona-clicker/services/story/chat-flow-service.ts) · `export class ChatFlowService`。

依赖：EventBus。

**Story Sessions**（主责 11，证据入口 11）：StoryService 持有剧情接续和已提交启动请求；一次异步启动暂时不可能，不等同于领域移动或支付必须撤销。

可从这里核对：[src/arona-clicker/services/story/story-service.ts](../../../src/arona-clicker/services/story/story-service.ts) · `export class StoryService`；[src/arona-clicker/services/story/story-rewards.ts](../../../src/arona-clicker/services/story/story-rewards.ts) · `export function planCompletionReward`。

依赖：领域命令提交；相关：Game Save；相关：Story Workspace。

**StoryNodePlayer**（主责 9，证据入口 9）：剧情节点播放器通过会话、动作宿主和演出宿主解释当前节点，把规则执行和页面表现交给各自端口。

可从这里核对：[src/arona-clicker/services/story/story-node-player.ts](../../../src/arona-clicker/services/story/story-node-player.ts) · `export class StoryNodePlayer`；[src/arona-clicker/runtime/story-node-playback.ts](../../../src/arona-clicker/runtime/story-node-playback.ts) · `export function createStoryNodePlayback`。

相关：Story Sessions；相关：StoryPlaybackCoordinator。

**StoryPlaybackCoordinator**（主责 2，证据入口 2）：故事播放协调器依据当前会话、播放状态与已确认的快照恢复演出，它和故事请求队列不是同一个时钟。

可从这里核对：[src/arona-clicker/services/story/story-playback-coordinator.ts](../../../src/arona-clicker/services/story/story-playback-coordinator.ts) · `export class StoryPlaybackCoordinator`；[src/arona-clicker/services/story/story-playback-snapshot.ts](../../../src/arona-clicker/services/story/story-playback-snapshot.ts) · `export const STORY_PLAYBACK_MAX_OUTPUTS`。

相关：StoryNodePlayer。

### World and Spots

「World and Spots」模块管理世界线进入与离开、区域移动和设施拥有状态，按当前定义判断操作条件。

**Area Map Navigation**（主责 1，证据入口 3）：Area 地图查询基于区域位置生成可见节点与旅行目标；实际移动属于区域命令而非查询。

可从这里核对：[src/ui/workspace/area-map-controller.ts](../../../src/ui/workspace/area-map-controller.ts) · `export class AreaMapController`；[src/arona-clicker/services/world/area-map-query.ts](../../../src/arona-clicker/services/world/area-map-query.ts) · `export class AreaMapQuery`。

相关：Area Travel；消费者：GameInstance。

**Area Travel**（主责 4，证据入口 5）：区域命令在领域事务内处理当前位置、首次到达与联动请求；地图查询、路径展示不是另一套移动提交入口。

可从这里核对：[src/arona-clicker/services/world/init-service.ts](../../../src/arona-clicker/services/world/init-service.ts) · `private checkAreaTravel(`；[src/arona-clicker/services/world/area-travel-routes.ts](../../../src/arona-clicker/services/world/area-travel-routes.ts) · `export function buildAreaTravelRoutes(`。

相关：Area Map Navigation；相关：Area Map UI；相关：Information Reveal。

**Information Reveal**（主责 2，证据入口 3）：信息揭示与里程碑规则通过领域判定和适配器连接事件；可见性结果与领取或写入事实有不同职责。

可从这里核对：[src/arona-clicker/services/world/area-travel-routes.ts](../../../src/arona-clicker/services/world/area-travel-routes.ts) · `export function areaInformationKnown(`；[src/arona-clicker/services/world/information-reveal-adapter.ts](../../../src/arona-clicker/services/world/information-reveal-adapter.ts) · `export class InformationRevealAdapter`。

相关：Area Travel。

**Init Lifecycle**（主责 4，证据入口 4）：InitService 区分活动世界、停放世界和本轮身份；挂载服务与进度归属决定局部状态恢复到哪次游玩。

可从这里核对：[src/arona-clicker/services/world/init-service.ts](../../../src/arona-clicker/services/world/init-service.ts) · `export class InitService`；[src/arona-clicker/services/world/init-mount.ts](../../../src/arona-clicker/services/world/init-mount.ts) · `export function mountInitTriggers`。

依赖：InitSnapshot；依赖：离线窗口与压缩收益；相关：Lobby UI。

**Milestone**（主责 2，证据入口 2）：里程碑领域与适配器根据玩家状态和注册的规则处理里程碑事实。

可从这里核对：[src/arona-clicker/services/world/milestone-domain.ts](../../../src/arona-clicker/services/world/milestone-domain.ts) · `export function deriveDesiredMilestoneWatches(`；[src/arona-clicker/services/world/milestone-adapter.ts](../../../src/arona-clicker/services/world/milestone-adapter.ts) · `private attemptCompletion(`。

相关：TriggerSystem。

**Spot Functionality**（主责 6，证据入口 7）：设施服务按当前有效定义计算功能、升级、支付与产量预览，玩家交互最终读取或提交当前实例的数据。

可从这里核对：[src/ui/components/shared/production.ts](../../../src/ui/components/shared/production.ts) · `hasFunctionality(spot, game.state, 'shop')`；[src/arona-clicker/services/world/spot-functionality.ts](../../../src/arona-clicker/services/world/spot-functionality.ts) · `export class SpotFunctionalitySystem`。

相关：Affector Contributions。

**Spot Purchase and Upgrade**（主责 0，证据入口 2）：设施交易在领域边界复核拥有状态、升级条件和费用，界面上的成长预览并不是已付款的升级。

可从这里核对：[src/arona-clicker/runtime/runtime-commands.ts](../../../src/arona-clicker/runtime/runtime-commands.ts) · `const result = game.spot.upgradeSpot`；[src/arona-clicker/services/world/spot-service.ts](../../../src/arona-clicker/services/world/spot-service.ts) · `upgradeSpot(spotId:`。

依赖：ConditionSystem；依赖：EffectEngine；依赖：PaymentService。

**离线窗口与压缩收益**（主责 4，证据入口 4）：离线窗口记录轮次、起止点与资格；压缩器把停放时的有效产率乘以整 tick 数并按容量限制实际到账，界面读取结算回执。

可从这里核对：[src/ui/components/world/offline-report.ts](../../../src/ui/components/world/offline-report.ts) · `export function offlineFeedbackToast`；[src/arona-clicker/services/world/offline-window.ts](../../../src/arona-clicker/services/world/offline-window.ts) · `export function sameOfflineOwner`。

依赖：Resource Balances；消费者：Init Lifecycle、引擎与跨域回归。

**Game Presentation Services**（主责 7，证据入口 7）：实体呈现、主题层与用户主题服务把游戏内容及用户偏好投影为可展示配置；这些服务不决定领域操作是否成功。

可从这里核对：[src/arona-clicker/types/user-theme.ts](../../../src/arona-clicker/types/user-theme.ts) · `export type UserThemeToken`；[src/arona-clicker/services/presentation/user-theme-service.ts](../../../src/arona-clicker/services/presentation/user-theme-service.ts) · `export class UserThemeService`。

消费者：玩家提示与主题配置。

## Game UI

「Game UI」模块向玩家呈现世界、设施、角色、剧情和玩法会话，收集操作并展示领域命令的结果。

### Game Interaction

「Game Interaction」模块组织玩家具体按钮、页面和命令结果，把设施、角色和剧情业务状态呈现为可操作视图。

**Area Map UI**（主责 8，证据入口 8）：Area 地图界面维持相机与会话、更新地图 DOM，玩家选择经控制器请求移动；局部高亮并不等于移动已经成功。

可从这里核对：[src/ui/workspace/area-map-controller.ts](../../../src/ui/workspace/area-map-controller.ts) · `export class AreaMapController`；[src/ui/components/map/area-map-workspace.ts](../../../src/ui/components/map/area-map-workspace.ts) · `export function createAreaMapWorkspaceFrame(`。

相关：Area Travel。

**Contacts Workspace**（主责 6，证据入口 6）：角色与联系人界面展示玩家可读的训练、培养、角色经历及其选择，并将实际变更交给领域命令。

可从这里核对：[src/ui/components/character/contacts-workspace.ts](../../../src/ui/components/character/contacts-workspace.ts) · `export function createContactsWorkspaceFrame`；[src/ui/components/character/contacts.ts](../../../src/ui/components/character/contacts.ts) · `export const GEAR_REASON_TEXT`。

相关：Roster Progression。

**Game Settings**（主责 0，证据入口 2）：游戏设置界面读取并调整玩家可设置的主题与显示偏好；作者编辑器的外观有自己的工作区选择。

可从这里核对：[src/ui/workspace/workspace-renderer.ts](../../../src/ui/workspace/workspace-renderer.ts) · `route.page === 'settings'`；[src/ui/components/settings/settings-workspace.ts](../../../src/ui/components/settings/settings-workspace.ts) · `export function createSettingsWorkspaceFrame(`。

相关：Theme Projection。

**Game Workspace**（主责 0，证据入口 1）：主游戏工作区组织当前游戏内容、工具和互动视图；界面布局本身不持有玩家存档。

可从这里核对：[src/ui/workspace/workspace-renderer.ts](../../../src/ui/workspace/workspace-renderer.ts) · `export function createGameWorkspaceFrame(`。

相关：WorkspaceFrame。

**Lobby UI**（主责 0，证据入口 2）：大厅在活动世界之外提供世界线选择与进入入口；查看世界详情不等于已经切换世界。

可从这里核对：[src/ui/controller/controller.ts](../../../src/ui/controller/controller.ts) · `activeInit 为空时，游戏页就是 Lobby/Init`；[src/ui/controller/controller-panels.ts](../../../src/ui/controller/controller-panels.ts) · `export function renderInitSelect(`。

相关：Init Lifecycle。

**MapRun Workspace**（主责 13，证据入口 14）：地图局的界面组织卡片、关系和流程视图；它将玩家选择交还玩法局，不把一次选择当成已结算的回执。

可从这里核对：[src/ui/controller/controller.ts](../../../src/ui/controller/controller.ts) · `toggleMapOverview(runId: string)`；[src/ui/components/map/map-workspace.ts](../../../src/ui/components/map/map-workspace.ts) · `export function createMapWorkspaceFrame`。

依赖：MapRun。

**Operation Workspace**（主责 2，证据入口 3）：作战工作区呈现回合、参与者和可用操作，实际行动由领域命令按运行身份处理。

可从这里核对：[src/ui/controller/controller-actions-operation.ts](../../../src/ui/controller/controller-actions-operation.ts) · `export function readOperationSceneBatchCommand`；[src/ui/components/operation/operation-workspace.ts](../../../src/ui/components/operation/operation-workspace.ts) · `export function createOperationWorkspaceFrame`。

依赖：Operation Run。

**Shop Workspace**（主责 7，证据入口 7）：背包、收藏、强化和商店界面展示当前状态及可选项，交易按钮应该以实际回执而不是预览值解释结果。

可从这里核对：[src/ui/components/inventory/shop.ts](../../../src/ui/components/inventory/shop.ts) · `export function createShopWorkspaceFrame`；[src/ui/components/inventory/collection.ts](../../../src/ui/components/inventory/collection.ts) · `export function renderGroupCodex`。

相关：Shop Settlement。

**Story Workspace**（主责 8，证据入口 8）：剧情、闲聊与目录显示组件读取当前播放流、目录和入口状态；再次显示一行文字不应该生成一次新的领域完成。

可从这里核对：[src/ui/components/story/story-workspace.ts](../../../src/ui/components/story/story-workspace.ts) · `export function createStoryWorkspaceFrame`；[src/ui/columns/chat-content.ts](../../../src/ui/columns/chat-content.ts) · `export function renderChatContent`。

相关：Story Sessions。

**Variant Training Entry UI**（主责 0，证据入口 1）：训练入口向运行时请求有效训练会话，只有得到可用结果后才进入对应玩法视图。

可从这里核对：[src/ui/controller/controller-actions-variant-training.ts](../../../src/ui/controller/controller-actions-variant-training.ts) · `export function bindVariantTrainingActions`。

依赖：Variant Training Scenario。

**World and Spot UI**（主责 0，证据入口 2）：区域与设施界面展示当前可用功能、设施和升级成本；领域命令根据当时的状态重新处理操作。

可从这里核对：[src/ui/components/world/area-workspace.ts](../../../src/ui/components/world/area-workspace.ts) · `export function createAreaWorkspaceFrame`；[src/ui/components/tooltip/tooltip-detail-spot.ts](../../../src/ui/components/tooltip/tooltip-detail-spot.ts) · `export function renderSpotDetail`。

相关：Spot Purchase and Upgrade。

### Player Display

玩家显示模块接收只读投影并组织页面反馈；玩家按钮通过命令端口改变状态。

**玩家提示与主题配置**（主责 20，证据入口 20）：提示、主题设置、实体展示和导航组件为玩家解释状态及操作后果；这些组件不定义资源归属。

可从这里核对：[src/ui/components/tooltip/tooltip.ts](../../../src/ui/components/tooltip/tooltip.ts) · `export function getTooltipContent`；[src/ui/components/tooltip/economy-format.ts](../../../src/ui/components/tooltip/economy-format.ts) · `export function formatEconomyAmount`。

依赖：Game Presentation Services。

## UI Infrastructure

「UI Infrastructure」模块组装只读视图和操作入口，提供工作区、路由、栏位及局部刷新机制。界面位置随导航变化，领域数据由服务持有。

### Workspace Navigation

「Workspace Navigation」模块持有当前路由、返回路径和栏位投影，按页面和实例生成界面。

**WorkspaceRoute**（主责 5，证据入口 5）：工作区路由、页面选择器和前台交互门控决定当前展示的表面，浏览位置切换与世界线移动属于不同操作。

可从这里核对：[src/ui/workspace/workspace-renderer.ts](../../../src/ui/workspace/workspace-renderer.ts) · `export function renderWorkspace`；[src/ui/workspace/workspace-router.ts](../../../src/ui/workspace/workspace-router.ts) · `export type WorkspaceRoute =`。

相关：WorkspaceFrame；消费者：UIController。

**编辑偏好存储**（主责 1，证据入口 1）：LocalStorageAdapter 只承载工作区与编辑器偏好等轻量键值；正式游戏进度属于采用记录和检查点。

可从这里核对：[src/data-services/persistence/storage-adapter.ts](../../../src/data-services/persistence/storage-adapter.ts) · `export class LocalStorageAdapter`。

消费者：EditorLayoutService。

**Focus and Scroll Preservation**（主责 6，证据入口 7）：焦点与滚动工具按可识别的绑定捕获、恢复输入位置；浮层、拖动和工作区滚动具有各自的交互寿命。

可从这里核对：[src/ui/interaction/focus.ts](../../../src/ui/interaction/focus.ts) · `export function restoreFocusWithin(`；[src/ui/workspace/workspace-columns.ts](../../../src/ui/workspace/workspace-columns.ts) · `captureFocusWithin(current.node)`。

相关：Workspace Column Lifecycle；消费者：UIController。

**GameCommands**（主责 3，证据入口 4）：运行时命令入口把玩家意图转成领域操作；开发命令另有受控入口，读模型不承担命令发布职责。

可从这里核对：[src/arona-clicker/runtime/runtime-commands.ts](../../../src/arona-clicker/runtime/runtime-commands.ts) · `export function createGameCommands`；[src/arona-clicker/contracts/runtime/runtime.ts](../../../src/arona-clicker/contracts/runtime/runtime.ts) · `export interface GameCommands`。

消费者：UIController、内容与采用回归。

**GameReadModel**（主责 8，证据入口 8）：游戏读模型装配角色、商店、世界与剧情的只读查询，给界面提供可消费的视图而不是内部状态写服务。

可从这里核对：[src/arona-clicker/read-model/game-view-builder.ts](../../../src/arona-clicker/read-model/game-view-builder.ts) · `export function buildGameView`；[src/arona-clicker/contracts/runtime/runtime.ts](../../../src/arona-clicker/contracts/runtime/runtime.ts) · `export interface GameReadModel`。

消费者：UIContext。

**Keyed Rendering**（主责 0，证据入口 1）：按键更新的视图根据栏位或节点身份复用已有 DOM，使当前输入区不必因为旁边一行变更而重新创建。

可从这里核对：[src/ui/workspace/editor-dom.ts](../../../src/ui/workspace/editor-dom.ts) · `export function patchEditorDOM(`。

相关：EditorWorkbench。

**ModalManager**（主责 1，证据入口 1）：模态宿主管理弹窗挂载和动作回调，业务组件决定确认操作的意义。

可从这里核对：[src/ui/interaction/modal.ts](../../../src/ui/interaction/modal.ts) · `export class ModalManager`。

相关：Working File Condition Editing。

**Surface Lifecycle**（主责 1，证据入口 1）：表面生命周期以键及代次界定一次有效挂载，过期更新不取得对新表面的写权。

可从这里核对：[src/ui/update/ui-surface.ts](../../../src/ui/update/ui-surface.ts) · `export class UISurfaceRuntime`。

相关：Surface Styles；相关：UIUpdateDispatcher；消费者：UIUpdateDispatcher。

**Surface Styles**（主责 35，证据入口 36）：样式文件定义共同布局和各表面的可见语言；CSS 能说明元素如何画，不能单独证明某个按钮或实体选择可达。

可从这里核对：[src/ui/utilities/surface-styles.ts](../../../src/ui/utilities/surface-styles.ts) · `export const loadSurfaceStyles`；[src/ui/css/chat.css](../../../src/ui/css/chat.css)。

相关：Surface Lifecycle。

**Theme Projection**（主责 20，证据入口 21）：主题呈现层组合目标、色板、背景与层值，再把玩家或编辑器需要的样式提供给外观组件。

可从这里核对：[src/ui/controller/controller-theme.ts](../../../src/ui/controller/controller-theme.ts) · `export function applyTheme(`；[src/ui/presentation/theme-cascade-service.ts](../../../src/ui/presentation/theme-cascade-service.ts) · `export function createThemeScopeCascade(`。

相关：Game Settings；相关：UIContext。

**UIContext**（主责 3，证据入口 3）：UI 上下文及宿主注册表声明页面可读取和请求的应用服务；显示组件不需要自己创建游戏实例。

可从这里核对：[src/ui/runtime/context.ts](../../../src/ui/runtime/context.ts) · `export interface UIContext`；[src/ui/runtime/ui-host-registry.ts](../../../src/ui/runtime/ui-host-registry.ts) · `export class UIHostRegistry`。

依赖：GameReadModel；相关：Theme Projection。

**UIController**（主责 20，证据入口 20）：UIController 连接玩家命令、作者工作台、路由和局部刷新；各 controller-actions 文件承接领域入口，但控制器仍持有跨页协调职责。

可从这里核对：[src/ui/controller/controller.ts](../../../src/ui/controller/controller.ts) · `new StoryEditorController(this)`；[src/ui/controller/shop-session.ts](../../../src/ui/controller/shop-session.ts) · `export class ShopSession`。

依赖：EditorWorkbench；依赖：Focus and Scroll Preservation；依赖：GameCommands。

**UIUpdateDispatcher**（主责 3，证据入口 3）：UI 更新调度器合并刷新请求并核对宿主、页面和目标栏的身份；过期的请求不应改变后来打开的页面。

可从这里核对：[src/ui/update/ui-update-dispatcher.ts](../../../src/ui/update/ui-update-dispatcher.ts) · `export class UIUpdateDispatcher`；[src/ui/update/ui-behaviors.ts](../../../src/ui/update/ui-behaviors.ts) · `export class UIBehaviorRegistry`。

依赖：Surface Lifecycle；依赖：Workspace Column Lifecycle；相关：Surface Lifecycle；消费者：UIController。

**Workspace Column Lifecycle**（主责 1，证据入口 1）：工作台栏位宿主以实例和代次控制挂载、更新与释放。

可从这里核对：[src/ui/workspace/workspace-columns.ts](../../../src/ui/workspace/workspace-columns.ts) · `export class WorkspaceColumns`。

相关：Focus and Scroll Preservation；相关：WorkspaceFrame；消费者：UIUpdateDispatcher。

**WorkspaceFrame**（主责 20，证据入口 21）：通用页面外框和列组件承载标题、栏位和语义内容，领域页面复用这些宿主而不是创建另一个运行时。

可从这里核对：[src/ui/workspace/workspace-renderer.ts](../../../src/ui/workspace/workspace-renderer.ts) · `export function renderWorkspace(`；[src/ui/components/shared/workspace-frame.ts](../../../src/ui/components/shared/workspace-frame.ts) · `export function columnInstanceId(`。

相关：Editor Workspace Frame；相关：Game Workspace；相关：Workspace Column Lifecycle。

**公共界面工具**（主责 6，证据入口 6）：界面工具处理文件导入导出、图层样式与旧草稿键清理。旧键清理只撤掉残留，不构成第二套编辑器。

可从这里核对：[src/ui/utilities/file-download.ts](../../../src/ui/utilities/file-download.ts) · `export function downloadBytes`；[src/ui/utilities/import-export.ts](../../../src/ui/utilities/import-export.ts) · `export class ImportExportService`。

依赖：Datapack Parsing。
