# 1158 调查 · Spot 与 Enhancement（现状实证，不是施工方案）

调查对象为当前本机单工作树（第六组预研阶段）。以下区分作者工作稿、运行注册表、对玩家的实际功能。没有修改生产代码。

## 1. 两条真实的现有用户入口

- 左树 IAS → 地点 → `openAuthorContent`（`src/ui/editor-application/application.ts:361–416`）：**Spot 实际不是 entity-document 实例**，而是 `worldBrowseProviderKey = 'world'`，与 Init/Area 共用。世界线/区域/地点沿 `entity-routes.ts` 的 world/IAS 分类。现有 entity-document.documentFields 有 spots，只说明通用表支持该 kind，不能表明用户实际经过该表单。
- 左树 规则 → 强化 → 同一 `openAuthorContent` 后走 `entity-document`。它属于 supportsNeo 已启用类别，但当前主要是通用左/中/右栏：中栏 `renderEntityFields + renderUnifiedAffectorEditor`，右栏只是来源、相关内容、已索引引用及文本预览，尚没有正式统一身份区、属性/关系、精准路径导航、挂载/价格的结构化组合。
- Spot 当前 `world-browser.ts: renderWorldSessionDetail → renderWorldWorkingFields → renderWorldDeclarationFields`。左树保持已有，中心 `data-world-detail` 包含概要和传统工作稿字段，右栏 `worldColumns.review` 内容为空。可写控件是 `data-ias-working-field`，另有专门支付/升级、设施功能、资源条件及列表 dialogs；不是要求重新发明表单。
- 普通已发行 Base 只读；应选择它的编辑副本与当前工作文件。版本选中、写授权和源路径必须跟实例一起确定，不能从游戏 Registry 抄数据再保存。

### 实测的真实作者声明（独立内存储存，不污染 Base）

以 `datapack/base@1.0.3` 和当前 Base 运行内容的导出一致身份为入口：

| 表／完整 ID | 物理作者文件 | 实际声明与可复核关系 |
|---|---|---|
| spots / `base:spot:credit_printer` | `world/spots/base%3Aspot%3Acredit_printer.json` | `areaId=base:area:schale_main`；购买费用 0 信用点；Lv.2/3 各 100/200 信用点，效果 setSpotLevel；四个本地功能含 flow、linearYield、gacha；生产 lane 同时有 product 与 extra。 |
| enhancements / `base:enhancement:foundation` | `enhancements/base%3Aenhancement%3Afoundation.json` | `attachment.kind=global` **无挂载目标 ID**；价格 50 pyroxene，effects=[]，autoApply=false；affectorBundles 修改所有 spot 产值倍率并授权 `base:graph:foundation` 的 `init:base:init:millennium` 落点。不能因此为每个 Spot 生成「挂载」边。 |
| spots / `base:spot:field_work` | `world/spots/base%3Aspot%3Afield_work.json` | 属于 `base:area:schale_main` 但不在该 Area 的 defaultSpots；仍应在所属地点列表内。另有 tactical_desk、abydos_student_recruitment、abydos_cafe、canteen_vendor、millennium_game 同类反例。 |
| enhancements / `base:enhancement:field_logistics` | `enhancements/base%3Aenhancement%3Afield_logistics.json` | attachment.spotId=field_work（唯一直接挂载）；addsFunctionalities 中 `restart:parkInit`；倍率声明以 field/combat/tactical 标签寻找对象。 |
| enhancements / `base:enhancement:combat_drone` | `enhancements/base%3Aenhancement%3Acombat_drone.json` | 明确挂载 tactical_desk；combat 标签倍率不是其他设施的挂载关系。 |

此次实际 mounted probe 使用 `createAppRuntimeWithLibrary`，内存 storage 隔离、由原 Base 固定记录新建 `editing:base@1158-spot-enh-research`，替换启用记录并打开工作稿。调用 workbench 的实际 openAuthorDeclaration(record,table,id,path,true)（同左树资源导航入口，实际定位树及实例），确认：

