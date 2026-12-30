# NEO 公共组件与使用者复核（1250）

## 调查结论

基线：`acf4bda9`，本轮 1250 只读核实到的源码实况。此前工作已经把不少真实消费者接入公共组件，不能按旧任务描述从头再造。以下文件位置用于定位，不是固定行号契约。调查期间未修改产品源码、未执行新的产物测试；1230–1233 等当前基线的独立运行结果另行记录，不能用本报告代替。

最值得优先处理的不是控件数量，而是四个容易让实际操作产生不同结果的边界：未提交输入的持有、作者引用候选的精确来源、表达式工具真实候选范围、第一次打开时公共样式与页面私有样式的加载顺序。

## 一、公共控件和真实消费者

下表导入数量为本轮对 `src/ui/**/*.ts` 的模块导入文本检索结果（不是调用次数或产品入口数量）。主要真实入口另列，不能以导入即完成验收。

| 组件/服务 | 导入文件 | 真实消费者及职责 | 判断 |
|---|---:|---|---|
| `components/shared/neo-controls.ts` | 44 | Entry、IAS、Enhancement、普通实体、条件/效果对话框、Pic、Map 等 | 已实际共享行布局、文本/选择输入、按钮和只读语义；域验证不属于控件 |
| `components/shared/switch-tabs.ts` | 8 | Entry、IAS、Enhancement 经文档栏使用；Pic 预览背景选择、Map 检查器 | 已共享；本地视图选项不能被当成作者数据 |
| `workspace/neo-document-columns.ts` | 6 | `story-editor/view.ts` 的 Entry、`neo-world-document.ts`、`neo-enhancement-document.ts`、`neo-entity-pages.ts`、`neo-specialized-entity-pages.ts`、`entity-settings.ts` | 已共享中右栏独立滚动、标签、挂载释放；不再套一层公共文档框架 |
| `workspace/working-list-controls.ts` | 14 | 资源数量、支付费用、效果等；Spot、普通实体、Enhancement、Entry、Affector、角色成长 | 已共享对话框、集合动作和表达式编辑；实际候选范围及来源仍需补齐 |
| `story-editor/neo-collection.ts` | 多个真实消费者 | Story、Map 功能集合、Affector 和 working-list | 已复用插入、移动、复制、删除交互；不同业务的局部 ID 与验证仍由各自持有 |
| `components/shared/navi.ts` 和相关模块 | 59（含相关 Navi 子模块） | Story、IAS、普通实体、条件及专用选择器 | 显式候选和引用卡已有复用；部分域仍仅用原生 select 或重复枚举来源 |
| `workspace/neo-author-relations.ts` | 7 | IAS、增强、普通实体、设定等 | 一般实体的作者索引关系与跳转凭据已共享，Story 调用图不是同类简单反查 |
| `workspace/neo-theme-fields.ts`、`neo-entity-presentation.ts` | 各 3 | 普通实体（含 Variant）、IAS、Enhancement | 实际共享专业声明编辑；数据写入各自通过现行作者所有者，不应重写为通用表单 |
| `workspace/pic-preview.ts`、`pic-gallery.ts` | 各 3 | Pic 独立页、作者目录缩略图、Navi/IAS 预览 | 只需收束真实读取/释放边界，勿合并图片素材所有权与业务主题所有权 |

## 二、1251：身份区、主栏页签与文档动作

当前源码已经修正一个历史印象：`story-editor/view.ts:674–715` 的 `createNeoEntryColumns()` 直接调用 `neoDocumentColumns()`，不是独立复制一套中右栏。`neo-document-columns.ts:18–44` 已把 SwitchTabs、独立滚动区域、域绑定和释放组合在一起。`interaction/overlay-scrollbar.ts:249–288` 有 MutationObserver 自动核对结构与受影响容器；不需要为每次内容更新再额外创建新滚动服务。

真实差异：

