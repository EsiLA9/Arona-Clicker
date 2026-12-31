# NEO 退役后的五层审查与投资顺序（1333–1340）

**结论：保留现有作者文件事务和 NEO 工作台，不重新设计五层框架。** 最明显的问题是某些页面、工具还在自行判断“此刻该读谁、能否写谁、应该向哪个文档交付结果”。它们比公共组件的样式差异、文件体积更值得优先处理。下文先给负责人可以直接裁定的三件事，其余附表保留完整证据、入口清单及反证。

- 对照 1269 产品修订 `ece7e857`；实际审查产品源码 `8b417b8d`。HEAD 期间经过 `86c97e74`、`6187b30b`，后两者只改 Afterclass。期间对 `src/ tests/ scripts/` 的差异检查为空。1269 后 `27e39b80` 是测试来源围栏整改，随后 1330–1332 小组维护是实际产品变化。
- 本报告是静态源码、调用方、Git 历史与已有测试证据审查。1264 真实入口核签与 1330–1332 的实际回归是明确的历史证据；本专题没有重跑全仓、修改源码、访问真实用户资料或重新进行全量实机验收。**源码发现、潜在反例及已有测试证据分开陈述。**
- 情景假设：目前 NEO 是唯一正式编辑器。要求只读取已正式采用的作者记录及其合法依赖；历史没有确证的同版资料就保持原 ID、原文本和只读，不跳当前内容；有效工作稿、历史及旧盘原文均需保留。已经受理的文件操作与尚未受理的旧页面点击必须区别。

## 1. 一图看清层级

```mermaid
flowchart LR
  P["NEO 页面：Story / Entry / IAS / Entity / Map / Pic / Markdown"]
  U["公共 UI：Navi、Tabs、Tree、Modal、字段与滚动"]
  M["编辑管理：EditorApplication、Workbench、各文档 Provider"]
  Q["作者读模型：正式来源、工作稿、AuthoringProjectIndex"]
  F["文件层：WorkingMembers / WorkingDefinitions / PackWorkingCopies"]
  DB["原文、working revision、保存 head、历史与事务回执"]
  R["Runtime：候选校验与正式 Adopt"]
  G["玩家实例 + Registry"]
  P --> U
  U -->|"候选与确认"| M
  P -->|"领域专用命令"| F
  M --> Q
  Q --> P
  M --> F
  F --> DB
  DB -->|"回执、订阅"| M
  DB -->|"显式采用、固定输入向量"| R
  R --> G
  R -->|"正式来源及授权"| Q
  G -. "玩家/临时读模型，不是作者事实" .-> P
```

这里的箭头既包含调用，也包含明确标注的状态通知，并不是要求层层写转发器。NEO 直接调用 data-services 成员写命令在很多地方完全合理；真正需要约束的是命令接受时的记录、修订、文件地址、历史状态与所有权。

| 层 | 目前有实际价值的统一能力 | 审查结论 |
| --- | --- | --- |
| 引擎与产品 Runtime | 有正式 adopted 记录、编辑授权、只读依赖、独立试播及玩家 Registry，拒绝旧整包直写 | 不是重新编排引擎；个别异步文件操作尚需补最终接受点授权验证 |
| 文件服务 | 当前作者原文、不可变 copy、rev 与已保存 head、同包 transaction queue、原子多文件动作、回执、历史、冲突、索引 | 底层事实与保存队列基本一处；ResourceDefinition、专业 raw 输入有不同写粒度及校验语义，值得针对实际字段收敛而非重写 |
| 编辑管理 | 统一浏览身份、注册、挂载、历史、导航、关闭计划、来源观察；AuthorViewSave 公共 | 页域有各自局部输入/accepted 回执观察适配与产生状态，合理差异与重复反馈混在一起 |
| UI 组件 | 真实公共树、Navi、SwitchTabs、关系卡、Modal、neo-controls、表头/滚动及复杂条件效果控件，各有多个真实消费者 | 不是只共享 CSS；历史候选在部分消费者自行读取当前 index，组件无版本信息；有局部专用选择器、重复绑定及输入提示 |
| 末端页面 | 39 类正式实体/单例在真实 Provider 分派；另有 Extras 与专业工具；Story/IAS/普通/强化共用多项 UI，却各保留领域组合 | 现有入口数量并不证明全字段编辑；地图画布、Story 演出、Pic/Markdown、包管理的特化本身合理 |

