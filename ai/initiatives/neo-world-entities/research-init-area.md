# 1158 实证：Init / Area 的作者结构、实际入口与引用边界

调查基线：本机 main，第五组代码检查点 `d16fec23` 后。此文只记录事实和首期处理结论，不改变生产代码，不代替 1159 的分栏设计。物理声明由本地文件读取，字段与调用关系按当前源码核对；四实体的独立 Edge 工作台开关、保存、重开证据由本轮负责人集中记录。

## 1. 能复现的样本及文件

仓库内 `datapack/base@1.0.3/datapack.json` 是实际展开的导出包；其中 world/inits、world/areas、world/spots 分别 6、15、25 个实体，enhancements 27 个。每份文件存表数组中的一个声明，JSON 指针通常为 /表名/0。内置的 `src/arona-clicker/content/base-pack/content.json` 当前这四类数量相同；`default-datapack.ts` 读的是这份 bundle。类型源如 `content/world/inits.ts`、`areas.ts` 只是 Base 生产源，不是本次编辑器保存对象。实际工作台应读取选中数据包的工作副本路径和发生位置，不把磁盘导出目录或运行 Registry 投影当作作者文件。

| 样本 | ID | Base 物理路径（相对 datapack/base@1.0.3） | 指针与现有数据 |
|---|---|---|---|
| Init 夏莱办公室 | base:init:schale_office | world/inits/base%3Ainit%3Aschale_office.json | /inits/0；默认 `schale_main`，开场主动入口 `base:activestory:schale_welcome`，worldTilt 为字符串 "0.999"，2 个内联 triggers，themeId |
| Area 夏莱主厅 | base:area:schale_main | world/areas/base%3Aarea%3Aschale_main.json | /areas/0；initId=`schale_office`，3 默认地点，2 相邻区域，导航图和主题 ID；**未声明 coverPicId** |
| Spot 信用点制造机 | base:spot:credit_printer | world/spots/base%3Aspot%3Acredit_printer.json | /spots/0；areaId=`schale_main`，tags，购买方案中 Credit 0，Lv.2/Lv.3 升级费用、效果，原生功能；购买方案不是 Init 简单资源数组 |
| 强化 财政系统升级 | base:enhancement:credit_system | enhancements/base%3Aenhancement%3Acredit_system.json | /enhancements/0；attachment.kind=area，areaId=`schale_main`；price Credit 200；通配 Spot 作用对象的 modifier；effects=[]、autoApply=false |
| 无直接地点目标的强化 | base:enhancement:user-theme-editor | enhancements/base%3Aenhancement%3Auser-theme-editor.json | /enhancements/0；attachment={kind:"global"}，无 Area/Spot ID；存在 `base:graph:world` 的 selectEnhancement 引用，但不能伪造归属到所有 Area/Spot |
| 进一步样本 | base:init:theme_showcase | world/inits/base%3Ainit%3Atheme_showcase.json | /inits/0；enterEffects[0].first=true，若干 addEnhancement/grantCharacter，不是关系归属 |
| 进一步样本 | base:area:millennium_server | world/areas/base%3Aarea%3Amillennium_server.json | /areas/0；名称条件揭示、onVisitReveal=["existence"]，证明不能将缺省规则补成固定字段或重写现有条件 |

真实反例（不是合成）：

- 夏莱办公室只声明一个 defaultAreas，但同一 Init 的 Area 还有 `base:area:schale_hangar`、`base:area:schale_library`、`base:area:schale_rooftop`。例如资料室文件为 world/areas/base%3Aarea%3Aschale_library.json；它的 initId 确实是夏莱办公室，defaultSpots 是 `archive`。
- 夏莱主厅只列 credit_printer、comms_terminal、data_wiper 三个 defaultSpots；仍有三个同 Area 地点：abydos_student_recruitment、field_work、tactical_desk。field_work 文件为 world/spots/base%3Aspot%3Afield_work.json。千禧年食堂 defaultSpots=[] 但其实际归属下有 canteen_vendor。
- Base 的 9/15 Area 写 themeId，15/15 写 navigationMapId，14/15 写 adjacentAreaIds，2/15 写 reveal，1/15 写 onVisitReveal；**没有 Area 声明 coverPicId**。游戏里见到的默认 Area SVG 不能倒推出正在引用某个 Pic。可在临时编辑副本选已有 Pic 验证真实新增/移除。
- 6 Init 中，6 写 themeId、4 写 purchaseCost、4 写 revealTriggers、1 写 startStoryId、1 写 enterEffects、1 写 triggers、5 写 worldTilt、1 写 worldTiltAlias；缺省不是空串写回或默认值填充的理由。