- Entry `view.ts:369` 的 `baseColumn` 是 Story 宿主、主题 scope 和标题；`697–708` 持有 Entry 专属 `bindDocument`、Navi、只读条件查看以及仅失败/核查时出现的重试 footer。右栏保留 Story 调用、Flag 目录。
- IAS `runtime-editor/neo-world-document.ts:123–179` 的 footer 持续展示现行作者保存状态和动作；中栏还单独订阅工作副本并更新视觉成员绑定，右栏独立更新引用。它们不是 Entry 的剧情会话，须保留其真实所有者。
- Enhancement `workspace/neo-enhancement-document.ts:16–37` 是基本、效果功能、主题表现的专业页面；当前也采用相同文档栏。Pic `entity-workbench.ts` 后段独立包裹中右栏预览滚动区，保留真实图片预览业务，不把图片舞台伪装成普通身份卡。
- CSS 的共用 viewport/标题部件已存在，Entry 仍有部分 Story 特有布局样式；应逐条核对哪些实际通用，不能搬整个 Story stylesheet。

施工建议：在 1235 生命周期和释放规则确定后，仅统一身份/普通页签/保存状态与重试、放弃当前输入等动作的视觉和交互位置；底层提交、版本防护、域绑定保持各自职责。没有独立行为差异的包装不增设服务。

验收：Entry / Init / Enhancement 使用同一栏尺寸和留白规则，宽窄组合、焦点、滚动、只读、失败恢复及关闭后释放；Pic 的预览和地图的画布不是普通表单，保留专有布局。

## 三、1252：集合、支付与表达式

- `workspace/working-list-controls.ts:70–173` 的真实编辑合同为 `effect` / `resource-amount` / `payment-cost`，不是一种可以互换的数据形状。`210–259` 已调用集合和 `openNeoValueExpression` 子编辑器；子弹窗关闭时释放，不直接提交作者文档。
- `runtime-editor/working-spot-payments.ts:66–110` 使用 `neoWorldAmountRows` 描述购买方案与升级条件，实际列表打开由 `editor-application/application.ts:712` 接到公共 `openWorkingListDialog`。
- 明确缺口：`workspace/neo-world-service-rows.ts:16–29` 的 `authorWorldAssetChoices` 只提供 resource / item；`working-list-controls.ts:241–257` 的表达式选择又向这套候选查询 spots / areas / funcletDefs。结果是 Spot 支付表达式虽然有编辑器，但这些真实来源选不到。应只补已有 `ValueExpression` 合同需要的候选种类，不造第二套表达式语言。
- `working-list-controls.ts:88–97` 在一次弹窗中缓存候选，提交也使用缓存；依赖包修订在弹窗期间变化时，旧候选可能仍被视为有效。应保留最初所选身份见证，在确认时重新读精确来源并拒绝发生变化的目标；当前 owner 的 exact copy 检查不意味着依赖版本必然未变。
- `workspace/neo-value-expression.ts:75` 已真实编辑 `ValueExpression` 树，具备私有候选和提交端；不应把原 JSON 文本兼容入口直接删掉，也不能把固定数值型数量自动改变为表达式。

验收：非负金额/零值、常量与复杂表达式、真实设施/区域/Funclet 候选、拖拽/集合排序、取消、错误提示、仍在编辑的文本和来源变更后拒绝；确保取消只丢对话框私有候选，未确认不写工作副本。相关 1238 先完成。

## 四、1253：引用选择、关系和返回

精确作者来源已经具备两个公共入口：

- `workspace/author-semantic-reference.ts:14–58` 将 owner、type、ID、revision、path、occurrence 作为当前选择见证，`resolveSemanticReferenceOpen` 在点击时重新核对；区分无索引与有索引但缺失，不凭同 ID 跳到别的包。
- `workspace/neo-author-relations.ts:14–85` 一般实体关系读取与跳转同样核对当前组合及 occurrence；历史没有同版完整关系快照时明确显示未知，不借当前作者组合构造历史反向关系。

