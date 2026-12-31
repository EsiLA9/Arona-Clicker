# docs-830/07-tooling/runtime-editor-and-project-checks — NEO 作者工作台与工程检查

> 当前相关回归见 `tests/ui/workspace/neo-story.test.ts`。文中带提交号的测试为历史用例，可用 `git show 提交号:路径` 查阅原始断言。

本文回答：现行 NEO 作者工作台、开发入口和项目检查分别承担什么职责。

## 编辑器职责

现行唯一正式作者编辑器是 `/game` 内的 NEO 工作台。包管理、Story／Entry、故事目录、Init／Area／Spot、Map、强化、Pic、Theme、Markdown 和普通实体由不同文档处理器接入同一个工作台，并共享目录、实例、来源选择、版本与公共控件。原 Classic UI、浮动 Runtime 作者浏览器及其作者图鉴、旧 Story／Runtime 持久化草稿恢复入口已经退役。不重新读取、迁移或主动清除旧协议原始存储。游戏收藏图鉴是独立的玩家界面，不是作者编辑器。

正式编辑由精确的包记录、声明类型和实体 ID 定位物理文件、成员位置及修订；NEO 按所选择的作者版本投影，提交归统一作者工作副本和事务服务。运行 Registry 是玩家当前所采用的内容，不作为缺失作者文件的替代。两层不应相互写入。`AronaClickerRuntime.getEditorPackSources()` 以成功正式采用的包记录向量为来源，而非包库候选、待应用配置或临时预览；任一记录或时代号不匹配时不把不完整的向量当作有效范围。`src/ui/editor-application/author-sources.ts` 持有作者文件读取、索引及订阅，具体文档通过 `AuthorFileView` 选择当前或历史版本。

### 高级编辑器的文件保存与返回游戏

`PackWorkingCopies` 持有精确包记录的工作稿、修订和编辑队列，包的作者文件、历史以及待修正输入保存在 IndexedDB。表单和 JSON 共用同一文件。普通字段改动自动保存，非法中间输入可恢复；待修正输入会阻止对应运行候选。文件「更多」可恢复原版、选中的历史版本或当前已应用版本。

「返回游戏」等待本次正式采用范围内的保存与输入结束后固定依赖顺序、作者修订和待修正输入，再校验、重建 Registry、尝试续接测试并保存应用记录。不扩大采用范围来读取或编辑停用包。应用失败时恢复旧组合和测试检查点，重新启动使用上次成功应用。新组合无法续接时，可以选择开始新测试。实现见 `src/arona-clicker/runtime/runtime.ts` 和 `src/data-services/datapack/package-library.ts`，存储回归见 `tests/engineering-modularization/author-pack-indexeddb.test.ts`。

候选安装和写入应用记录期间，游戏界面暂停交互，来源查询继续读取上次成功装载的组合。保存应用记录成功后发布新的来源及装载代次。World、Story 及其他实体从当前正式采用的包读取最新作者工作文件。来源退出后，旧工作台实例无法通过之前的入口读取或修改该包；包管理仍能显示库记录，但不能借此扩大作者内容索引或写入权限。

包管理和文件编辑器的工作状态分别读页面内输入、IndexedDB 已提交文件和成功运行记录。恢复输入有独立的辅助版本，单独保存恢复输入不会增加文件修订。包停用后，包管理仍显示它的上次成功运行修订。应用以本次固定的作者修订为准，固定后在另一窗口保存的内容会显示为待应用。

导出运行 ZIP 或复制为普通态时，可保存当前输入后继续、采用确认时的已保存修订或取消。采用已保存修订时，构建只读取固定的已提交文件，待修正表单输入仍可在编辑器中恢复。确认后已提交文件若已更新，入口要求重新确认。可编辑归档继续保存作者恢复数据。

在编辑包的「编辑文件」入口可新建、打开、保存和删除 Markdown。只填文件名时创建到 `notes/`。双窗口冲突用现有「重新读取并核对」比较整份文档。无法解码的 UTF-8 文件显示路径和错误，编辑归档保留原字节。