## 2. 建议首批只做三件事

优先级综合数据安全、错误信息对用户的影响、可验证性与改动成本。第二、三项不依赖大规模重构；可先采集第一项反例，若实际风险未成立则保留记录、转做其余。不是本轮施工授权。

### 第一优先：文件恢复的正式授权必须持续到新工作稿被接受

**风险高，真实代码路径已确认，是否能在当前界面完整发生竞态仍需专项反例。**

- 真实用户入口：`src/ui/workspace/pack-working-files.ts` 的恢复封存切换草稿操作；Runtime `restoreAuthorSwitchRecovery` 起始检查正式 editing → await 封存读取及 digest → 若旧包已有 working copy，就跳过 `openAuthoringWorkingView` 的来源检查 → `PackWorkingCopies.restoreSwitchDraft` await reload/生成 candidate → recordHistory、replace/queue.accept。
- 现行恢复检查 copy、作者 epoch、saved head/文件版本是否吻合，不能证明期间仍锁定同一正式采用记录。A→B 后如果保留了原 A 的 clean copy，存在 A 的迟到操作在 B 已采用后才形成新工作修订的可能。没有观察到线上已发生；正常单个 modal 也可能提前拦截导航。需要受控异步测试，不应宣告“已导致用户数据损坏”。
- 同类 commitAuthorOrganization、reconcileAuthorView、restoreBaselineFile 在 Runtime UI 窄接口未像 write/writeFrom 一样统一加正式范围；它们有已经存在的业务/事务保护，不能忽略。应逐个追到实际接收点，不一刀切断文件库、历史导出以及已受理旧票据合法保存的能力。
- 最小改法：复用现有正式 generation + record + editing scope 的见证，结合具体恢复/组织/冲突服务最后一个接收点的 current guard；在 await 后再验，而非新建权限系统。只禁止旧未受理动作，不阻止 A 先前已经接受的保存队列、失败重试/丢响应核查。文件服务仍独立支持合法 CLI/导入用途。
- 复验：用测试 store 挂起恢复材料读取、reload、candidate 解析三个时点，切 A→B 再释放；旧请求拒绝且 A 的 revision/history/save queue 均无新事务，B 不受影响；反向验证已经接受的 A ticket 仍可结算。既有采信测试可定位 `author-action-receipt.test.ts`、`author-unadopted-source.test.ts` 及切换恢复专项测试。停于能证明最终接受点授权正确，不扩大旧草稿兼容范围。

### 第二优先：历史页的一切引用必须读历史证据，不能仅把写控件禁用

**源码已确认实际可达的当前索引/跳转绕过，影响信息正确性，尚未进行本轮实机重现。**