## 2. 真实入口：必须在 world provider 原位接 NEO

**真实四样本入口与初步文档不同。** `src/ui/editor-application/application.ts::openAuthorContent` 将 inits/areas/spots 首先派发给 `worldBrowseProviderKey='world'`，并不是 `entity-document`；enhancements 才走 entity-document。即使 entity-document.ts 的 documentFields 有三类简表，也不是左树打开后的表单。不要为同一 IAS 实体引入第二种实例种子或把真实路径迁入通用实体编辑器而遗留旧写服务。

- 左树：`runtime-editor/world-browser-provider.ts::worldExplorerNodes` / worldAuthoringExplorerNodes / worldRuntimeExplorerNodes。真实编辑包用 `world-authoring-source.ts::worldCatalogFromProject` 读取项目 definitions；运行目录供无作者副本的内容。树使用 initId/areaId 构造上下级，默认名单是另一项字段。每包结点带 sourceKey；跨包所属项在旧树可能被列为“归属缺失”，不能直接当作数据归属丢失。该临时目录模型用 Map 存数据（重复 ID 可被后一条覆盖）；authoringIndex 候选标记 ID 重复，不能只信 catalog 的最后一项。
- 打开与恢复：`application.ts::openAuthorContent` 优先从运行数据包来源中选 record，`authoringProjectIndex.resolveContent` 冲突立即拒绝，写包有工作副本的情形下作者声明不存在时不回退运行注册表；path 不符也拒绝。 `world-browser-provider.ts::prepareWorldBrowseSeed` 使用 sourceKey + worldEntityKey(kind:id) 作实例复用键，state.provider 记 target、packRecordId、sourceKey、digest、revision 等；`editor-application/documents.ts` 注册 provider，describeRecord/restoreRecord 保留包 hint，恢复按当前 mod 与 record 寻实际声明并可提示版本变化。旧 Runtime recovery seed 单独只读/跳原草稿。
- 当前业务布局：`world-browser.ts::renderWorldSessionDetail`、createWorldEditorBusinessColumns 输出 center 的“内容摘要”和 data-ias-working-fields；right 是空的“便捷信息”（高级布局），不是现有 NEO 页面。旧表单已有诸多真正可写字段和结构化编辑；`editor-workbench.ts::supportsNeo` 未开放 world provider，进入 NEO 时该 provider 被拦在空列。1159/1160 应只扩容现有 provider project 生命周期。
- 当前写入：`world-edit-model.ts::worldWorkingFields` 每次由 workingEntityFiles(captured copy, table,id) 定位唯一 path + pointer + value，并保留 copy.fieldInputs 暂未完成的输入；`world-browser-bindings.ts::bindWorldEditor` 检查 root 已连接、signal、AuthorFileView.canWrite、pack/运行 revision；createWorldCommonEdits / createWorldAreaEdits / createWorldSpotEdits 等处理具体字段，再走 `changeWorkingDefinitions(...,'field',...)`。按字段写，不重新生成整实体。对无效输入可保留 fieldInputs（数据库仍用上次有效作者字段），不能仅凭输入框文本判定写成功。
- 保存与重新打开：acceptedWorldViewEdits / mountedWorldSaves / AuthorViewSave 按具体 copy 持有保存动作，失去视图仅注销发布/当前性，未取消已接受存储。旧保存按钮 data-ias-save-action 调 AuthorViewSave.save/retry；subscribe 和 subscribePersistence 负责当前工作字段/保存状态更新，closePlan 检查未持久化已接受的工作副本。关闭/reopen 应重新定位唯一物理声明而不是保留渲染出来的副本。1160 应复用同一写入端口/观察者，最少引入新的布局所有权，不重复绑定旧/新按钮。
- 文件版本：worldFileVersionTarget 由唯一 working copy 包、path、ContentId 生成声明目标；`author-file-versions.ts` 描述“上一大版本 / 上次可运行 / 当前编辑”；`editor-workbench.ts::authorFileView` canWrite 还核对当前实例对象、激活代数、fileViewGeneration、layout、恢复/选择状态；历史直接取 declaration.value 且匹配 table/id/record，不取当前 working fields。旧历史页 summary.children=[]，不是当时真的没有子项。当前 `semanticReference` 解析却延迟获取 **currentAuthorIndex**，历史原始引用允许导航到当前可辨认声明，但不能把当前索引反查呈现为历史关系事实。1161 必须明确同版本关系覆盖，只有历史自身声明时仅显示原始 ID 和当前跳转条件/无法证明同版的提示。
- 文件原文与旧 “完整声明/编辑定义字段” 仅作为现有高级逃生入口；首期不新建通用 JSON 表单，不因打开、切换和保存其他字段丢任何未覆盖字段。支持源文件未知/不完整 JSON 明确告知无法读；作者和运行选择完全独立。