「资料关联与发行」通过编辑包的工作文件入口打开。选择 Story 可打开其已关联的 Markdown，选择 Markdown 可关联已保存的 Story、修改发行标注或填写移动目标。资料地址相对于包根，编辑归档重新导入后按新包记录解析。移动会在一笔作者文件事务里更新资料路径、关联、标注和已存在的注释及意群成员，遇到另一窗口先提交时提示重新读取。

「意群」也从同一工作文件窗口打开。每组保存到 `.author/groups/<id>.json`，独立维护名称、可选阶段与有序包内成员地址。成员定位按已保存的文件与声明读取，缺失或歧义显示原地址并允许移出。写入沿用文件修订事务，编辑归档保留意群并在新包记录内解析相对地址。阶段候选从当前包的意群提取，筛选作用于意群列表，Story、其他实体和 Runtime 的数据结构沿用原合同。详见 [task-0498-authoring-content-groups（归档）](../../../ai/archive/README.md)。

### 普通态发行文件

运行 ZIP 和普通态复制从固定的目标与依赖开始。普通依赖使用包库的已有内容身份，编辑态依赖按自己固定的作者修订和标注筛选。发行报告显示目标及依赖的身份、文件决策与诊断。ZIP 只写通过普通包解析及 Registry 校验的目标文件集合。v1 保留实体分片路径，兼容聚合格式生成并重新解析根清单与 `content.json`。

首批文件规则按固定排除、作者标注、种类默认值执行。编辑归档描述、待修正记录、作者布局、`.author/` 下的发行标注、关联、注释、意群和收藏控制文件固定排除。Markdown 默认排除。已有其他兼容文件默认保留。v1 放行的非 JSON 文件仍须位于 `assets/`。例如在 `.author/release.json` 中填写 `{"files":{"assets/review.md":"allow","notes/draft.md":"exclude"}}`。标注使用实际存在的规范相对路径，格式或路径出错时报告该文件。普通运行剥离作者控制文件并沿用已有游戏文件，发行时再应用文件级标注。编辑态归档原样保留工程资料。管理界面的标注写入与文件移动仍走同一个作者文件事务。

### 世界编辑器：Init／Area／Spot

世界文档使用同一个 NEO 工作台。目录及关联依据当前作者来源，按实际声明中的 Init／Area 归属与默认名单呈现；默认持有不是归属关系。每个 World 浏览实例由来源记录、资源种类与实体 ID 定位，历史版本由文件视图单独选择。变更通过文件编辑命令提交，不热写当前游戏定义。共享栏位、工具带、实例状态及退出门禁与 Story 相同。

世界作者入口与投影在 `src/ui/runtime-editor/world-browser-provider.ts`、`world-browser.ts`、`world-browser-bindings.ts`；普通字段和历史视图见 `neo-world-pages.ts`，实际写入仍由作者文件事务处理。更详细的页面及关系规则见 [[neo-world-authoring]]；回归见 `tests/engineering-modularization/author-world-entity-sources.test.ts` 和 `tests/ui/workspace/neo-world-host.test.ts`。

## 工作台切换与文档接入

内置文档在 `src/ui/editor-application/documents.ts` 组装。普通文档用 `EditorWorkbench.registerDocument` 注册，已打开的工作台通过 `EditorApplication.openWorkbenchDocument` 交给实例管理器按 Provider 和 reuseKey 复用，显式复制使用新状态。注册句柄在切换期间或仍有实例时拒绝撤出。关闭经过确认与离开检查，成功后才释放实例。退出工作台只结束会话，仍在使用的标签留给重进，宿主销毁才释放剩余实例。

`EditorWorkbench.switchView` 负责切换意图、准备、挂载确认与提交。宿主负责路由、DOM 挂载、滚动和焦点还原、游戏租约及通知。Provider 在 prepare 中登记可逆操作，准备阶段不得释放旧视图。挂载未确认时恢复实例、命令凭据及宿主快照，逆序撤销操作。确认后才持久化描述并调用 didLeave、didActivate 和实例清理。会话退出由 endSession 统一安排，最后释放宿主租约。视图失效不撤销已受理写入。

包详情的「整理与检查」按编辑包记录打开独立维护标签。在指定包的标签中选择另一包会打开或复用目标标签，原标签仍指向原包。直接从 Rail 进入的通用维护页可以原位选择。报告查询仍要校验当前实例和配置修订。