仍有重复的直接作者候选枚举：`neo-entity-pages.ts:89–94`、`neo-enhancement-page.ts:35–46`、`neo-world-document.ts:108–113`，以及 `neo-world-service-rows.ts:16–29` 的资产候选。可在已有索引/引用服务附近提供一个窄选择结果（同一类型的 source / revision / path / occurrence / label），让真正的 UI 消费者使用，不增实体目录或导航总管。`components/shared/navi.ts` 的选择、搜索、树与详情卡已有共用能力。

Theme 的色组、Design 应用目标、图层 Pic 和 EntityPresentation 的 themeId 当前依赖简单 select；真正跨实体的引用可接入已有 Navi 与精确语义卡，局部 slot、host、region、成员序列等非实体枚举仍保持简单 select。优先修复真实用户入口，而非机械地给所有 select 换皮。

`story-editor/neo-relations.ts:31–55` 读取潜在调用图且定位到 Story Node / choice option、Flag 的读写关系；这不等价于普通文件反向索引，应保留其域语义，仅共享卡片、引用见证和打开返回。历史缺精确同版证据时继续禁止跳转。

验收：同 Mod 同 ID 两版本，同包/依赖、候选修改、来源切换、历史和无法唯一定位；引用打开拒绝时当前实例/滚动/编辑状态保持。相关 1239 先完成。

## 五、1254：主题、表现与图片预览职责

### 作者数据和局部输入

ThemeDef（配色、图层、宿主等）与 EntityPresentationDef（默认表现/附加选项以及开放条件）是两类真实声明，已经通过 `neo-theme-fields.ts` / `neo-theme-layers.ts` / `neo-entity-presentation.ts` 共享三个消费者。它们读取作者版本并只提交改变的成员，而不是改变玩家主题偏好。新增的宿主/状态/面板和组件集合仍有局部身份和引用、显式层序保护；未采用包与历史测试已有证据。

实际生命周期缺口：这组专业控件大多只在 `change` 回调时提交，在 `input` 阶段没有使用普通实体的 `EntityDraft.inputs` 或 IAS 的 pending 管理。`workspace/editor-dom.ts:49–58` 会将普通 input/textarea 写成新投影的 accepted 值，只有 `data-editor-pending` 配合 `data-accepted` 等现行保护时才保留。切换标签、实例、版本、或者其他字段触发新投影时，未完成原文或失败原文可能没有所有者。现行普通标量路径 `neo-entity-pages.ts:144–170,306–311` 已有待提交原文和独立保存处理，Pic 普通成员也进入 `EntityDraft.inputs`；不能为 Theme 新造第二套文档管理。等 1235 明确 owner、挂载释放后，要以现有持有/提交/放弃机制补入当前专业字段，保留非法输入，不能仅靠忽略 DOM 更新伪装保护。

IAS `neo-world-document.ts:111–118,160–164` 的视觉成员绑定当次捕获 index/rowsFor/group，`changeWorkingMember` 没传当前作者色组上下文；普通 `neo-entity-pages.ts:89–110` 和 Enhancement typed commit 已带实际作者色组。涉及 group slot 的 IAS 内联主题编辑存在来源验证差异。共用候选解析与 typed 成员校验，只针对真实变化验证，避免作者索引重建短暂空窗抹掉未改变的合法原值。

### 图片读取和释放

`workspace/pic-preview.ts:17–39` 已区别 baseline / lastRunnable / current 读取，历史没有对应原件时不借今天图像。`bindPicturePreview:100–152` 异步读取只在 mounted/AbortSignal 当前时绘制，预览深浅背景是 `editorLayout.viewChoice('pic.center.background')`，不写作者文件；tintable 是真实作者字段。`pic-gallery.ts:17–90` 以确切 copy/record/path/revision 为缩略缓存身份，并在 abort 时解除 IntersectionObserver / MutationObserver 和 tracked 记录。保留这些既有职责，仅统一主题引用 Pic 的真实作者预览调用、错误与历史边界。不要将作者图片文件、主题声明、游戏资源实例合并为一个 manager。