1. credit_printer 实例 provider=world，`data-ias-working-field="name"` 可写，输入时工作稿改变；`data-ias-save-action` 完成保存。
2. foundation 实例 provider=entity-document，`data-entity-field="name"` 可写，页面有统一效果编辑器；`data-entity-save` 完成保存。
3. 从强化重开地点再重开强化，复用各自原实例 ID，显示修改后的两个名称；当前工作稿 r2、已保存 r2。除名称外的完整声明深度相等（缺省字段未被补齐；价格、功能、Affector 等原数据未改），运行时已采用的两个名称仍等于原值。没有执行采用，也没有写真实 Base。
4. 验证方式 `npm test -- tests/data/area-map/neo-world-1158-probe.test.ts --reporter=default --reporter=json --outputFile=.test-artifacts/neo-world-1158-spot-enh.json`；1/1 通过。临时调查脚本、JSON 证据保存在 .test-artifacts。此处是真实组件挂载、工作稿/实际保存回执和重开，不是 Chromium 目视验收。

## 2. Spot 逐字段裁定（首期建议）

处理方式 **编辑** = 新组合直接复用已有编辑模式、**关系** = 依作者版本引用并导航、**摘要** = 可读原值与结构，无伪造编辑；**旧入口** = 尚未覆盖的成熟专用工具，保持现有能力。每字段一个实际可写位置，其他位置只摘要或跳转。