- 历史 Entity 的 row 值来自所选声明，但 `entity-workbench.ts` 仍把它投影到 `neo-entity-pages.ts` 或 `neo-specialized-entity-pages.ts`。二者候选由当前 ctrl.index() 构建，canBrowse 仅检查 source，browse 调 ctrl.files.openDeclaration；Navi.readOnly 明确保留高级查阅，不阻止用户浏览但禁止写。
- 具体例：Item.iconPicId、CharacterVariant.themeId、历史 Gacha.members/featured；旧版本引用 ID=X，而 X 的当前名称/路径已变化时，历史页面仍可能用当前 X 的候选说明甚至跳到当前。Navi 的 witness/valid 只能证明当前候选没换，不能构成同版证据。EditorApplication 的正常当前导航只检查当前 owner/index/path；在它那里一刀禁止所有历史页发起导航会破坏用户主动打开其它标签的正常行为。
- 真实共享对照：`author-semantic-reference.ts` 的同版引用 guard、`neo-author-relations.ts` 历史无完整索引时不判断引用，Story 历史只显示本篇直接关系，IAS、Map 部分控件已有历史来源。Generic 自己的 nameOf 也试图历史回退 ID，但没有覆盖 Navi、列表选项和专用页。
- 最小改法：页面统一使用 AuthorFileView 所绑定的引用读取/浏览能力作为事实来源。历史没有同版索引时，仅展示历史实际 ID 与可确认的值，禁用跳转；正式只读依赖的当前态仍可查阅。不要为历史凭空生成整个历史 Registry。核对 generic、Gacha、Gameplay B、Theme/成长器的真实消费者。
- 复验：隔离工作稿中对同 ID X 的名字/路径变化，切回历史实际通过 Item/Variant/Gacha 只读控件查阅，不可把当前候选当历史；取消/切换后迟到事件不回填，切回当前正常浏览且不写；普通正式已采用只读依赖仍合法跳转。对应 `author-file-version-selection.test.ts`、`neo-navi.test.ts`、`neo-navi-witness.test.ts`、`author-story-effective-relations.test.ts` 已定义相邻行为，新增当前缺失的 generic/specialized 历史投影对照。此项是 1334/1336/1337/1338 共同发现，只计一次。

### 第三优先：修复固定只读依赖的显然无效缓存

**确定的源码问题：缓存命中条件实际不可能稳定；真实耗时还未测量。改动小于“优化全部 DOM”。**

- `WorkbenchAuthorSources.worldAuthoringSources` 逐个读取正式采用普通态记录 D；`fixedProjects` 比较 fixed.datapack !== record.datapack 决定是否重新 compiledProject。真实 Runtime getPackRecord、read-model/host binding 分别克隆返回对象，因此同记录每次读到的新对象会重复编译；上层 authoringProjectIndexCache 又比较 project 对象，进一步失去命中条件。
- 对照：`entity-document.ts:sourceRecords` 已按稳定来源对象保存普通包 read snapshot；runningPackSourceReader 在向量变更时才换稳定身份。无需缓存可变 Registry，本质用已经有的 generation、recordId 和不可变版本/digest，而非 clone 对象引用承诺内容没变。
- 复验：真实 host read model + 正式 A/D 源，连续多次授权编辑 A 字段，统计 D 的 getPackRecord/compiledProject 调用数；同版本 D 不重复编译、换记录或版本只重建一次、旧源 guard 仍生效。已有 `author-source-coalescing.test.ts` 保护编辑稿读取合并，需补真实 deep-clone 端口反例。同步记录实际索引更新时间与可能的 DOM 影响；没有数据前不宣称特定百分比提速。

## 3. 其余独立实现清单（按依赖与代价排）

“复用”不是统一成一个万能表单。下表归类决定整改动作；更详细的路径、符号、测试见附表。