验收：IAS/Enhancement/主题普通页的图层顺序与引用删除保护、状态装饰、组件位置和 Pic 选择，编辑失败输入、版本切换、历史预览不漂移。已存在的 motion、infoItems、paintPolicy、响应式覆盖、玩家主题偏好不因本任务扩建或被覆盖。

## 六、1255：独立样式加载和挂载释放

现状按真实依赖而非文件名判断：

- `src/ui/css/game.css:19` 已在游戏启动 CSS 中全局导入 `editor-shared.css`。通用 NEO 字号、行、按钮、viewport 等实际规则存在于 `editor-shared.css:105–160`。带 `html[data-editor-next-colors]` 的规则跟随现行编辑器颜色 scope，关闭时应退出 scope。
- `utilities/surface-styles.ts:3–35` 的 `ready` / `pending` 缓存已避免重复加载，Story 先加载公共 workspace CSS，再加载 `story-editor.css`；World、runtime 的公共依赖部分重叠。`withSurfaceStyles:38–61` 已有触发节点、latest request 和 owns guard，不能另造全局 style manager。
- `editor-application/visit.ts:60–74` 的资源直达入口只针对 Story 异步请求样式，而且当前 route 可先安装；World 直达未对共同 workspace 样式保证 readiness。预先经过工具按钮时可能已加载，不能据此认定每条冷入口都通过。
- `neo-world-document.ts:31` 与 `neo-cultivate-curve.ts:7` 静态导入业务 CSS；当前控制器链会加载它们。`story-editor.css:686–688,709` 与 `editor-shared.css:138–141` 共享 viewport 的重复规则；`810–829` 明确是 Entry 专属业务布局。在 1267 删除前只收束真实重复/加载职责，不把整个 Story stylesheet 迁到共同页面，更不提前删旧样式。

施工建议：在 1251–1254 确认共同消费者之后，统一 cold editor workspace 所需公共 CSS readiness；专用 Entry/Story/IAS/Pic 相应入口在安装/显示前保证实际样式到位，保持既有加载失败提示并拒绝过期请求。CSS module 已缓存，不为“关闭全部”新建卸载引用计数器；实际释放的应是列绑定、监听、视觉 scope、modal、缩略图/异步回调。已退出页面的 CSS 不得通过裸通用选择器误染游戏。该工作不等于 1267 的旧样式退役。

验收：冷入口 IAS → Pic → Entry 及逆序；第一次与再次打开的尺寸、颜色、预览/焦点；切换和关闭时没有重复绑定、死 modal/retry；退回游戏后 `html[data-editor-next-colors]` 不留在错误 scope、玩家色彩正常。不新建单独“关闭全部”工具仅为验证。

## 七、证据与依赖

此前真实消费者已有回归证据：`tests/engineering-modularization/neo-theme-fields.test.ts` 覆盖未采用作者版本、Theme/ColorGroup/ColorEquipment、Variant 与 Enhancement、图层/宿主/面板/组件局部 ID、失败和历史；`.test-artifacts/neo-enhancement-theme-round3-result.json` 及对应 current/history 截图记录未采用作者 Enhancement 的实际 Edge 操作，保存修订一致、无 pageerror。`tests/engineering-modularization/neo-enhancement-host.test.ts`、IAS 当前正式作者流及 `r1-regressions-*` 是后续回归入口。以上是已存在的针对性证据，不宣称新的 1251–1256 集成验收完成。

依赖顺序保持总索引：1251、1254 涉及挂载与释放的施工必须等待 1235；1252 等 1238，1253 等 1239，1255 等 1251–1254，1256 依赖联合实际验收。1262 是独立停止门槛，没有新授权不提前施工旧协议退役。调查发现的缺口如上，不另外扩张 Task 内容。

## 1251 已施工（daf2de99）