上一大版本的冻结工程按来源复用。临时缺少快照或读取文件字节失败时允许重新读取，确定的 JSON 格式错误仍显示内容诊断。主题辅助图层与主面板共用键盘归属判断，原生模态窗在前或输入法正在组合时不接管 Escape。

## 工作台空白实例与会话描述

`BrowseInstanceManager.openBlank` 维护全局唯一的 `{ view: "blank", kind }`。`openTarget` 先按 Provider 规范键查标签，再决定是否复用活动空白的 ID 和位置。Story、目录范围、World 与包记录沿用各自的解析和授权。挂载失败由工作台事务恢复注册表及活动顺序。故事左轨、布局与启用集待确认配置仍由各自服务持有。

`EditorWorkbench` 在浏览器本地记录标签顺序、实例 ID、活动标签和资源地址。同页退出重进沿用已有实例。在同一浏览器和站点，停在 NEO 工作台时刷新或重启会自动回到工作台。主动退出后，重启进入游戏，不记录设置等子页面。显式调试链接优先。自动恢复或从 Story、World 入口重进时，按当前数据重建业务首页、包记录、Story、Entry、剧情目录、World、实体、包级设置和 Markdown 标签。同一资源的多个标签独立保留。作者来源延迟时先保留标签位置，来源失效或工具未加载时保留原地址供重试或关闭，损坏描述单独隔离。记录不含表单输入、临时查询、选区或历史内容副本；作者工作文件和待修正输入由 PackWorkingCopies 独立管理。布局只保存仍有效的宽度、工具带、允许的界面偏好。旧 Classic 模式偏好不改变现行入口。

### AreaMap 与世界信息

NEO Map 文档提供实际地图画布、节点与关系检查器；作者可以按当前声明编辑外观、坐标、节点功能、条件及其他字段。历史视图、非编辑态及失效来源不能写入。修改通过工作文件事务保存，地图收录、节点揭示及移动是游戏运行机制，作者编辑不触发这些操作。普通区域地图与星图的关系、归属及玩法限制见 [[area-map-overview]]。源码入口为 `src/ui/workspace/area-map-controller.ts`、`neo-area-map-inspector.ts`、`neo-map-node-edit.ts`；作者表单与保存边界共用 [[ai/guide/neo-editor-composition]]。

### Story／Entry 的身份、内容与编辑

Story 持有可播放节点；StoryEntry 持有投放方式、门控、奖励及目录关系。它们是不同的声明，不把目录位置当作 Story 自己的身份。新建、改 ID、复制、删除及关系修改通过精确作者来源和声明命令办理；不允许来自别的包的同名 ID 替代目标。历史版本以选定文件字节为准；无法确定同版本关系时只展示其原值，不跳到当前文件。

NEO Story 中栏是编辑态故事流，右栏显示当前文档或选中节点的属性；Entry 使用相应的内容、奖励、门控与组织页。公共字段、选择器、集合、关系和身份预览复用公共组件，具体编辑只写所属文件。节点 ID、引用及删除保护由作者事务和合同校验决定，而不是事件监听器单方面改数据。卡片交互、复用结构的参考入口见 [[ai/guide/neo-editor-composition]]。

`src/ui/story-editor/document-projection.ts`、`neo-fields.ts`、`working-node-commands.ts` 和 `working-entry-commands.ts` 分别负责当前投影与节点／入口文件命令；`src/ui/editor-application/documents.ts` 注册对应文档，文档导航、关闭及恢复沿同一个正式工作台生命周期。回归见 `tests/ui/workspace/neo-story.test.ts` 与 `tests/engineering-modularization/r1-regressions-story-forms.test.ts`。

### 作者事务、自动保存及试播

作者文件是数据的权威。普通有效编辑经选定工作副本的文件事务立即受理，并协调持久化状态；无法解析的中间输入留在待修正输入记录，不污染已提交的文件，不能被当作已可以应用的内容。关闭、切换、退出有输入结束和离开检查；未受理的命令失败保持当前文档和原输入。受理的写入独立于页面，切换实例不撤销已经成功的文件事务；迟到的保存回执须再次核对会话、来源和输入世代，避免把旧文档的完成事件显示为当前文档成功。