| 字段（合同 `world.ts`） | 必填/缺省 | 当前实际入口／校验消费者 | 首期处理 |
|---|---|---|---|
| id | 必填，SpotId | world 目标 identity；Registry 以 owner/mod + id 校验，文件/实例/引用用它定位。旧编辑有整体 definition action，不代表普通名称修改；Registry 持有数据与进度。 | 摘要/复用身份区；不在字段表随意 rename，不触发全文件迁移（专题范围现有实体） |
| name, description | 均必填，name 非空 | world 通用字段，changeWorkingDefinitions；UI 动态读 Spot、AreaHero/右栏。 | 编辑（基础单位置） |
| areaId | 必填 AreaId | world 所属 Area 选择；validateSpotCandidate/registry-validate 查存在、所有权与索引；`Registry.addSpotToIndexes/_spotsByArea` 决定实际所属；独立于 Area.defaultSpots。 | 编辑+关系导航一处；只改归属，不暗改默认名单/其他文件 |
| iconPicId | 可缺省 | world 视觉引用选择（`visualReferenceTable`），Pic ID 及合法引用；Next Facility Card/AreaHero 图片消费。 | 编辑+关系，复用 Pic 引用选择；无图不补默认 ID |
| metadata | 可缺省，DefMetadata | 历史内容可无时间，Registry effectiveDefMetadata 极早默认值，查询层消费。 | 摘要（不补伪日期） |
| purchaseOptions | 必填数组，[] 是无购买途径；免费必须明确 option.costs=[] | `renderWorkingSpotPayments` / createWorldSpotEdits，支付列表条件与费用；Registry.validateSpotPayments 结构、唯一 id；SpotService 查询/实际支付/资金重验。 | 编辑+引用（购买方案唯一位置） |
| purchaseOptions[].id, label?, condition?, costs[] | id/costs 必填，标签缺省按顺序；条件可缺 | OR 方案、AND 费用。费用 union resourceId/itemId + ValueExpression；已有列表/条件 editor，收据和资源余额资格在执行时重验。 | 编辑；Item/Resource 引用统一作者选择器；不可把空列表解释为免费 |
| conditionText? | 可缺 | world 通用字符串；玩家提示仅文本，非资格条件。 | 编辑（明确只是文案） |
| levelUpgrades? | 可缺 | `renderWorkingSpotPayments/createWorldSpotEdits`；level、paymentOptions[]、effects[] 必填；condition?；升级层需正级数、支付方案不空（每方案 costs 可空），与 maxLevel 一致；SpotService.applyUpgrade 等委托。 | 编辑：展开某等级，继续调用已有支付/效果组件；不由一个通用 JSON 表重做 |
| maxLevel? | 可缺，不等同于无限默认级数 | world 数字字段；SpotService.getEffectiveMaxLevel 考虑 runtime override 与 Affector；基础声明的上限只是一层。 | 编辑原始上限；运行生效值仅摘要，不写回 |
| tags | 必填 TagPath[]（可 []） | world tag-list；路径验证、Registry 标签前缀索引；SpotFunctionalitySystem 使用 effectiveSpotTags（运行态可覆盖）。 | 编辑现有列表；不复制标签驱动的候选强化到直接挂载 |
| global? | 可缺，默认非共享 | world optional checkbox；进度归属与状态存取 / canMutateSpot 不同。直接归属 areaId 仍存在且不可省。 | 摘要+旧入口，避免无裁定跨作用域迁移；若允许本期简单改值，仍只走已有校验并禁止改动其他数据 |
| revealTriggers? | 可缺 | world renderWorkingRevealList / condition chooser；VisibilityEngine 与 InformationRevealAdapter 新永久/临时/揭示事实；条件只是门槛。 | 旧入口/复用专属编辑；只读历史条件可查看，不用另编万能表单 |
| functionalities? | 可缺 | `working-spot-functions.ts` + `create-world-spot-edits.ts`；区分固定、线性产出与命令，原字段克隆局部改、保留未覆盖成员；runtime `SpotFunctionalitySystem` 组合后交 Spot/流量/Gacha/Shop/MapRun。 | 编辑主区，先复用已存在操作列表/行选择/条件入口；作者原生列表只能是 Spot.functionalities（不得混入运行态提供结果） |
| functionalities[].id, kind | 必填，不允许空/重复/保留 @provided: 前缀。kind 为 flow、clickYield、linearYield、parkInit、retireInitRun、gacha、shop、mapEntry | 旧 World 支持真实 Base 带冒号完整局部 id，用 id 显示行序。旧 runtime draft 的 validateFunctionalityList 用另一套短 id 与 encodeFunctionalityList 会改写 id；**不能拿它保存作者文件**。Registry.validateSpotFunctionalityRefs / functionalityIdIssue 定义真正约束。 | 编辑类型与必要参数沿用作者路径，ID 作为稳定行身份；明确切换 kind 才清去该 kind 专属旧字段（旧 switchedSpotFunction 行为） |
| functionalities[].requiresOwned?, condition? | 可缺，requiresOwned 缺省 true；condition 缺省可用 | World typed select 与现有条件编辑器；运行条件与持有判定独立，1127/1135 后统一 availability / runtime exact source。 | 编辑，显示作者声明而非缓存出的 currently usable |
| functionalities[].resource?, amount?, amountPerLevel?, startLevel?, productionLane? | 按 kind，flow 数值/ValueExpression，clickYield 有限正 number，linearYield 每级非负、startLevel 可 0，product/extra lane 独立 | 作者 spotFunctionIssue 校验 resource、clickYield、表达式与线性数值；`renderWorkingSpotFunctions` 可编辑资源/数量/起算，但未暴露生产 lane（原文件确有 product/extra）。runtime `game-num-build`、流挂载及 Spot collect 命令。 | 已有 typed editor；lane 首期摘要或复用同一枚举控制，不能隐式删除重置；复杂 ValueExpression 留旧明确入口/摘要，不自造 JSON 表 |
| functionalities[].shopId?, mapId?, mapEntryLabel? | shop 必须 Shop；mapEntry 必须 MapRun mapId（不是 areaMaps）；label 可缺使用内置按钮名称 | Registry.validateSpotFunctionalityRefs 校验目标；已有 chooser 和原值；1140 后旧命令精确源校验。 | 编辑+关系跳转，不把 mapEntry 误作导航地图 |
| functionalities[].extra? | 可缺，扩展树 | 旧作者局部改字段保留未编辑的 extra。没有专属控件。 | 摘要/旧文件入口；不重建行导致清退未知扩展 |
| gachaPools? | 可缺 | 明确的设施卡池列表，world 增删&移动，引用校验，实际 gacha 功能/场景状态决定可用；卡池定义不由 Spot 拥有。 | 编辑同功能区仅一处列表 + 目标导航 |
| themeId?, theme?, presentation? | 均可缺；themeId 与 inline theme 不应并存 | 视觉引用选择已有；主题和差分完整结构另有专用能力/只读概要，Next 实际渲染实体主题覆盖和资源。 | themeId 编辑/跳转；inline theme、presentation 摘要/原入口；避免覆盖内联或额外补皮 |
| colorGroupId? | 可缺 | Registry/ref rule 覆盖，`next-consumer-bindings.ts`、`game-page-theme.ts` 作 default slot 色组 fallback。旧 policy 明确未开放复杂主题/色组绑定。 | 关系或共享引用选器（只改明确 id），不与 Theme 拓扑混为一谈 |
| extra? | 可缺 | ExtraCompound 三层合并；既有 author 路径未支持其专用树设计。 | 摘要/原文件入口 |