## 3. InitDef 全字段对照（真实类型 world.ts）

“现写”表示旧 world provider 已实际接线；“现摘要”不是可写入口。“首期”按本专题 1163 范围提出处理类别，具体控件归 1159。未注明的字段物理位置都是 inits/0 的同名属性，绝非另一份文件。标记缺省不会自动写出。

| 字段、类型（?=可省） | 当前存在及保存、校验 | 明确引用路径 / 游戏消费者 | 首期处理 |
|---|---|---|---|
| id: InitId | 必填且唯一；当前外壳 identity 只读，旧 renderWorldDeclarationFields 排除 idName。实体 ID 按 mod+init+name；workingEntityFiles 唯一性优先 | 归属及反查经 target.id，Registry.validateWorldBindings；instance identity 不依赖目录路径 | **只读身份**，不改 ID、不做整实体增删 |
| name: string | 必填非空名；content-policy nonEmptyString、现写 data-ias-working-field | worldExplorerNodes，init-select，实体表现 fallback | **编辑**，只改本声明 |
| description: string | 必填字符串，可为空；现写 textarea；policy string | init-select/详情、实体表现 fallback | **编辑** |
| defaultAreas: AreaId[] | 必填数组；空有效。现有 renderWorldDefaults / editDefaults 可添加、移除、上移下移；同 Init 过滤存在于旧 UI，editDefaults 写前只检查重复/当前 index，最终 Registry.validateWorldBindings 校验真实归属。不要把 author 保存通过视为正式采用通过 | $.defaultAreas[i] → areas；InitService.enterInitOwned 首个决定起始所在，按每个默认 Area 给默认 Spot 初始等级；restore-plan 允许原本为空的无所在。Area.initId 是独立所有权 | **编辑**现有有序名单；候选按 author index 的反向归属，保存时重查；空、损坏保留明确反馈。删除仅删名单引用 |
| startStoryId?: StoryId | 现写 renderInitStartStory 同时提供 Story 和主动 Entry，空为 unset；本地 policy 的 refType='story' 不能当作唯一限制；registry.validateInit / 最终检查允许真实 story 或 active entry，不允许用 passive 假充 | $.startStoryId → stories / activeStories；InitService.prepareInitStart/startStory；StoryEntry.storyId 再链接脚本 | **编辑/跳转**复用真实候选，清晰分表，保留已存在旧 Story ID |
| purchaseCost?: ResourceAmount[] | 缺省/[] 当前均表示没有费用；每项 resourceId + amount:number。现写 worldWorkingLists kind=resource-amount + openWorkingListDialog 与 validateResourceAmountList（资源引用、有限非负数；不恰当整数限制会改变原语义） | $.purchaseCost[i].resourceId → resourceDefinitions；InitPurchaseService quote→authorize→recheck→settle，只解锁不切线 | **编辑**既有简单资源行；未声明处展示缺省但不补字段。明确清空时遵旧 encode/preserveEmpty |
| worldTilt?: string | 现写 policy string，非数值输入；无值使用默认显示；非法原文由 UI tryNormalizeWorldTilt 保留显示 | init-select.worldTiltSortKey / Alias；不是世界 ID、治理规则 | **摘要/沿用经典现入口**；不把字符串改成数字，不改期望排序 |
| worldTiltAlias?: string | 现写 policy string；gehenna 真样本存在 | init-select 展示 alias，不改变排序真实值 | **摘要/经典入口** |
| tags?: TagPath[] | 现 renderTagList + createWorldCommonEdits.editTags；无值呈空，未完成路径保留 fieldInputs；TagPath 是层级标签，不是全局实体 ID 串 | GameNum/Affector 标签匹配；现规则没有“标签=所有引用实体”反查 | **沿用现编辑器**或摘要；不发明归属边 |
| enterEffects?: EntryEffectDef[]（first?,condition?,effects[]） | 当前完整声明可查，无专用页编辑；theme_showcase 为非空真实例；condition/effect 用既有 schema/DSL，顺序和未声明 first 值保留 | $.enterEffects[i].condition/effects[j] 等明确规则；InitService.applyEntryEffects 及 enterInitOwned | **只读摘要/原文件入口**；不得执行/模拟；后续专题外 |
| triggers?: TriggerDef[] | schale 有2条；内联 DSL，非独立 triggerDefs ID 文件；当前无专用编辑入口 | $.triggers[i].condition/on/effects；init-mount 挂载当前世界线触发器，切换退出释放 | **只读摘要/经典文件入口**；禁止拆拆成外部实体 |
| revealTriggers?: RevealTrigger[] | 现写 renderWorkingRevealList、createWorldCommonEdits.editReveal、validWorkingReveals；目标集合 existence/name/condition/utility/unlock，任一条件成立语义保留 | $.revealTriggers[i].condition 里的资源/强化/故事等 ID；visibility/reveal, 信息永久进度与运行资格独立 | **复用旧控件或只读摘要**，1159 决定放在哪；不从游戏当前是否可见推导作者关系 |
| themeId?: string | 6/6 有值，现写 visualReferenceTable→author index unique；可 unset；Theme declaration 与 inline theme 互斥 | $.themeId→themes；theme-references.validateThemeDeclarations/projectThemeOwner；渲染读编译出的 theme | **编辑/跳转**; 禁止从运行投影写回 theme |
| theme?: ThemeDef | legacy 内联可存在；没有专用旧编辑控件，原文件保留。themeId 互斥检查不能悄悄清掉 theme | 颜色、Pic、背景等由现有 Theme/Pic 管线消费；引用按已声明内部字段 | **摘要/原入口**；若已有 inline theme，选择主题提示先明确移除，不自动迁移 |
| presentation?: EntityPresentationDef | 可省；默认与 additions 的 inline 结构保持局部归属，非标准单一显示字段；registry-validate 有 allowedKeys/主题等校验 | $.presentation.default / additions[i].override.themeId 等已有规范路径；EntityPresentationService 及主题覆盖 | **摘要/原入口**；不伪装为一个 themeId，不移除未知选项 |
| extra?: ExtraCompound | 可省；局部扩展值原样保留，旧文件入口 | Extra/条件表达式等运行系统；Extra 字符串 ID 仅 inferred candidate | **摘要/原文件入口**；不是可证实的强关系 |