`PackWorkingCopies`、`AuthorViewSave` 及文件版本服务承担这部分职责；Story 使用 `working-document-save-session.ts` 协调保存观察者。该模块按当前会话、浏览实例、精确逻辑来源及修订绑定回执；它不是另一个草稿存储。关闭失败输入、恢复或重试的回归见 `tests/engineering-modularization/r1-regressions-file-persistence.test.ts`、`r1-regressions-document-lifecycle.test.ts` 和 `authoring-legacy-writes.test.ts`。

Story 试播通过 `preview-preparation.ts` 与 Runtime 的 `createWorkingStoryAuthoringPreview()`，固定选中作者修订或可用的历史版本，先核对实例、作者会话、文件位置及真实目标；后续作者修改不会改变已启动的预览。试播是独立运行材料，不把作者数据直接发布为当前游戏内容。正式发布或返回游戏时，走前面描述的作者修订固定、验证、装载与应用记录流程。

底层 Runtime 仍可能有内部定义编辑、诊断或原型接口；其存在不代表 NEO 有独立“保存到运行内容”或旧草稿编辑入口。内部运行内容协调与玩家会话职责见 [[runtime-content-coordination]]，不可重新接入已经退役的草稿协议。

### 编辑命令与文件操作：开发约定

以下数据流中的“受理”与“保存”不是一个状态。应沿实际操作的边界选择命令，不以函数名或页面族决定写入归属。

```mermaid
flowchart TB
    Adopted["正式采用：包记录向量"] --> Sources["作者来源：recordId + recordEpoch"]
    Sources --> Address["声明地址：path + table + key + pointer"]
    View["浏览实例 + 作者文件视图 + 局部输入"] --> Command["核对权限、目标连续性、当前修订与原值"]
    Address --> Command
    Command -->|合法| Work["PackWorkingCopies：接受工作修订"]
    Command -->|拒绝| Input["原文留在原实例或工作文件恢复记录"]
    Work --> Queue["文件事务与原 ActionTicket"]
    Queue --> Saved["已保存 head / 回执"]
    Queue --> Failed["失败、冲突或未知响应"]
    Saved --> Observer["有效观察者：只显示自己的保存事实"]
    Failed --> Observer
    Failed --> Retry["原票据重查 / 当前修订重试 / 冲突核对"]
    Saved -->|另行返回游戏或正式采用| Game["运行实例 / Registry"]
```

包的 modName/version 表示逻辑包身份，不能替代包记录 ID 和记录世代；同名声明亦不能证明同一声明仍然存在。物理文件路径是地址，不是游戏实体关系。`PackWorkingCopy.revision` 是内存已受理修订，`savedRevision` / `savedStamp` 是持久化事实；存储完成不等于该修订已被正式采用。当前作者范围由成功采用的记录向量限定。实例留存的输入、选择和焦点相互独立；同一文件不同实例共享持久化事实，但不共享未提交的原文，也不把别的实例的完成事件当作自己的操作完成。

**操作选型。** 以下源码路径均相对于 `src/`，测试文件均位于 `tests/engineering-modularization/`（除特别注明）。