补充：`validateSpotPayments` 明确采购 options 允许 []（不允许暗推免费），升级支付方案要求至少一条。旧 author typed renderer 与 runtime content-policy-dsl 不是完全相同数据模型；后者 `encodeFunctionalityList` 不保留 productionLane、complex amount、未知 extra，也会改 id，不能机械复用该编码器。1165 以工作稿的 exact field edit 为基础。

## 3. Enhancement 逐字段裁定（首期建议）

| 字段（enhancement.ts） | 必填/缺省 | 现存 UI、校验与游戏消费者 | 首期处理 |
|---|---|---|---|
| id | 必填 | entity-document 身份、field readonly；Registry 与全局/局部持有索引 | 摘要/统一身份，不把通用文本字段改成 rename |
| name, description | 必填 | 通用 textarea 可写，当前工作稿；游戏强化卡、提示和选择页 | 编辑（单位置） |
| iconPicId? | 可缺 | entity-document 可补 optionalPictureField，Pic 选择/ID；游戏预览 | 编辑+关系 |
| attachment | 必填 union {kind:'area',areaId} / {kind:'spot',spotId} / {kind:'global'} | entity-document 目前是原对象 JSON，旧 runtime policy 有 attachment selector、`validateEnhancementAttachment`；Registry-validate 查实体存在、kind 互斥；EnhancementService.purchaseEnhancement 仅 Area 当前可达，global 星图资格另验。 | 编辑：优先复用已有类型/引用控制器，明确 global 无 ID；普通引用导航，改变归属不暗改其他文件；已持有时原采用政策保护，不越过 |
| price? | 可缺，ResourceAmount[] | generic数组文本现有可写；旧 typed resource amount editor 有现成；purchase quote + payment authority 检余额/精度/无重复结算 | 编辑结构化列表（费用资源引用）；不因省略补无意义 [] |
| autoApply | 必填 boolean | generic JSON boolean 可写；购买后 EnhancementService 若 true 执行 effects；false 不触发这份 effects | 编辑开关，右栏与效果区配合，仅一个写入口 |
| effects | 必填 Effect[] 可 [] | `renderUnifiedAffectorEditor` 已接统一效果控件；saveEntity `validateEffectList`，Registry 对 autoApply 的 command effects 校验；实际购买提交内执行 | 编辑，原位复用统一效果编辑器，不重写 |
| addsFunctionalities? | 可缺 SpotFunctionalityDef[] | generic JSON 字段若存在可改；旧 runtime policy 明确不开放专用，Registry IDs / clickYield / shop/mapEntry refs 校验；运行系统组合已解锁强化、有效标签和持有条件，见下文。 | 编辑主体追加功能列表，复用已证实的 Spot 功能列表结构（1162先实证）；不把 additions 的运行生效展示当成作者宿主/直接归属 |
| addsFunctionalities 内局部成员 | 与 Spot 结构相同 | 原生和增强提供的同名 ID 各有自己的 host/source/localId；author local id 可重复跨来源但同来源唯一；含生产 lane、资源、条件及 mapEntryLabel 的语义同上。 | 同一 bounded component，实际输入 source type 不同，独立单文件写回 |
| affectors?, affectorBundles? | 两者均可缺，可有独立作用项和组合 | 现成统一 effect editor；saveEntity `normalizeAffectorRule` / `validateAffectorBundle`，独立与组字段区别。AffectorEngine 将明确的 capability mount/撤出；可提供特定 Spot/MapNode 功能或星图落点/信息等，而非关系列表本身。 | 原位编辑，不额外建立第二套表；作者显式 ID 交索引导航，潜在影响仅摘要 |
| maxStacks? | 可缺 | 旧 runtime policy 有数值，当前 generic 仅已有字段时可写；搜索实际消费只有卡片/tooltip文字与投影/authoring，`purchaseEnhancement` 已拥有即拒，**没有一般重复叠加结算实现**。 | 可在右栏编辑声明数值（既有设置）或摘要其未启用语义；绝不增加实际堆叠机制 |
| irreversible? | 可缺，缺省可移除 | 旧 policy optional boolean；EnhancementService.removeEnhancement 对 true 拒绝；已拥有变更不可逆语义有既有采用保护。 | 编辑已有设置，采用规则保持 |
| tags? | 可缺 | tag list 结构 & tag validation；source 标签不同于 modifier 的 target tag。 | 编辑现有 tag-list，不能据此预测全部受影响 Spot |
| revealTriggers? | 可缺 | 旧 runtime policy reveal editor；新 Reveal/Visibility 已落地，获取条件复核及信息状态不同 | 旧入口/已有专属编辑；摘要原声明并保留复杂条件 |
| themeId?, theme?, presentation?, extra? | 均可缺 | 与 Spot 同类；主题/表现别覆写，现成引用和编辑保存规则，extra 暂无专属。 | themeId 编辑/关系；其余摘要及旧入口，不自动迁移 |