保留原 `neoDocumentColumns` 与已有滚动/挂载语义，不新造列组件。主栏标题使用“入口编辑、世界线编辑、区域编辑、地点编辑、强化编辑”等语义名称，真实身份名/ID 留给共享身份区；右栏使用 `neoDocumentSource` 显示来源及版本、完整技术签名和准确文件路径可键盘展开。只读 Entry 身份卡不再用 aria-disabled 但可聚焦的假按钮。强化原有保存/打开原文件/放弃动作移至与 IAS 一致的底栏，仍使用原域命令。公共样式约束字号、溢出、焦点以及稳定留白。

真实 Edge `neo1251-identity-narrow-result.json` 同次 Entry、Init、强化 1440×960 / 980×760：6个主/右视口均 scrollWidth==clientWidth，来源可展开，历史不聚焦无效按钮，当前编辑身份卡可聚焦，零 pageerror；截图同 tag。`neo1251-document-action-result.json` 实际强化改名只一次 r1、底栏保存收到文件回执、打开源文件实际工作文件弹窗含准确路径，零 pageerror。后续1256仍进行跨消费者联合视觉验收。
## 1252–1253 实际共享结果（a946e3e5）

- 1252：支付/效果共用列表继续保留父候选、子表达式、行 token、显式取消与最终一次作者提交。`neo-world-service-rows` 复用已有 `referenceTables` / `authorReferenceCandidates` 支持真实资源、物品、设施、区域和 Funclet；不再由世界支付独立枚举。对作者 scope 的当前实时索引，提交前核对目标 recordId/revision/path/occurrence；表达式 AST 的直接引用和普通选择同样校验，拒绝来源更新后原选择，不能借运行库填补作者源中实质缺失的目标。Entry、普通实体、强化、成长和现行Affector奖励逐步接入，未授权旧兼容入口仍保留。
- 1252 真实 Edge `neo1252-expression-result.json`：Spot第二购买方案，设施候选26、区域候选15，实际区域设施数+0表达式，子确认不写、父一次r2→r3，兄弟条件及其余成员不变、reload精确，0 pageerror。定向 6文件14/14通过（`neo1252-reference-payments-r2`），包含共享父子来源变化测试、真实作者索引同依赖/无关包、Spot source fence、强化真实界面和成长。新测试不靠空元素或简单 mock 成功替代真实写入。
- 1253：`authorReferenceCandidates` 依据相同作者作用域解析唯一声明，候选含确切源记录、修订、路径和 occurrence。普通实体、IAS、强化、Navi 与条件选择复用，最近访问仍按稳定身份记录。当前 semanticReference 双重核对 generation/来源见证；历史没有完整同版索引，不提供跳入现行目标的链接，即使旧事件仍分发也拒绝。Story 关系的本声明历史节点定位保留，跨文件/包无法确认同版时不提供可用链接。
- 1253 实际隔离 Edge `neo-history-reference-1253-result.json`+current/history截图：未采用B区域关系实际跳同版Init；历史无resolver/link，旧编码按钮不能改变历史实例，恢复current再正常跳转，0 pageerror。作者来源/历史、关系、Navi/真实工作台定向测试多组分别21/21、21/21、25/25。Story controller 的最后历史导航守卫随1243–1249当前职责改动汇合后复查，不能把单个视觉禁用当成全部阻断。原路径、完整引用见证与删除保护继续显式保留。
## 1254 主题与图片现行职责（195d4412 与后续测试修订）

Theme / EntityPresentation 的精确作者色组、共享主题及图片引用 context 由一个公共函数供独立Theme页、IAS和Enhancement使用；只对实际修改/新增关系验证，已有未知旧原值、不支持编辑的内联表现主题、未用 paintPolicy/motion/响应式等扩展不主动重写。图片原件读取、当前声明和视图偏好仍各自归原服务。Pic 当前行使用当前工作副本而不是缓存旧视图值，历史只有明确对应原件才能加载，关系区不查当前工程推断历史位置。