| 操作 | 最小正式入口与受理 | 失败、重试及验证 |
| --- | --- | --- |
| 普通必填成员 | `ui/workspace/neo-entity-pages.ts` 的 `writeNeoMember` → `data-services/datapack/working-members.ts` 的 `changeWorkingMember`；定位声明、校验结构及领域规则，再提交文件 | 不补写显示默认值，必填项不能 clear；旧修订拒绝后保留输入。测 `working-members.test.ts`、`neo-entity-member-page.test.ts` |
| 可选成员 | 同一命令用显式 set / clear；`resourceId` 资源用 `changeWorkingResourceMember`，单例用 `changeSettingMember`。共同的成员校验不改变各自定位及事务 | 0 / false 不能当缺省；空串、null 与清除以契约及页面明确的输入规则区分。保护待修正原文，合法同值不额外创建修订；测 `working-members.test.ts`、`entity-files.test.ts` |
| 引用 | 公共 Navi 与 `ui/workspace/author-semantic-reference.ts` 解析当前作者 owner/dependency；确认时重核引用及权限，普通声明走成员命令 | 无同版本证据的历史引用仅显示原值，不借用当前索引，不允许过期按钮写入；测 `author-navi.test.ts`、`author-world-entity-sources.test.ts` |
| 集合 | `changeWorkingCollectionMember` 用索引及原元素见证执行增删替换/移动；专业支付 `changeSpotUpgradeCost` 以等级和支付 ID 定位；IAS 默认名单由 World bindings 决定确认时机 | 旧索引/成员值拒绝，不按相似名字猜测；领域校验保护真实关系，集合修改仍是一笔命令。测 `working-members.test.ts`、`neo-world-author-relations.test.ts` |
| 领域结构 | 例如 `ui/story-editor/working-node-commands.ts` 的 `planWorkingNodeMutation`、`planWorkingNodeOrder` 产生节点编辑计划，由文档会话提交 `changeWorkingDefinitions`；地图保持自己的节点和引用规则 | 节点内部局部 ID 由其所属文档及业务约束保护，非全局实体；不把节点列表全当普通标量去掉专用校验。测 `story-editor-command-plans.test.ts`、`r1-regressions-working-declarations.test.ts` |
| 多声明事务 | `data-services/authoring/content-change-plan.ts` 的 `planContentChange` / `applyContentChange` 为全局身份改名与移动核对查询修订、引用、旧文件等；Story 的改名还遵守该域的引用计划 | 预览不是授权；确认重核，不拆成逐个成员即时写入。删除使用 `deleteWorkingEntity` 的当前引用保护；测 `author-editor-history.test.ts`、`authoring-project-index.test.ts` |
| 文件资源 | `data-services/datapack/working-picture.ts` 的 `replaceWorkingPicture` / `importWorkingPicture`，新资产和 Pic 声明同事务；Markdown 由 `ui/workspace/author-markdown-workbench.ts` 文字文件提供者管理 | 读取/编码结束重新核对当前来源，不覆盖旧二进制路径；Markdown 观察文件世代及输入代次、组字、换行，按真实文件冲突处理。测 `working-picture.test.ts`、`author-persistence-isolation.test.ts` |

这些类别不是七套新接口。只要相同意图已有成员服务，就复用它；需要专用定位、业务规则、原子事务时仍保留领域命令。普通成员适配器不得自行调用运行时写接口，也不得借独立文件编辑器绕过原值/修订检查。原始文件救援允许按其文本编辑合同保存，但不代替专业结构命令。

**反馈与离开规则。** 所有写入严格区分未受理输入与已受理修订。合法输入按页面现有失焦、即时点击或确认节奏提交；非法组合输入留在原实例，恢复记录仍属于对应工作文件，不能把这些输入标为已保存。写入后用现有 `AuthorViewSave.save/retry/watchPending/invalidate` 观察同一份回执；`readAuthorViewSaveState` 读取真实文件状态用于重开。确实需要无等待提示的后台提交，通知必须归属该次原始工作修订及目标（现有 `flushAuthorEdit`），过期回执不改当前页状态。未知响应沿原票据继续确认，已知失败重试不重新执行领域业务操作。全局错误不作为唯一恢复入口；页面切换只解除旧观察，不撤销已受理的存储责任。用受控 Promise 在 A 写入后切到 B 再放行，覆盖成功/失败、新输入和重开，比较 A 持久化内容与 B 输入焦点；见 `author-view-save.test.ts`、`author-action-receipt.test.ts`、`author-story-view-save.test.ts`。

**三个开发走读。**

1. 新可选字段：先查 `data-services/contracts` 或该域真实契约，标注字段是否真的允许 clear / 默认 / 空串；按 [[ai/guide/conventions/schema-sync]] 生成并核验 Schema，按 [[ai/guide/neo-editor-composition]] 增加普通字段描述。沿原 NEO 成员命令，不添加存档服务或实例管理分支。独立样本验证缺省不写、合法值、非法未受理输入、保存失败重试、冷读、clear、历史只读；再验证游戏读取缺省行为不变。
2. 改 ID：从精确来源实例取得查询和声明地址，使用已有身份变更预览/确认与多文件命令。重查引用、冲突、新旧位置及权限；不能把 id 当普通 `set`。应覆盖 stale 预览、原声明迁移、所有相关引用原子更新、撤销及失败重试。
3. 替换图片：区别 Pic 声明 ID 与素材文件地址。用现有 Pic 文件命令生成新路径和字节，不覆写仍可能被历史版本引用的旧素材；读字节后再查仍为当前可写文档，原声明 `src` 在同事务更新。测试延迟读取后切换源、保存失败、回读原版、其他 Pic 或历史仍持有旧素材。