## 4. 关系索引与开发边界

必须从同版作者项目索引取明确声明：`AuthoringProjectIndex.references(declaration)` 同时给 incoming/outgoing；保留 `source.source.documentPointer`、source path、resolution.status，不能只留对方名称。精确的当前关系由 `runtime-content-reference-rules.ts` 提供：

- Spot.areaId、Area.defaultSpots[i]、Spot.gachaPools[i]、Spot.colorGroupId。
- Enhancement.attachment.areaId/spotId 仅在 `parentPath === '$.attachment'` 按 kind 建边，global 不生成任何挂载目标。Enhancement.price[i].resourceId。
- Spot.purchaseOptions/levelUpgrades 的 costs[] 根据 resource/item union 建边；升级 effects、条件（spotLevel / hasEnh 等）按字段路径建边，Spot 的 shop 与 mapEntry，资源产生。两表 iconPicId、themeId、presentation 主题、嵌套 Affector 能力中的明确主机、目标、星图落点等已有规则均可用。
- 明确 **缺口**：`runtime-content-reference-rules.ts:495` 仅为 `kind === 'spots' && path.startsWith('$.functionalities[') && ...mapEntry.mapId` 建地图引用；Enhancement.addsFunctionalities[i].mapId 在 Registry 会验证却尚缺相同作者索引项。1160 补精确该 occurrence，不能以扫所有 mapId 猜测；参考现有 affector .definition.mapId 已按 openMap/MapRun 分流。
- 复用 `renderAuthorSemanticReference` 的 current fileView generation/record scope；missing/ambiguous 保留原始 ID/状态，不给假链接。旧 `working-spot-functions.spotReferenceOptions` 从 runtime registry 读取名单并对工作稿命名空间过滤，适用于旧表单的回退，但本轮作者页面的关系及候选不能照抄这种来源补齐；以作者 index 的 coverage 与唯一候选为准，外部包只允许明确索引的合法读取。
- `registry-validate.ts:415+` 验证真实 area/spot/attachment/功能 ID，`Registry.validateSpotFunctionalityRefs` 对两表的 shop 与 mapEntry 都实行验证。读/写/保存走 author 工作副本，不直接写运行 Registry。

