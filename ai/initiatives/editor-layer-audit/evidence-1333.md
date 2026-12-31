# 1333 · 五层实物基线与六个端到端样本

基线 `8b417b8d`（维护组 1330–1332 已交付），调查时 HEAD `86c97e74` 的变化是 Afterclass 并行提交，不进入本专题。对照 1269 产品修订 `ece7e857` 及 1264 的入口核签，但以下关系以现有源码重新确认。未运行游戏、改作者数据或重跑测试；所列测试为当前仓库已有断言，不等于本轮验证全部通过。

## 1. 真实层级而非目录划分

| 层 | 实际权威 | 接收什么 / 返回什么 | 不由它负责|
| --- | --- | --- | --- |
| 引擎与产品运行 | `src/app/runtime-bootstrap.ts:createAppRuntimeWithLibrary`、`src/arona-clicker/runtime/runtime.ts`、Runtime/Registry 组合、StateMutationService | 包身份与正式采用、运行内容与玩家状态；返回读模型、命令结果、来源向量 | 编辑页的字段输入和标签 |
| 文件服务 | `src/data-services/datapack/working-copy.ts:PackWorkingCopies` 及 working-source、working-definitions、working-members、pack-storage；AuthoringProjectIndex | 承接明确记录、当前 copy、revision、文件路径和声明 ID 的事务；返回新的工作稿对象、持久化回执、索引 | 决定是否关闭标签、显示何种控件 |
| 编辑管理 | `editor-application/application.ts:EditorApplication`、`documents.ts:registerWorkbenchDocuments`、WorkbenchAuthorSources、EditorWorkbench、BrowseInstanceManager、各 document provider，AuthorViewSave | 记录目标身份，接入口、历史选择、离开与回执、刷新；真正写入调用文件服务 | 重新实现文件事务、游戏采用 |
| UI 控件 | shared/neo-controls、switch-tabs、Navi、EditorExplorer、ModalManager、overlay-scrollbar、neo-document-columns | 产生选择、文本、点击/取消、显示局部状态和解除绑定；必要的输入归属随控件提供 | 自己从全包库决定来源或直接保存；部分现行消费者存在反例，见 1337/1338 |
| NEO 页面 | Story/Entry、World/IAS、entity-document、entity-settings 等实际 Provider 的具体投影 | 选择领域字段、布局、关系、场景动作，把操作提交给领域/文件命令或本文件的窄适配器 | 自建持久化队列或自行修改运行态 |

实际装配入口：`src/ui/main.ts` 中 runtime-bootstrap → 启动、正式采用 → UIController；Controller 构造 `createRuntimeUiHost(source)` 并组装 EditorApplication。不是每一层都必须经一个统一 Controller 转发。常见页面直接调用 data-services 的领域写命令，当前风险取决于是否把正确的记录、修订、字段归属传下去，而非调用层数。反向更新从 PackWorkingCopies.subscribe → WorkbenchAuthorSources（订阅工作稿并重建索引/通知已开实例）或各 Provider 的局部观察 → 更新正文，而非引擎 Registry 重新载入。

```mermaid
flowchart TD
  A["启动 UI main / Runtime 组合"]
  P["RuntimeUiHost：读取与授权窄接口"]
  E["EditorApplication / EditorWorkbench / BrowseInstance"]
  D["各文档 Provider，现行或历史身份"]
  U["NEO 页面 + Navi / Modal / Tree / Tabs"]
  F["WorkingDefinitions / WorkingMembers / WorkingCopy"]
  S["作者存储：原始文件、修订、已保存 head"]
  I["作者索引与来源观察"]
  R["采用候选 → Registry / 游戏实例"]
  A --> P
  A --> E
  P --> E
  E --> D
  D --> U
  U -->|"输入/确认"| D
  D --> F
  P --> F
  F --> S
  F -->|"copy 变化 / 持久化结果"| I
  I -->|"刷新准确的来源/文档"| E
  S -->|"显式冻结、校验、采用"| R
  R --> P
```

## 2. 六条可复核样本

这里的文件路径缩写 `ui/` 为 `src/ui/`，`data/` 为 `src/data-services/`；测试文件给实际文件名，当前仓库可直接定位。每条记录「发起 → 裁定 → 提交 → 刷新」及身份和异常归属。

### S1 普通实体：Item 尚未声明的售价设置并清除