针对性测试优先于新建管理组件；Schema 变更时执行 `check:schema`，公共职责变更时执行 `check:architecture`，机制说明更新后执行 `check:docs`。不以测试名称或函数名推断所有入口已验收，必要时复验实际 NEO 操作。


### 从需求找到正确的代码

不要把目录名当作职责分层。当前工程的调用关系是：**引擎及领域规则 → 数据与声明文件 → 编辑会话与工作台 → 公共控件 → 各 NEO 页面组合**（这是职责依赖方向的阅读顺序；调用时页面向下请求，回执向上通知）。实际没有要求每一步先经一层包装器。

| 想修改的职责 | 首先定位 |
| --- | --- |
| 游戏规则、合法条件、数值计算、正式采用和试播 | `src/engine`、`src/arona-clicker`；例如 Runtime 的 `getEditorPackSources`、`createWorkingStoryAuthoringPreview`。不要在编辑器自造游戏规则。 |
| 作者声明位置、索引、权限、工作修订、文件事务 | `src/data-services/{authoring,datapack}`，重点 `authoring-project-index.ts`、`working-members.ts`、`working-copy.ts`、`pack-storage.ts`。数据命令拒绝时不提交，保存失败时用原 action 及明确回执。|
| 编辑来源、导航、活动实例/版本 | `src/ui/editor-application/{application,documents,navigation,author-sources}.ts`，`src/ui/workspace/{editor-workbench,browse-instance-manager,author-file-versions,author-declaration-controls}.ts`。前者装配与索引协调，Workbench 拥有活动标签和视图租约；`AuthorContentSession` 才拥有接受的声明版本。 |
| 控件、导航树和弹窗 | `src/ui/components/shared/{navi,navi-directory,neo-controls,editor-dialog}.ts`；普通 Navi 候选由 `workspace/author-semantic-reference.ts`，Story、意群等纯查询由 `workspace/author-navi-query.ts`；`author-navi.ts` 只装配独立选择弹窗。共同显式关闭的弹窗使用 `openEditorDialog`，宽度及滚动规则在 `neo-document-shared.css`，不用加载 Story 业务 CSS。 |
| 专业编辑服务与 NEO 页面 | Story／Entry 在 `src/ui/story-editor`，IAS 在历史命名为 `src/ui/runtime-editor` 的目录，普通实体、Enhancement、Map、Pic、Markdown 在 `src/ui/workspace`。页面组合可直接调用既有领域命令；不要看到 `workspace` 就把专用行为扩大为全局控制器。 |

**新增作者实体**：先决定其是否有独立声明身份。若有，从 `src/data-services/contracts` 与 Datapack 表定义、Schema、声明路径与索引 (`authoring/definition-catalog.ts`、`authoring/reference-index.ts`) 开始，验证导入、编辑和构建都消费同一声明。核对普通实体的 `workspace/entity-document.ts` 的 `documentFields`，`neo-entity-pages.ts` 的字段描述，以及 `entity-workbench.ts` 的工具和目录分派能否承接；已有文档类型通常只需组合末端控件，不单设 Controller。需要全新独立视图时按工作台注册契约接入，不用另建路由/持久化系统。验证新实体可在合法包目录打开、选择、修改、保存、冷读、历史只读及用于游戏；按依赖验证引用和保存错误。

**新增普通字段**：如果已有合法字段只缺 UI，先找 `neo-entity-pages.ts` 的 specs 与 `working-members.ts` 的成员形状及领域许可；`entity-document.ts` 的 documentFields 键用于普通实体路由支持，字段字符串并非现行 NEO 成员命令的白名单。不需要先改 Schema 或控制器；真正新增数据字段才修改契约并同步生成 Schema、检查索引及消费者。控件的原文、成员命令的 set/clear、事务回执为已有路径。特殊数值、表达式或条件仍交领域服务。检查 0/false、可选清除、错误原文、失败重试及历史只读。