## 4. AreaDef 全字段对照

| 字段、类型（?=可省） | 现写/校验 | 真实引用路径 / 消费者 | 首期 |
|---|---|---|---|
| id: AreaId | 唯一必填；当前 identity 只读，由 world provider 保管 | 下游按 ID，不靠文件路径 | **只读身份** |
| initId: InitId | 必填；现 renderAreaReference / createWorldCommonEdits.editField，改归属会核对工作副本内旧父默认名单与邻接，其当前旧校验未覆盖所有跨包引用/地域图归属 | $.initId → inits；Registry.validateWorldBindings；AreaMapOwner（区域地图唯一 Init）、运行区域资格/存档 | **编辑/跳转**，改归属前按当前同版作者索引检查旧父 defaultAreas、相邻边（入+出）、导航图的 owner/其他同图 Area、必要地图行为/故事引用。不可证明则拒；绝不暗改别的文件 |
| name: string | 必填非空；现写 | 树、AreaHero、地图及剧情投影的显示名称 | **编辑** |
| description: string | 必填可为空；现写 | AreaHero、详情 | **编辑** |
| defaultSpots: SpotId[] | 必填，允许空；现有 renderWorldDefaults/editDefaults；正式 validateWorldBindings 要求 Spot.areaId 等于本 Area | $.defaultSpots[i]→spots；InitService 首入默认设施、AreaTravelService.prepareTravel 访问时授默认等级 | **编辑**有序名单；按 Spot.areaId 归属列全体成员、单独区分默认状态、无效保留显式修正。不调整 Spot.areaId |
| navigationMapId?: string | 可缺省，无入口；现写 renderAreaReference('areaMap')；格式与实际图可引用；Registry.validateAreaMapReferences 仅普通 AreaMap，按唯一 Init 关系防跨线。旧选择器不能只靠 ID 格式 | $.navigationMapId→areaMaps；AreaMapQuery.getEntryView，AreaMapCommandService.openFromArea；地图打开收录与发现不等于作者引用 | **编辑/跳转**，候选限定普通地图且合法同 Init，清除明确 unset。不在 Area 内重建地图工具 |
| adjacentAreaIds?: AreaId[] | 现写 renderAreaTopology / prepareAreaConnection，组装单向或用户确认的同源双向文件修改。1159 首期只改**本端**，不调用双向写。不重复邻接，不跨 Init；对不存在原值可读/移除 | $.adjacentAreaIds[i]→areas；AreaTravelGraph 逐个建有向边；临时 Affector 网络/交通与玩家当前可达性另外计算 | **编辑/跳转**，只编辑有向出边，反向关系页只读。保持顺序和缺省 |
| quickPassage?: boolean | 现写三态枚举（默认/true/false），validateDatapack Boolean 检查；缺省 true | AreaTravelRoutes 快速通过已访问区域时 false 要求停靠 | **沿用现入口/摘要**；不把缺省补成 true |
| reveal?: WorldInformationDef | 现写 renderAreaInformation / createWorldAreaEdits，existence/name/condition/utility 的 explicit/condition；validateWorldReveal，非法保留 fieldInputs | $.reveal.<face>.condition；information-reveal-domain 与信息永久/临时事实；不授进出资格 | **原工具/摘要**，保持规则，不把看得到写成作者新默认 |
| enterCondition?: ConditionGroup | 现 write renderConditionField + editEnterCondition，重查 copy.revision/path/pointer/original；isWorldCondition | $.enterCondition 及条件 ID；AreaTravelService 资格与 commit 重验 | **原工具/摘要** |
| onVisitReveal?: WorldInformationTarget[] | 现写 renderAreaInformation；未声明默认 existence+name；[] 与缺省不等同；validateDatapack 枚举校验 | InformationRevealAdapter.grantOnVisitArea，真实到访才写明确声明过的规则；不是地图首次发现 | **原工具/摘要**，不可补缺省 |
| enterEffects?: EntryEffectDef[] | 当前完整声明、无专用编辑器；first 和条件/effect 保留 | $.enterEffects[i].condition/effects[j]；AreaTravelService.applyEntryEffects | **只读摘要/原入口** |
| tags?: TagPath[] | 现 renderTagList/editor；结构校验同 Init | 标签匹配与 Affectors，不应枚举所有运行命中 | **原编辑/摘要** |
| coverPicId?: string | 现写 visualReferenceTable；格式 isPicRef + 作者 index unique；原版无该字段，不能用运行 fallback 猜 ID | $.coverPicId→pics；next-area-model/buildNextVisualStacks，PicService 资源；区域图节点图片另属 Map | **编辑/跳转**，允许新增/取消，原未声明状态保留 |
| themeId?: string | 可缺省，现写；与 theme 互斥，author index 精确校验 | $.themeId→themes；projectThemeOwner 编译，Next UI theme | **编辑/跳转** |
| theme?: ThemeDef | legacy 内联，原文件保存 | 现运行 Theme/Pic 管线 | **摘要/原入口**，不迁移 |
| presentation?: EntityPresentationDef | 同 Init，保持局部数据 | 现表现选择和明确 refs | **摘要/原入口** |
| extra?: ExtraCompound | 同 Init | Extra 原始扩展，仅候选不是确定边 | **摘要/原入口** |