- 入口：`ui/editor-application/application.ts:openAuthorDeclaration/openAuthorContent` → `ui/workspace/entity-workbench.ts:entityTool.project` → `neo-entity-pages.ts:neoEntityColumns`。所属工作稿为 record/table=items/key/path/revision，EntityDraft.inputs 与 AuthorLocalInput 承担还未成为工作稿的文字。
- 页面专用售价资源/数量控制使用 neoLine/neoSelectControl/neoTextControl；确认经 `commit` → `writeNeoMember` 选择 set 或 clear，`data/datapack/working-members.ts:changeWorkingMember` 与 member validator 核对数据、范围及旧 copy → `changeWorkingDefinitions` → `workingCopies.writeFrom`。不是直接序列化完整 datapack。
- 失败：旧页面、copy 变化、另一组局部待输入、字段冲突、成员校验失败均返回错误，保留输入，不把不存在或未解析内容变成来自运行 Registry 的值。有效提交返回 immutable copy，`p.accept` 记到文档的 AuthorViewSave，p.refresh 及 copy.subscribe 通知；保存状态与持久化结果是另一阶段。
- 对照：`neo-entity-member-page.test.ts` 实际 Item 页从未声明的 sellPrice 新增再清除，要求无关字段不变；`entity-document-close.test.ts`、`entity-document-views.test.ts` 核对实例关停/来源。复验不仅看 p.accept，还要冷读文件、保留未声明与清除区别、确认运行规则未提前变化。

### S2 Story 右栏关系中新建 Entry

- 入口：`ui/story-editor/view.ts:createNeoStoryColumns` 关系页 `[data-working-entry-create]` → `binding-document.ts` → `controller.ts` 的窄绑定 → `entry-actions.ts:reviewWorkingEntryCreation`。有可写工作文件和准确 Story ID 才可见入口；active/random/affection 三种新入口按实际激活规则选择表。
- 确认时检查当前 authorViewWritable、原 copy、Story 身份、局部未处理输入、可用目标文件、合法 ID、当前索引重复/归属及 activation；新 Entry 的 storyId 指向当前 Story。实体布局路径在文件服务内决定，聚合外部源可选择原文件，不复制原 Story 内容。
- `commitWorkingEntryEdits` → `document-session.ts:changeWorkingDefinitions` 核对来源，记录本实例 workingSaveSession 的 accepted copy → 文件服务的 add 事务。随后 flush 失败会 toast，已接收工作稿与保存回执仍由 copy 和该文档持有；readWorkingProject(next) 后复查当前来源及目标才 syncSource/browseTarget，不把旧异步结果塞到旁边标签。
- 关联创建与直接创建 Story 为不同业务：`identity-actions.ts:createStoryInMod/addWorkingStoryDeclaration` 先生成独立 Story+起始 Area，不自动捆绑任意 Entry。既有 `entry-actions.ts:writeWorkingEntryStory` 改关联时核对候选见证，再更新一个字段。
- 对照：`r1-regressions-entry-pool.test.ts` 真按钮新建及重复 ID 的失败对照；`author-version-provider-targets.test.ts` 验证历史无创建入口；`author-linked-story-navi.test.ts` 验证关联修改、取消、浏览与迟到确认。

### S3 IAS 的 Init 默认区域增删及排序

- 入口：World provider（documents.ts）→ `runtime-editor/neo-world-document.ts:createNeoWorldDocument` → `neo-world-pages.ts:renderNeoWorldPage` defaults 分页 → `neo-world-defaults.ts:openNeoWorldDefaults` 真实 Navi。WorldFields.defaults 明确 inits.defaultAreas 的元素是 area 且父字段 initId。
- 添加确认核对 view/generation、copy、精确字段及可用候选和所属关系；移出或调整顺序由 `world-browser-bindings.ts` 调用 `create-world-common-edits.ts:editDefaults`，用 index+id 精确核对原顺序，不碰 Area 本身。普通局部变动没有再建实体。
- 两条动作最终都经 `world-browser-bindings.ts:editWorkingDefinitions` 守卫，拒绝 pending、失效或不可写；`changeWorkingDefinitions` 改目标数组并返回 copy，acceptedWorldViewEdits 与 AuthorViewSave 观察保存结果，copy.subscribe 刷局部列表。拒绝时没有新稿，局部输入/原列表仍在。添加的选择器有独立具体候选规则，但复用 Navi。
- 对照：`neo-world-host.test.ts` 挂载真实 IAS、添加 defaultAreas/defaultSpots、移出 spot、保持来源；`author-world-entity-sources.test.ts` 历史名称/ID 不从当前填补。需另验默认列表中的失效引用或换包后旧弹窗不写。

