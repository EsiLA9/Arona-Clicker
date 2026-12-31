# 1338 · 当前 NEO 页面与真实组合路径

调查产品源码基线 8b417b8d，HEAD 86c97e74（并行 Afterclass 改动不影响下列路径）。1264 的 39 类入口为上一轮核签证据；本轮重新核对注册、实际调用、页面分派，没有重跑全部入口或逐字段浏览器验收。

## 1. 入口与页面族（完整覆盖当前登记的 39 类 + Extras）

`src/ui/workspace/entity-routes.ts:entityRoutes/entityFields` 只是导航目录；实际注册在 `src/ui/editor-application/application.ts:createWorkbench` 装配（实体工具、设置工具、包管理工具、维护工具及各 explorer），`documents.ts:registerWorkbenchDocuments` 是 Story、World、专业目录。Markdown 的 tool lease 按打开的文件注册。`openAuthorContent` 按声明类型分发 Story/Entry、IAS、三种包级声明、通用 entity document。不能以 entityFields 或 documentFields 中出现类型就判定页面已接通。

| 页面族 / 入口类（编号仅为计数，不是路由） | 实际入口、共用页面及中/右栏 | 写命令、回执/异常归属 | 复用及明确例外 |
| --- | --- | --- | --- |
| Story（1） | story provider → document-projection.ts → view.ts:createNeoStoryColumns；中栏演出流、composer；右栏节点编辑/关系/Flag 等 | StoryDocumentSession、Story 节点及 identity actions → changeWorkingDefinitions；workingSaveSession/AuthorViewSave、工作稿字段错误 | 演出与节点本地 ID/分支是专用能力；neo-collection、条件器、Navi 可共享，不复制演出 |
| activeStories、passiveStories（2） | 同 story provider → createNeoEntryColumns；身份彩卡、激活、关联 Story、奖励等分组与右栏关系；不同 Entry 激活配置仍属 Entry | StoryEntryActions，commitWorkingEntryEdits / 当前声明写；关联创建、关系/激活需领域校验 | 与 Story 共用身份、浏览实例、关系值、版本和 ClosePlan；与普通实体不同的 StoryId 约束合理 |
| inits、areas、spots（3） | world provider → neo-world-document.ts:createNeoWorldDocument / neo-world-pages；共享 neoDocumentColumns；Init 基本/启动/默认区域/揭示，Area 基本/默认设施/导航/进入，Spot 基本/购买/功能/揭示；右栏声明与关系 | world-browser-bindings.ts → create-world-common/definition/area/spot-edits，工作文件成员/定义命令；acceptedWorldViewEdits 及 AuthorViewSave | IAS 页面已有独立正式模块，不是原版通用表单直接复制；共用关系、主题、表现、价格/功能等控件；保存观察适配与通用实体重叠（1336） |
| areaMaps（1） | entity-document → entityTool.project 的 map 分支，neo-area-map/canvas-tools 与 inspector；右栏内容、外观、关系及节点数据 | createNeoMapNodeEditor.stage → EntityDraft/setEntityInput → entityTool.submit → saveEntity → 文件事务和回执 | SVG 相机、拖动、星图及地图业务拓扑专用；共用 SwitchTabs、关系彩图、选择器、主题条件和文件版本；拖动取消是地图独有行为 |
| maps（1，Gameplay B） | entity-document → neo-specialized-entity-pages 的 maps 分支 → neoFieldTripEditor；入口基本字段/玩法配置；右栏来源与关系 | specialized commit → changeWorkingMember（fieldTrip 整组替换）、共享 entityTool 持久化；专用状态引用校验 | 不是 areaMaps 画布；不能合并两个 map 类型。有限领域控制、行为卡范围、技能/战斗应保留原结构 |
| enhancements（1） | entity-document → entityTool 的专用 enhancement 页面，neo-enhancement-document：基本、效果与功能、主题/表现；右栏引用 | bindEnhancementPage → commitMember 或特殊 raw 字段的 submit；复用 entityTool owner、文件事务/失败 | 与 Spot 实际复用 working-spot-functions、Reveal/Condition、Affector/Theme；费用、附件和额外功能是必要差异，不应另造独立 UI 框架 |
| pics（1） | entity-document → 专用 Pic 属性与预览/明暗背景 tabs；右栏来源、图片事实、引用 | pic 选择文件、replaceWorkingPicture 联合字节与 src 字段、Pic ID 用 pic-identity；entityTool accepted/save/冲突 | 图片解码/字节、预览及缩略图服务必然专业化；保留，不拆成普通文本表单 |
| gachaPools（1） | entity-document → neo-specialized-entity-pages：基础（货币、次数、关闭条件）、稀有度/成员/精选/保底/重复奖励；右栏身份/关系 | 与 Gameplay B 共用 specialized commit、AuthorLocalInput、entityTool 保存；成员和保底逻辑保持各自验证 | 已用高级多选 Navi 管理成员；权重与顺序是专用规则；历史候选串版本缺口见下 |
| passivePools、storyDirectories（2） | entity-document → neoEntityColumns(specs) 的普通声明；Pool 成员/条件，目录 title/上级/Init/表现 | 同 generic member 写与关系/类型校验 | 专业 Story Directory 是另外一个 document provider，用于派生路径/角色目录、移动/排序；不等同这条文件声明页 |
| characters、characterVariants、npcs、charaProfiles、cultivateCurves、gears、favoriteItems、uniqueWeapons、traits（9） | entity-document → 同 generic neoEntityColumns；角色原型/变体、关系选择、成长组/装备/武器/爱用品/特质、演出名称/头像组、培养曲线，右栏身份与关系；部分只有一个行为页 | 普通 scalar/ref/集合 → writeNeoMember；成长和曲线的专业渲染/验证；同 entityTool 和 AuthorLocalInput | neo-character-growth-fields、neo-cultivate-curve、neo-entity-presentation 为合理特化；实际六维/成长结构不适合万能递归表单 |
| items、dropTables、shops（3） | 同 generic；物品用途/效果与售价，掉落组，商店分区/商品/库存/可见性/支付；右栏身份与关系 | writeNeoMember、列表成员验证、unified-affector、neo-shop-policy；标准回执 | 商品库存/条件是领域数据语义；跨实体 ID 的普通 select 与 Navi 选择行为未统一（见 P2） |
| triggerDefs、funcletDefs、milestones、milestoneListeners、achievements（5） | 同 generic；触发事件/条件/效果、函数参数和表达式、里程碑/监听/成就 | shared Condition、neo-value-expression、working-list-controls、writeNeoMember；entityTool accepted/save | 条件目的和效果规则有各自校验；不应复用旧 Runtime 表单中的手写 DSL |
| resourceDefinitions、tags、colorGroups、colorEquipments、themeDesigns、themes（6） | 同 generic；资源名称/钱包/顺序，标签组织、色组/装备/设计/主题专用 neoThemeFields/layers；右栏声明身份/关系 | resourceId 入口 changeWorkingResourceMember 其它 changeWorkingMember；主题层与 Affector 走同组文件事务 | 保留资源声明特殊 key 和主题层解析，待将不同写粒度收束见 1335。右栏没有自己写文件 |
| gearConfig、characterPersistConfig、affectionConfig（3） | entity-settings → settingsTool；包级配置的专用 neo-setting-fields，右栏文件身份 | changeSettingMember → working copy；SettingDraft.invalid/localInput/AuthorViewSave | 单例不是有独立 ID 的实体，不复制 entityTool 的 list/ref 身份 |
| extras（条件存在，另列不计入 39） | settingsPane 的 configPaths 循环，若作者文件内有 extras 才展示；settingDocumentSeed fallback 打开 entity-settings | 显示包扩展声明，明确不把未知字段生成为结构化控件；通过原文文件工具处理 | 不虚构第四种强类型单例，也不应算额外完整可写页面 |