## 5. 关系索引的真实覆盖、反向结果和风险

`runtime-content-reference-rules.ts::collectDefinitionReferences` 已有 inits/defaultAreas/startStoryId/purchaseCost.resourceId、areas/navigationMapId/initId/defaultSpots/adjacentAreaIds、spots/areaId/gachaPools/colorGroupId、enhancements attachment 的专门规则；Theme/Pic 字段也有明确路径匹配。故事 Story.initId、startContext.areaId、node 移动/交互 areaId，Entry.availableInits、fallback areaId/spotId、followUps.waitFor.areaId 等现有路径可做反查，不是归属同义词。条件的 resource / hasEnh / spotLevel 等通过声明 condition 路径映射到相关表；未命中的未知字符串不算强引用。Map 的 initId、functionality 中 selectInit、selectEnhancement、openMap、attemptAreaTravel，以及本轮新增 investigate 的 local selectors，仍是作者引用，玩家当前获得/撤权/迷雾不能改变这些边。

可复核引用的物理文件：

- startStoryId 对应 `story/entries/active/base%3Aactivestory%3Aschale_welcome.json`（/activeStories/0），其 storyId 又指 `story/stories/base%3Astory%3Aschale_welcome.json`；Story 的 initId 也反向引用 `schale_office`。两种路径都应保留。
- `visual/themes/base%3Atheme%3Ainit-schale_office.json` / `base%3Atheme%3Aarea-schale_main.json`（/themes/0）是独立主题声明，不等于在 Init/Area 内重新保存整个 theme。
- `world/area-maps/base%3Aarea-map%3Aschale_office.json`（/areaMaps/0）具 type=area、initId=schale_office；夏莱主厅和资料室各声明同一 navigationMapId，关系页必须保留两条来源位置。
- `world/area-maps/base%3Agraph%3Aworld.json` 的 selectEnhancement 指向 user-theme-editor 和 foundation；foundation 在自身子图 selectEnhancement 还出现一次。不可合成全球强化→所有地点的归属边。
- `base:enhancement:credit_system` 直接 attachment.areaId 为夏莱主厅；modifier.ref.id="*" 是运行通配，不是属于每个 Spot。
- Base 没有 Area.coverPicId：若在临时副本选已声明 Pic 后新增引用，复查源和目标双方；既不能称原图标来自明确 Pic 引用，也不能把默认素材类别推导当作强反查。