真实独立 Edge `neo-theme-pic-1254-result.json`：未采用B Area 用真实 `schale-solid` 设置语义色；Hoshino图片替换实际SVG后current新字节、baseline旧图准确，历史无写控件或跨版跳转，切回current仍新，深色预览背景仅视图，游戏不变，零 pageerror；含 IAS/current/history 三截图。新增 IAS V2角色色槽真实回归按 native input→change：输入阶段 r48 原件不变且 pending可见，确认 r49 保存 `base:colorgroup:neo_author_theme/main`；经历两次旧测试只派发change的失败后，真实顺序复验1/1通过。Pic真实工作副本3/3、gallery3/3、Navi修订见证1/1、世界7/7通过；专业Theme回归最后1/1，tsc通过。未支持的内联表现主题编辑仍明确只读保留原件，不扩大本轮需求。
## 1255 独立加载与真实释放（b7159bbd）

真实通用的关系、集合/效果行、公共空状态和身份对话框基础规则提取到 `neo-document-shared.css`，仅共享约7KB新文件；同步资源入口可直接使用有限共用 editor workspace/目录/Navi/条件样式（合计约74KB未压缩，无裸通用 body/root/button/input 规则），Story Entry/Card/preview 等私有规则仍独立按需加载。保留既有同步导航/生命周期，利用原加载入口与ready缓存，不建立额外框架。`neoDocumentColumns` 在业务绑定或释放异常时清理已注册的 tabs/scrollbars，不新增多余监听。

真实 Edge `neo1255-cold-style-result.json` 两个新隔离context 正反顺序：World冷入口、Init/Pic均验证Story私有样式尚未加载；进入Entry才加载、逆序再开World计算样式一致。Pic宽度不横溢，关系grid/卡边/集合行真实。重复实例后一次名称编辑只+1、离开Navi quick释放、集合modal唯一且取消释放；正式顶部返回游戏并明确“不应用”，编辑主题scope消失，原游戏色彩恢复，均零 pageerror。新增异常释放自动化2/2通过、tsc通过。物理退役完整旧样式文件仍留1267，不提前执行。
## 1256 联合浏览器验收

`.test-artifacts/neo1256-joint-result.json` 同一隔离真实 Edge，33张截图及计算尺寸：Entry/Init/Area/Spot/Enhancement真实19业务页面、各5历史均不借当前引用；Area→Map实际4节点、Pic星野真实图且关闭后实例释放、重复Init/Entry；作者全部snap/r0与运行状态严格相同，0 pageerror。1440×960 三栏297/765/317，中卡66px一致；980×760三栏277.16/346.02/295.83，五类中卡仍66px，所测body无横溢。样式总数Map进入后11→12（新增area-map.css），来回维持12；普通真实画面无明显色彩串入。联合本项为只读操作，具体作者写入仍由1251/1252/1254和真实生命周期专项验证，不能把布局一致当成所有交互成功。

人工体验保留意见：IAS/Enh关系列表技术路径仍较长，Enh某些附属选择按钮与一般Navi区别，Pic作为专业页的保存位置仍在顶部；Entry彩色故事身份卡和IAS淡蓝色身份卡语义差异合理保留。无须为统一外观而去掉业务身份或为本期引入新视觉语言。宽窄栏、真实身份、来源路径折叠、强化底栏已达到可交负责人精修状态。
1253 收尾：eab42095 中 Story/Entry 的实时作者候选不再被旧语义投影覆盖。实际 index 的源/修订/路径/occurrence 及声明展示内容权威，分析只辅助未索引已安装来源；历史跨声明导航控制器也实际拒绝。`author-linked-story-navi` 最新 NEO 真工作台回归通过：同名候选、组字、取消、失效后拒绝、重新打开新版本候选、精确跳转。另发现 IAS 原删除确认用挂载时索引、未就绪等同空入引用；现使用实时索引核对每个作者源/当前不可变副本和修订、声明唯一及准确指针。新增 `neo-world-deletion-fence.test.ts` 实际未采用作者范围：无索引、只有目标但缺依赖、另一未采用包的Spot反向引用均拒绝且原副本不动；完整同版无引用才可删除，兄弟Spot和运行/启用集不变。tsc通过，删除联合14/15（唯一无关旧Spot payment测试另在1260追根核实），不宣称全部通过。