校核计数：3（Story+Entry）+3（IAS）+5（地图两种、强化、Pic、Gacha）+25（generic specs）+3（typed singleton）=39。Extras 按实际存在另行开放。下列独立工具不计入声明类：

| 工具 | 实际实现与操作边界 |
| --- | --- |
| 专业 Story Directory | documents.ts 注册 storyDirectoryBrowseProviderKey；directory-tools/directory-management/directory-mount 连续处理派生目录、设计、移位、预览、排序；代次/来源/确认后由工作文件事务写入。它没有独立运行 Registry 写路径。派生目录不是独立作者文件，历史不可读时不制造文件历史。 |
| 作者 Markdown | editor-application/application.ts:openMarkdownResource 的专用 tool lease，author-markdown-workbench.ts 的 record/epoch/path、全文输入与回执；共享 ClosePlan 和版本选择，原文保持及组字是合理例外（1333 S6）。 |
| 包管理/数据包工作文件 | editor-datapack-management.ts:createPackManagementTool → controller-actions-datapack.ts:bindDatapackActions → datapack-actions，管理 configure/adopt、开工作文件、诊断、发行与移除。Settings 游戏侧管理页是另一应用使用场景，复用绑定/真正服务而非要求同布局；1330 已将确认保护接到当前 EditorApplication。pack-working-files.ts 的 Modal 原文工具是独立入口，不是对所有实体的重建。 |
| 整理与检查 | author-maintenance-tool.ts:createAuthorMaintenanceTool → author-diagnostic-review / author 工作内容查询，读取绑定范围、定位准确文件；不替代声明编辑或擅自应用修复。 |