**新增多选引用**：参考 StoryEntry 的适用 Init（`story-editor/authoring-view.ts` 的 `neo.navi` → `neo-navi.ts` → 公共 `navi.ts` → `entry-actions.ts` ／ `working-entry-commands.ts`）。快选和高级共用一次确认规则，候选去重，以原值作见证，浏览/取消不写。普通实体通用 specs 目前只有单选 reference，提交取 `values[0]`。实际新增多引用时要显式表示基数、读写数组、空集含义及来源校验，并核对声明、引用索引和构建对于该字段的实际处理。领域校验要区分新增的引用和已存在值的保留或移除，避免来源索引重新建立期间合法移除被误拒（参考 theme-member.ts 的 beforeRefs 处理）；新增引用仍须核对准确来源及有效目标。不要重写 Navi 或改变已有单选语义。相关验证：`tests/ui/workspace/neo-navi.test.ts`、`tests/engineering-modularization/author-pack-browser/organization.ts`。

**新增专业工具 / 局部节点**：参考 `workspace/neo-value-expression.ts`，它接受来源、专业校验、当前视图守卫和一次 commit，运用公共弹窗但不把表达式知识塞到 Modal。地图和 Story 节点仍由各自文档及专用命令持有局部身份；保存前核对所属记录和原元素，不能将局部 ID 当全局实体 ID。会产生暂时非法原文的工具使用已有 `author-local-input.ts` 组/字段身份与恢复机制，核对 `neo-professional-input.ts` 的识别映射。如果是新 provider，核对挂载/离开/释放、重复打开和悬置恢复，尤其不要让迟到动作写到另一标签。Pic 字节和历史阅读参见 `pic-preview.ts` 与 `data-services/datapack/working-picture.ts`：保留精确版本及来源，异步完成重新检查，缺图不是借当前 Registry 兜底的许可。验证新工具自身真实动作、取消、只读、切源、重入、错误和资源释放。

## 应用入口与工程检查

Vite 配置将 `/game` 路由到游戏 UI。独立编辑器的 HTML、路由和构建入口已移除。项目脚本承担生成、诊断与测试：

| 命令 | 用途 |
| --- | --- |
| `npm run gen:schema` | 从 Engine 与 Datapack 契约生成现行作者 JSON 结构 |
| `npm run check:architecture` | 检查 Engine / Data Services 依赖边界 |
| `npm run check:docs` | 检查 Markdown、WikiLink 与文档结构 |
| `npm test` | 运行 Vitest；详细输出保存到 `.test-artifacts/latest.log` |
| `npm run ui:callgraph` | 分析 UI 调用链，按参数输出局部摘要或结构数据 |
| `npm run datapack:export-base` | 将默认 TypeScript 内容导出成标准 Base Datapack 目录 |

`gen-engine-schema.mjs` 的 `--write` 会更新 `src/data-services/authoring/schema/current.gen.json`；该文件是生成产物，应从契约和生成器修正。Vite 路由、Schema 生成、静态边界检查与测试分别验证不同层面，不能相互替代。

源码入口：`vite.config.ts`、`index.html`、`src/ui/main.ts`、`scripts/gen-engine-schema.mjs`、`scripts/check-architecture-boundaries.mjs`、`scripts/check-docs.mjs`、`vitest.config.ts`。

相关测试见 `tests/engineering-modularization/current-schema.test.ts`、`current-project-layout.test.ts` 和 `engine-vertical/product.test.ts`。游戏界面的读写入口见 [[read-model-and-ui]]。

### DEV 高级编辑器导航

仅在 Vite 开发模式中，游戏 UI 启动后会注册 `window.__devUI`。`ready()` 等待 API 注册完成；API 注册发生在游戏数据装载、Controller 挂载和首帧之后。`current()` 读取实际 Workspace route、当前 Story/World 资源、宿主布局信息与左右栏宽度，并报告当前是否正在导航。它不回显最后一次请求。导航必须等待返回结果 `ok: true`；这表示正式业务入口已完成、必要 surface 样式已加载、目标资源已激活或定位，且对应宿主可交互。