### S4 Map 节点拖动

- 入口：entityTool.project 遇 areaMaps → `neo-area-map.ts` 与 Map 右栏；`neo-map-canvas-tools.ts` pointerdown/move 只有 SVG 临时偏移和连接线预览，保存节点 id、camera、epoch 与起点。
- pointerup 的 finish 重新判断 writable、epoch、原节点唯一及原始位置，`owner.edit(id,{position})` → `neo-map-node-edit.ts:createNeoMapNodeEditor` 的 guard、stage、shape/reference 校验；修改精确 map record/path/ID 下 nodes 集合，EntityDraft.setEntityInput 后调用 entityTool.submit → saveEntity → changeWorkingDefinitions/writeFrom。未另开画布写入服务。
- 指针取消、失焦、换图、Esc、来源不再精确均回收临时位移，不写；提交有效后端点保持到新投影接替，避免松手闪回；异步保存失败由共同工作稿/AuthorViewSave 接管，拥有重试状态，不将未保存用户输入消掉。
- 对照：1264 真实拖动核签；`neo-area-map.test.ts` 拖动取消、地图替换、轮监听、独立镜头与历史版本；`author-view-save.test.ts` 回执行为。仍须核查逐节点拖动/多选拖动在当前版真实浏览器交互，源码与已有证明不等价于本次全验。

### S5 Pic 替换原始字节

- 入口：entityTool.project 的 pics 特化、`pic-preview.ts` 预览和 `[data-pic-replace]` → `entity-workbench.ts` file input change（截获原 copy/owner/current 判断，禁止未完成属性输入），调用 `data/datapack/working-picture.ts:replaceWorkingPicture`。
- 文件服务检查作者权限、copy、唯一 Pic ID、没有待修复 fieldInputs；读取上传文件验证格式及安全路径；await 后再 requireCurrent。以同一 changeWorkingDefinitions 事务写新资产字节及 Pic.src=zip:路径，保留原数据；文件名避免覆盖其他 Pic 共用资产。
- 返回新 copy 后由 entityTool 记录 accepted、等待 AuthorViewSave/flush；视图仅在仍是该实例更新，Pic gallery/preview 按其来源与版本读取。旧的资源异步工作有 AbortSignal/代次，历史读的是保存版本原件，不应重取当前字节。
- 对照：`working-picture.test.ts` 原子导入和替换、共享内容不变、保存重开导出字节相等、坏格式/迟到拒绝、历史回执含真实字节。1264 有真实 SVG 替换及历史预览的旧版证据。

### S6 作者 Markdown 失败重试

- 入口：数据包工作文件工具 → `author-markdown-workbench.ts:markdownRequest/authorMarkdownTool`；标签身份是 (record,recordEpoch,path)，不是任意文件名。Draft.input 为 UI 未提交内容；原 copy 与 current file stamp 防止其他实例覆盖。
- `submit` 拒绝组字、冲突、来源失效；保留输入。区别浏览器 textarea 正常化换行与实际源文件：未改时保留字节、改时保留均匀换行样式。成功调用 writeFrom 产生 accepted copy 后才清本地 input，后续交给 AuthorViewSave.save/retry（校验真实持久化结果，不重复提交文本）。
- 观察者绑定 generation、实例与 current()；迟到旧结果不写当前标签，copy 的 accepted 修订仍保留。工作稿冲突/失败回执不等于重新初始化用户数据；ClosePlan 在关闭或切换时决定是否需要等回执或先处理本地输入。
- 对照：`neo-markdown-preview.test.ts` 实际 /game 流程包含组字、保存、历史、失败注入、换标签恢复、试播退出；`author-view-save.test.ts` 独立回执重试。真实浏览器测试需要相应浏览器条件，本轮未执行。

## 3. 显式采用是不同的事务

六个样本都修改作者工作文件，已保存 head 也不意味着 Registry 换版。Runtime `applyWorkspaceConfiguration/Internal` 才负责候选读取、验证/隔离、持久化提交和正式采用来源/Registry 变更；试播 `createWorkingStoryAuthoringPreview` 使用独立运行实例。不能把 AuthorViewSave 的回执理解为游戏进度/正式规则已经更新。详细准入与底层边界见 1334，rev/回执见 1335，标签和失败语义见 1336。

样本不是全字段覆盖。每条链路后续整改应固定原有入口、原 copy 的权限及版本，使用既有测试加真实反例，不为证明分层而另造门面。