| 发现 | 分类／受影响实际消费者 | 最小调整与验收／不调整代价 |
| --- | --- | --- |
| 正式源 vs running 来源仍有少量混用 | 直接复用。datapack-explorer、目录 editing pack picker、原文跨文件跳转 loaded | 作者入口统一已有 editorPackSources/authorPackAvailable，DEV 看运行内容仍独立；测试临时 running 多出来源、formal 不变。通常二者相等，尚非泄漏实证；不改会有错误候选或假可操作提示。待第一批授权验证后局部整改。 |
| Story/World/Entity/Markdown 受理与回执观察适配重复 | 补小公共能力后组合；Story 约 8 条 copies.flush().catch 全局提示，其他 Provider 用 AuthorViewSave/current；底层无第二队列 | 先令同一来源 A 的失败回执发生在切到 B 后，核对 A 状态可重试、B 不被旧提示/状态抢占；复用已受理 action owner 与统一回执观察，保留各自输入、领域命令和接受时点。不应把所有直接 flush 机械替换，不做会让每种页面形成不同失败体验。 |
| ResourceDefinition 在独立资源行/整文件边界有专用写逻辑，普通声明使用 member scope | 补公共能力后组合，需先确认真实冲突；resource-definition-working / working-members | 用同资源不同字段、坏的无关 JSON、0/false/缺失与另一窗口提交构造反例，必要时将 resourceId 的定位和细粒度 revision scope 复用普通成员服务。保留不同 key 类型及单例语义。现行 CAS 仍拒绝冲突，未发现数据损坏；不改主要是更保守冲突与读取不一致。 |
| 普通 Neo scalar 与专业 raw 输入两条提交 | 部分直接复用。entity-document.saveEntity、neo-entity-pages.saveNeoEntityPending、entityTool.submit | 只迁当前有两种行为的 typed/member 字段，使可选字段、clear/0/false、失败保留一致。Map/Pic/Enhancement 的特定集合/字节及救援 raw 仍有必要；先用一次新增字段与并行冲突对照。长期不收束使每添加字段要维护两种校验。 |
| Pic gallery 可能将迟到的 undefined 缓存为永久缺图 | 证据不足，优先构造复现。pic-gallery.ts:entryFor/load | 挂起旧请求，A→B→A 同地址/修订，区分 canceled/stale 与 confirmed missing；若证实则仅缓存确定缺图、清理已结算 promise。不要全局弱化 Pic 校验。 |
| 领域嵌套跨实体选择仍用本地 select | 补公共能力后组合；DropTable itemId、PassivePool children、Shop 商品、Profile avatar、成长装备等 | 有真实跨包候选与目录搜索需求的 ID 用公共 scoped Navi，保留小规模局部 ID、布尔/固定枚举 select；同 ID 歧义、来源换代、取消、历史回退与合法范围回归。不应为了所有 select 外观相同强制改用户操作。 |
| 集合/复杂弹层归属于 Story 但已被多个领域真实消费 | 局部归属收束，不改功能。neo-collection、通用条件效果、工作列表、关系卡 | 只有发生具体迁移需要时改归属并保留独立 CSS 加载；不再导入整套 Story 样式。复用是真实存在的，不改并不立即破坏行为，主要是维护者对模块职责产生误解。 |
| 未提交/无效输入状态展示按页面有差异；行级错误与 IME 一部分独立 | 补小能力后组合，参见 AuthorLocalInput、neoLine 和 Story held input；不是存储服务重写 | 先测同类非法输入不覆盖原文件、保留用户候选、Esc 放弃、失焦与输入法；把通用可达错误和 pending 状态呈现收束，地图实时坐标和专业列表保留差异。不做会累积不一致提示而不是直接损坏数据。 |
| 旧 Runtime state/pack-export 主要仅测试消费；旧 linked-story-navi/combobox/dropdown 尚有 Controller 引用但缺正式 DOM 生产证据 | 待证实无主后移除 | 以生产者+静态及动态入口双重检查，不以文件名或 TS 引用判定。将真正有效的旧键零触碰、资产字节、正式发行等断言迁到当前正式入口，再移除无消费者辅助；保留开发工具必要用途与用户原件。历史测试单纯锁定旧 in-memory 状态不必无限维护。 |
| Markdown 与原文文件两种换行处理、索引落后时工作稿同步 fallback | 保留专业特化，证据不足时不抽象 | 现有 Markdown 明确保留同一来源换行；原文工具必须能修救坏 JSON、独立字节。用 CRLF/BOM/混合换行及无操作对照证明意外改写才统一文本策略。一次开发 ZIP LF 修复不能推广到用户资料。当前索引 fallback 防止 active DOM 瞬间消失，先采样再决定缓存合并。 |
| Story 彩色身份与 generic 固定 ID、专业目录和真实声明页不同 | 保留领域特化；功能覆盖需负责人裁定 | 现行共享关系/ID 校验/公共控件已经有基础；未来若开放普通实体改 ID，应接真正文件改名及引用保护，不是只加一只按钮。派生 Story Directory 的移动/排序不是普通文件字段。不得用全自动表单消除差异。 |