开发调试优先用短链接。打开 `/game#story/base:story:abydos_daily_committee` 或 `/game#area/base:area:abydos_campus`。支持 story、entry、init、area、spot。ID 作为一个路径段编码，冒号可保留。精确指定来源可追加 `?source=pack:记录ID`，正式作者导航只使用当前允许的包来源，不使用已退役的持久化草稿恢复入口。仅改当前地址的井号部分即可在原页面跳转，`#game` 返回游戏。地址是一次跳转指令，手动切换标签后用 current() 获取实际位置。

在开发者控制台运行以下命令。instances() 按标签顺序列出当前实例，recent 从 1 开始表示最近激活次序。资源 URL 可重新定位仍存在的来源。实例片段可区分同资源的多个标签。恢复后的标签沿用原实例 ID，主动关闭的标签不再恢复。

```js
console.table(__devUI.instances())
const here = __devUI.instances().find(row => row.active)
await __devUI.navigate('#area/base:area:abydos_campus')
await __devUI.navigate(here.url)
__devUI.current().url
```

脚本与 URL 共用同一导航协调器：

```js
await window.__devUI.ready();
await window.__devUI.navigate({ page: 'story-editor', target: { kind: 'story', id: 'base:story:schale_welcome' } });
window.__devUI.current();
```

`navigate()` 接受 `{ page: 'game' }`、`{ page: 'tab', id }`、`{ page: 'story-editor', target?, source? }`、`{ page: 'world-editor', target?, source? }`。导航到 Game 是明确切换到普通游戏页；高级编辑器的“退出编辑器”则执行正式退出门禁并恢复进入编辑器前的返回位置。二者不共用新建历史栈。相互竞争的请求按当前请求身份处理，过时请求返回 `superseded`，不能覆盖较新的导航。目标无效、样式准备失败、业务门禁拒绝或宿主未就绪时返回结构化失败码；协调器恢复此前路由，Story/World 目标自身失败时保留既有会话。已通过门禁完成的合法持久化写入不回滚。正常浏览导航不直接保存玩家存档；作者输入结束及必要的文件保存由工作台离开门禁协调。

URL 形式为 `/game?devPage=story-editor&kind=story&id=base%3Astory%3Aschale_welcome`，Entry 使用 `kind=entry`，World 使用 `devPage=world-editor&kind=init|area|spot&id=...`；`/game` 重定向保留 query。`devPage=game` 明确导航到普通游戏页面。重复、缺失或不匹配参数会作为无效请求处理。开发 Mode/View 覆盖仍返回 `unsupported-layout-override`，不写入 `EditorLayoutService` 的基础偏好；NEO 保留现行分隔线交互，Ribbon 不承载模式切换或布局预设。

实现入口为 `src/ui/development/dev-navigation.ts` 与 `src/ui/main.ts`，路由 query 保留见 `vite.config.ts`，定向回归见本地 `tests/ui/workspace/dev-navigation-routing.test.ts`。生产构建不注册该 API；本接口只服务本地开发导航，不是通用 RPC 或平行 Router。

## 选择正确的检查

修改源类型时，Schema 生成与同步测试检查编辑器字段契约；Registry 校验与领域测试检查内容能否装载及其行为。`check:architecture` 检查静态依赖边界，`check:docs` 检查文档机械规则，都不能证明运行时功能正确。作者字段的生成和校验过程见 [[editor-schema-to-form]]。

## StoryEntry 基础分类

Entry 将触发方式、业务门控、奖励及目录位置分开。激活方式切换时核对关联池与有效作者数据；目录位置仅组织导航，不自动改变入口的适用范围。首次、重复及条件奖励的结构按 Entry 所属文件编辑，其他未涉及字段保持。共享引用选择与反查必须校验精确来源、实体类型和修订；来源不存在或歧义时不得借当前游戏 Registry 伪造作者引用。

正式入口见 `src/ui/story-editor/entry-activation.ts`、`working-entry-commands.ts`、`working-entry-fields.ts` 与目录管理模块。操作回归见 `tests/engineering-modularization/r1-regressions-story-forms.test.ts`。