## 2. 按重要性核对有证据的独立实现

### P1 历史引用使用当前候选并跨版本跳转（高；确定的代码路径，待实机复现）

- 触发：进入例如有历史 iconPicId 的 Item、历史拥有 themeId 的角色变体、含成员的 Gacha 历史声明；即使旧版字段不允许写入，也能使用只读 Navi 的查看来源。如果该 ID 同时在当前已采用范围有另一修订或同 ID 已改名称，候选及展示可能取当前。
- 真实路径：entity-workbench.ts 的 historical/readOnly 只使用历史声明 value，但随后仍调用 neoEntityColumns/neoSpecializedEntityColumns。泛型 `neoEntityPages:neoEntityRowsFor/rowsFor` 与 specialized `refs` 都借当前 ctrl.index()；canBrowse 只检查 source，browse 调 ctrl.files.openDeclaration。renderNavi 的 readOnly 模式保留查看来源；1332 的新 valid/witness 是现场字段身份检查，不能证明候选属于历史同版。
- `EditorApplication.openAuthorDeclaration/openAuthorContent` 检查当前正式 adopted owner、索引和 path，不核验原历史字段同版；它也接受正常的当前工作台新导航，不能直接禁止所有历史标签发起任何导航。当前 generic 的 `authorContext.nameOf` 在历史明确返回 ID、`neo-author-relations.ts:readAuthorRelations` 在缺同版关系索引时阻止推断；`author-semantic-reference.ts`、IAS 和 Map 已有正确的局部控制，这是明确反证/替代位置。
- 建议：将作者引用的读取来源/可浏览性绑定到当前 AuthorFileView 的实际同版本索引；没有证据就保留原 ID、历史文本，不展示当前候选为历史事实，不提供查看来源。对同类 generic 列表、专用 Gacha/Gameplay B/Theme 控件逐项查当前标签。不要把 Navi 的只读功能整体关掉，因为正式采用只读依赖的当前引用可以合法浏览。
- 验证：构造历史版本 id=X、当前同 ID 名称/路径/引用变化，打开历史 Item/CharacterVariant/Gacha，检查无当前名称、无跳源；切回当前正常可浏览且不写；普通只读依赖仍可查阅；原历史本地节点定位保留。测试对照 author-file-version-selection、historical-entry-identity、neo-area-map（迟到版本）；缺通用 entity 同版真实 DOM 反例。1334、1336、1337 的发现记为同一项，不重复计数。