## 4. 为什么不推荐再拆“大控制器”

参见 1339 历史取样。以最近 300 次涉及 src/tests 的提交统计，UIController 被改 76 次、StoryController 39 次、Workbench 19 次、working-copy 只有 3 次；最近 100 段分别 10、12、10、0。共改只能说明曾经共同变化，不能直接判定职责不合理。

- UIController 为外壳组合、应用排程、游戏页面挂载。新增普通作者字段无需动它；1330 已清掉具体旧表单钩子。保留组合根，而不是降低其合理扇出。
- StoryController 仍管理业务表单、演出、预览，以及某些共用反馈。继续收束真实职责：优先查上述旧反馈时序、不重复保存。不要把所有 Story 私有动作硬搬成公共 CRUD。
- Workbench 的文档 identity、prepare/commit/rollback、ClosePlan 和 Provider 挂载集中有价值。拆分必须由同类实际消费者证明；把导航分成更多包裹函数不能自动改善。
- PackWorkingCopies 相对稳定且完整拥有事务、原文、history、队列及 source leases。当前底层没有两套正式持久化。应先验证特殊成员的粒度和授权，保留事实 owner，不按 1001 行拆。

架构检查中五组 mixed SCC 是 review 项，不等于运行时循环。Navi 的反向类型引用已在 1332 证实；本轮不以调整阈值或移除提示代替整改。

## 5. 交付与核验路径

| Task | 专项证据 |
| --- | --- |
| 1333 | [[ai/initiatives/editor-layer-audit/evidence-1333|五层实际样本：普通可选字段、Story→Entry、IAS、Map、Pic、Markdown]] |
| 1334 | [[ai/initiatives/editor-layer-audit/evidence-1334|正式采用/隔离/权限的 A–D 准入矩阵、反例与固定依赖缓存]] |
| 1335 | [[ai/initiatives/editor-layer-audit/evidence-1335|原文、工作稿、head、历史、事务、变更粒度与恢复边界]] |
| 1336 | [[ai/initiatives/editor-layer-audit/evidence-1336|编辑生命周期：接受、拒绝、取消、关闭、历史导航及回执]] |
| 1337 | [[ai/initiatives/editor-layer-audit/evidence-1337|公共控件九类真实消费者、样式与挂载/释放矩阵]] |
| 1338 | [[ai/initiatives/editor-layer-audit/evidence-1338|39 个入口和 Extras、专业工具对应的页面族及真实偏差]] |
| 1339 | [[ai/initiatives/editor-layer-audit/evidence-1339|四个大模块、实测 Git 共改频率、新字段修改面与测试约束]] |

- 表中路径可由现行 repo 定位；附表明确列出源码符号和实际消费者，而非仅从旧 Wiki 推断。历史 1264 39 类入口、1269 退役、1330–1332 56 项定向验证不是本轮测试重跑。
- 后续如获授权实施，最低应采用对应专项测试（`npm test -- <相关文件> --maxWorkers=1`），`npx tsc --noEmit`、`npm run check:architecture`；若实际改动 Schema/开发包再运行相应校验。数据安全反例先用独立测试资料，必要时浏览器验证，绝不以修改真实用户资料作为样本。
- 本轮仅运行文档与任务一致性、Git 范围/差异检查，状态为待验收。未发现应迫使 NEO 回到 Classic 的现行功能；也不宣称已排除所有越权、数据损坏或异步竞态。

**停止条件：** 调查结束，交付本报告与附表。负责人裁定是否执行首批三项中的全部或部分；未授权不创建后续 Initiative、不修改产品、不归档、不代替负责人核签。