### 真正的「额外提供」机制（不是归属）

`SpotFunctionalitySystem.collectDefinitionsOf` 首先把 Spot.functionalities 作为 native；对每个 state.unlockedEnhancements 查 addsFunctionalities，`runtime-wiring.ts:180+` 从 normalizeOwnedAffectorRules(enh).entries.zoneModifiers 取 **tag target**，按增强所属 mod 重新限定 tag；和 effectiveSpotTags 匹配才追加；没有 tag target 时不依附某个 attachment 自动缩成一条边，而是现有运行规则的未限定来源。requiresOwned 默认 true，再按持有过滤；condition 另行评估；最后 AffectorEngine.getActiveProvidedFunctions(host) 追加真实明确 host 的 active rows。来源 identity = host+source+localId，撤出来源即撤出操作。生产流保持 1134 的单一挂载。

因此作者页仅显示实际声明的 Spot 身份、直接挂载、默认名单、引用条件和明确 Affector host 等；不据运行态 unlockedEnhancements、tag 覆盖、动态临时信息或授权投影猜测一万条影响关系。foundation 即使作用所有设施也只有 global 附着；field_logistics 的直接挂载与可能影响不同 Spot 的标签不是同一类关系。

## 5. 写回与失败边界 / 接力建议

- Spot World 路径：`worldWorkingFields` 读取精确 copy+path+pointer；`createWorldCommonEdits` / `createWorldSpotEdits` 经 `bindWorldEditor.editWorkingDefinitions → changeWorkingDefinitions` 写原工作稿，输入无效保留 unresolved，不直接覆盖合法声明。后续 `AuthorViewSave` 持有对应 copy 的准确 actionTicket/saveAction/flush；异步回执受当前 view/revision、generation、signal 限制，输入更新不得显示旧回执。历史 fileView 不能写，只读时的 scope 切换不能退回当前值。
- Enhancement entity-document 路径：`resolveEntityDocument` 先同 record 的 author index 且 revision 一致，再精确复制本工作稿查文件；重复/缺失不选默认。 `setEntityInput` 保存 path/revision/original/witness；`saveEntity` 重新核对连续性、字段冲突，逐字段 `changeWorkingDefinitions`，未知字段不被扫描并重写；`AuthorViewSave` 统一处理提交/重试/不确定/历史 fence，不能写到历史副本或换包后现记录。
- **1160** 收束同一作者版精确引用→卡片/导航，补上述 mapEntry 索引缺口和历史来源 scope 证据；不要运行注册表 fallback。
- **1161/1162** 从现有组件抽取中性关系列表/身份区、工作稿局部字段编辑操作，优先直接使用。必须实际证明 Init→Area、Area→Spot 两消费，且 Spot native 与 Enhancement addsFunctionalities 可共享摘要/命令行，但保存目标独立。如果旧功能行编码器破坏作者结构，停止复用编码器并复用现有作者精确字段写回；不要因此建万能 JSON 编辑器。
- **1165/1166** 再组装 Spot/Enhancement 完整 NEO 页面；旧条件/触发/复杂表现及尚未裁定字段保持已知入口和可读摘要，禁止假编辑；只在这一轮实际使用的现有简单字段上增补同类控件。不因打开、切页或保存其他名称改变字段缺省/顺序、补 defaults、删除未知 extra。
- **1167/1168** 当前与历史读、断链、歧义、可写源重开、回执并发、实际采用后的正式消费及权限应分别验证。旧低层 runtime editor 的 apply 区域规则/已持有归属保护是现有正式采用行为，不能为了作者 NEO 的便利而绕开。