索引语义：`createAuthoringProjectIndex` 的 resolve( recordId,table,key ) 严格物理来源；resolveContent(mod,type,id,{ownerRecordId}) 与 resolveReference(ownerRecordId,tables,key) 先同作者包、后按 manifest dependency + base 闭包；`resolveReference` 多候选 ambiguous，不通过同名优先猜；当前包组合 selectedIds 与被遮蔽版本必须区分。references({packageRef,occurrenceId}) 携带 sourceDeclaration、source.path/documentPointer、relation、候选与 status。两次同目标或重复 occurrence 不能在关系卡按纯 targetID去重；旧 generic related 拼文本会损失路径，NEO 要用现有卡保留 field occurrence 和准确跳转。

失败及反例：同 ID 不同表、同表不同包、或一个物理文件重复声明，已有 index 里区分，不可由 Registry 中最后生效者强行恢复唯一可写。缺目标/歧义 → 保留原始值，禁跳并显示原因；索引 coverage 不完整或历史实际只读取一条定义时 → 明确“未能核对完整作者关系”，不能宣称无引用。若作者工作文件已被删除但引擎仍在运行上版，不能用运行数据补作者关系，即便旧世界目录/候选选项的兼容逻辑曾这么做。1161 负责同范围解析与准确 incoming/outgoing 查询，1160 负责旧 provider 的 current/historical 工作/UI 生命周期，1162 真实复用证明，1163/1164 才组装密切相关默认名单及其他字段。

## 6. 当前基线证据与未验证事项

已按项目测试入口运行 tests/ui/workspace/entity-document-views.test.ts、entity-document-close.test.ts、tests/engineering-modularization/authoring-project-index.test.ts、author-editor-history.test.ts、entity-document.test.ts：4 文件通过、23 项通过、1 项失败。失败单独复现为 entity-document.test.ts 第34行：旧 useEffects 无效 JSON 断言期望 /useEffects/ 字样，实际当前 parser 给出 “[a.json] JSON 在偏移 1 无法解析；请先打开工作原文手动修正。”，剩余6项通过。它保护的真正行为是非法原文不误写和保留输入，而不是特定错误字符串。此调查不擅自更改老测试，1158 也不声称5/5通过。两真实实体工作标签、后台 close、保存/回执、历史边界及 index 多包冲突已有通过证据；测试是 happy-dom/引擎，不冒充 Edge。

专项缺口：历史 incoming 的完整同版索引、跨包改归属防误改、当前作者依赖的归属反查、旧 classic world 与新的 NEO 同实例切换后回写复验，均须随 1160–1164 完成。另本轮交接时地图 discovery/editor 已落地但不改变 Init/Area 的基础归属；不可因 Reveal/Functionality/Interaction 的运行态结果向作者树捏造新边。实际实体操作截图、保存重开由本组负责人的独立 Edge 样本记录补齐。