### P2 普通领域列表複用底层控件但未复用目录选择行为

- `neo-entity-pages.ts:newListControl/listCandidates` 与 rowLists 的嵌套 field.table 用 neoSelectControl 生成全部候选；dropTables.entries/guaranteed 的 itemId、passivePools.children、shops 初始商品物品、charaProfiles avatar 等原本是真实跨实体 ID。顶级同类引用则 renderNavi。部分专用成长器 `neo-character-growth-fields.ts` 也对 gear 等 ID 使用本地 select。
- 当前仍经过 authorReferenceCandidates/写命令校验，不是绕过权限。小范围的局部集合 ID（例如已经属于本商店的 sectionId）、布尔值、固定槽位/稀有度枚举无需强行使用高级选择器。跨实体 ID 需要更好的大目录搜索与来源见证，建议按候选规模优先复用 Navi 的 scoped selector/实际树，不让选中项只保留裸字符串。
- 验证：不同包同 ID、筛选/键盘、取消、来源在选择后变化、只读状态与语义关联；现行文件内容不变。并非所有 select 都迁移。

### P3 页面入口与字段覆盖不可混为一谈

- `entity-document.ts:documentFields` 是可识别字段/旧专业输入及入口分派的清单；真正 `neo-entity-pages.ts:specs` 加特化页面、行列表、条件器、主题等才决定用户能看到的字段。二者不能保证全功能覆盖。
- 普通 generic/spec 页面右栏固定 ID 来源字段不是 Story 的彩色可改 ID 身份卡，Pic 与 Story 有现行专用 identity dialog，Map 节点局部 ID 用 neo-map-node-identity。区别可能是合理不同身份，但若后续确认普通实体需要像 Story 一样改全局 ID，应接既有文件身份命令，不在页面只替换标题字符串。这是功能覆盖/视觉差异，不是已证实 bug。
- 建议新增真实声明字段时核对 TS/Schema、成员验证、实际已注册页面和 UI 字段清单；避免将所有嵌套字段自动变成万能表单。后续用户若要更全面字段覆盖应先明确哪些必要；不在此调查擅自补齐。

### P4 状态反馈及详情行仍有独立模板

- StoryEntry、IAS、generic 与 enhancement 都有实际公共 neoDocumentColumns；Story 本体以演出演出区与节点管理自有组织。Pic 与 Map 专业保留画布/预览。通用 entity 的 status/save/discard、IAS 的 footer/status、Pic 特化 conflictMarkup 等反馈视觉与局部输入绑定略有分支，情况见 1336/1337。
- 值得收束的是相同“未提交／accepted／保存失败／冲突”状态的文案和按钮、可见性、实例回执绑定；不应该强制共享真正的 Story 节点演出、Map 状态预览和 Markdown 输入法。不要仅按 CSS 类名或按钮位置合并实现。
- `entityPane` 中新建 Item 和共享 Theme 有本地 details+select+校验+createWorkingDefinitionFile；两条复用真正文件服务，领域默认值不同；可复用创建弹窗/反馈/目标包选择，但无证据表明需要提前创建万能声明创建器。专用 Story Directory 当前还有逻辑目录操作和 generic 文件声明两条入口，前者允许调整派生关系，不可用后者的纯字段表替换。

## 3. 基线及未验证范围

- 1264/1278 的 39 类真实入口是旧版实机证据，记录正确，但未覆盖全部嵌套字段、所有历史态数据/源缺失、第三方聚合原件。1330–1332 已做维护修复，本轮不重新立项。
- 以源码明确调用者证明页面路径，不以截图或注册数判定全部体验完成。无 UI 改动，未重跑旧实机或浏览器测试。需要对 P1 先构造实际历史候选回归；P2/P3 用户确认语义后再安排施工。
