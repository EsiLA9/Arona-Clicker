# 1205 / 1211 / 1193–1194 · 基准与接管清单

当前源码 d54a5c97，按 layers.md、member-inventory.md 为产品要求，而非旧 UI 功能继承。实机证据另见本机 .test-artifacts/neo-ias-baseline-1230/trace.json 与 PNG；本次仅审查和设计，未修改产品、用户存档。读取普通作者数据时开已采用副本仅用于基线，不代表未采用来源能力已通过。

## 1205 接管清单（现行范围）

|当前路由/能力|实际入口、读写归属与缺口|接管责任|
|---|---|---|
|故事、主动/被动入口|documents.ts 的 story provider → document-projection.ts → createNeoStoryColumns/createNeoEntryColumns。独立 Story 文档编辑与 Entry authoring；既有专用改 ID 仅调用安全命令|1207–10、1211–16、1220|
|被动池、剧情目录|entity-document / directory provider；目录声明与导航组织不是同一事物。不重启搁置目录产品|1219、1221|
|Init、Area、Spot|world provider → world-browser.ts；现有 editDefaults、editTags、editReveal、editField、createWorldAreaEdits、createWorldSpotEdits、createWorldDefinitionEdits；历史反查须同来源|1206–09、1193–1204|
|areaMaps|entityTool 专页 → neoAreaMapColumns 与 map node editor；画布保留，局部节点ID、坐标、外观、边与发现组|1220|
|maps|entityTool 普通字段 → maps.fieldTrip，不同于区域地图；需要按结构显式编辑，不挂节点画布|1218|
|characters / characterVariants / npcs / charaProfiles / cultivateCurves / gears / favoriteItems / uniqueWeapons / traits|entityRoutes → entityPane → entity-document；旧 Object.keys 及文本 JSON 写入退役，声明名称、成长、装备、头像、作用、字段缺省/移除按底表|1217–18|
|items|现有物品路径用 renderEntityFields + Affector 编辑，已支持 NEO 但不完整；以缺省 sellPrice、useCondition 为真实试点|1217 + 1220 复验|
|dropTables / shops / gachaPools|普通声明页面；掉落条目、商城分区商品、抽取概率和保底需要逐项验证，不改运行规则|1218|
|enhancements|现行 NEO 专页以统一 Affector, 费用和功能为基础，但右栏旧属性／关系流程与表单痕迹仍存在；本轮 IAS 不改 Enhancement|1220|
|triggerDefs / funcletDefs / milestones / milestoneListeners / achievements|按已有条件、效果、表达式规则提供界面，说明文字不产生奖励|1219|
|resourceDefinitions / tags / colorGroups / colorEquipments / themeDesigns / themes|资源身份 resourceId，不假设 id；Tag 父级是试点；ColorEquipment 持有穿戴效果，主题组合保留实际引用|1217/1219/1220|
|pics|Pic 专页/资源显示，直接冷开并核对资产字节与 metadata、来源权限|1220|
|gearConfig / characterPersistConfig / affectionConfig|settingsTool，依赖运行来源的现状需退出；单例文件根键非普通实体 id|1207/1221|
|extras|包级管理；保留原声明、不强制提供任意自造字段的 UI|1221，明确后置的扩展编辑|
|文件、Markdown、诊断、包管理、目录操作、重试及预览|authorMarkdownTool / author-maintenance-tool / pack-management / pendingProvider / Story preview；保留实际目的，不能凭 supportsNeo 放行便当实现|1221|
|旧 Runtime/Story 草稿|legacy authoring 格式与 recovery-tree 路径可退，不删除原件；当前有效工作稿、保存失败及历史版本必须正常|1222|
|界面模式和偏好|editor-workbench.supportsNeo 现不支持变双空栏；editor-workspace.setNeo 支持模式切换，authorFileView canWrite 捕获此状态。仅在 1223 现行门槛通过后退出全局开关、改真实生命周期守卫|1223–28|

明确不做：IAS 泛用改 ID／复制实体（实例复制不是声明复制）；旧偏好、旧数据和旧 Runtime 会话兼容；原版 UI 换皮；任意 Object.keys 自动生成表单；本轮 IAS 直接改 Enhancement/Map 专页；无实际需求的 DSL。现行可编辑成员与已知缺口以 member-inventory.md 为底表，不为每个顶层字段造单独 API。暂缓内容不挂空白可点击入口。未知扩展原样保留。

## 1211 组件与调用清单

|服务提升到公共层|两个实际消费者|业务专有边界|
|---|---|---|
|workspace/editor-workspace-frame.ts createEditorWorkspaceColumn；story-editor/view.ts createNeoEntryColumns 的 header + tabs + body、bindOverlayScrollbars|Entry、Init 新页（第二消费者须真实接入才算复用）|Story canvas、Map SVG 独立视口和预览不套双栏标准正文|
|components/shared/switch-tabs.ts|Entry center、地图 inspector；IAS 改主栏 center|业务页负责当前 selection，销毁时解绑，不允许旧右栏保留隐藏正文|
|components/shared/neo-controls.ts neoLine/neoValue/Text/Select/Action|Entry、Map、IAS|通用字段布局不拥有声明和权限；不能用 raw key 作标签|
|story-editor/neo-navi.ts / shared/navi|Entry 引用、Init 默认区域集合|候选按实际作者范围和当前声明关系，不能共享出全局无筛选的候选|
|story-editor/neo-collection.ts|Entry 条目、Map/Spot 集合|按领域局部ID或见证校验重排，不从显示名识别|
|workspace/neo-world-service-rows.ts，条件编辑器|Spot + Enhancement、Init 金额|保持购买 OR/同方案 AND、资源与道具成本差异|
|workspace/neo-author-relations.ts、neo-relation-card.ts|IAS + Enhancement/Map|真实 relation occurrence + field path 去重，不能按对方 ID 合并|
|workspace/author-view-save.ts + WorkingCopy|多种实体、世界、Story author|不是第二自动保存队列；事务状态与输入保留不由控件持有|
|surface-styles.ts|世界/Story 同一公共加载入口|先访问 Init 不依赖 Story CSS；专业画布/演出/图片样式仍按需加载|

设计基准：复刻 Entry 的 header、横向 SwitchTabs（沿用细滚条）、基本页身份层次、字号 12px 标签 / 13px 输入 / 32px 最小高 / 6px 圆角；章节间距 18px；右栏使用 neoValue 与现有引用行。身份预览不伪造头像、渐变或未知数据。基础 CSS 应移动至公共入口让 Init/Entry 顺序无关，而不是复制选择器。新字段、组件抽取必须有真实消费者。先实做 Init 后再推广到 Area/Spot。

## 1194 逐页字段与操作归属

|实体 / 页签|唯一主栏编辑入口|现有/目标写回|
|---|---|---|
|Init 基本信息|身份预览、显示名称、说明、主题引用、世界倾斜值及别名、标签；并列类型/ID 只读|editField/editTags，公开稳定成员命令；Theme 选用主题引用，不新增 cardGradient|
|Init 开局设置|起始剧情（Story 或主动 Entry）、开启费用|已有 startStoryId，资源列表；统一 Navi 与金额行。条件效果不能被错当支付|
|Init 默认区域|有序 defaultAreas；添加已确证属于 Init 且未列入的 Area、移出默认、排序、定位|neoWorldDefaults / editDefaults，仅改变默认名单，不写 Area|
|Init 触发与揭示|revealTriggers，进入效果和 triggers 结构明确的动作按底表实现或后置|editReveal；enterEffects/triggers 尚无专用原 UI，不为旧模板造 DSL|
|Area 基本信息|名称、说明、封面 Pic、主题、所属 Init、标签|editField/editTags；归属守卫|
|Area 默认地点|defaultSpots 与有序增删、选择、定位|共享默认集合，仅改本 Area 名单|
|Area 导航与相邻|navigationMapId、adjacentAreaIds、quickPassage|createWorldAreaEdits、同 Init 非星图校验；单向，不自动反连|
|Area 进入与揭示|enterCondition、reveal、onVisitReveal；enterEffects 如上|专用条件及揭示写口|
|Spot 基本信息|名称、说明、图标、主题、默认色组、所属 Area、标签、global|editField + 原归属保护；global 为数据不是显示偏好|
|Spot 购买与升级|purchaseOptions、maxLevel、levelUpgrades（每级支付与效果）|createWorldSpotEdits/payment；方案之间 OR、内部 AND，不改兄弟项|
|Spot 功能|自身 functionalities 集合，第二层详情于同一中栏显示；kind、id、requiresOwned、condition、target、各专用参数；gachaPools 整体独立|createWorldSpotEdits/spotFunctionIssue，稳定声明身份+修订，返回仍在功能页|
|Spot 揭示与条件|revealTriggers、conditionText（展示提示，不是执行条件）|原揭示与文本入口|

全部右栏：真实身份、类型、ID、Mod、来源包/版本与编辑状态；Init 入边反查所属 Area，Area 入边反查所属 Spot 和关联，Spot 入边反查挂载的 Enhancement、引用及运行时提供项的可证实声明。只读；引用跳转合法且可返回；找不到/历史无同版本索引，说明原因，不借当前值补齐。明确区分归属与默认名单。右栏页面始终存在，不含属性页签或写字段。

文档动作（新建、删除、保存/重试、冲突、版本）共用真实管理位置，取消、非法输入及过期回执仍受现有文件保护。内联 theme/presentation、extra 依据当前底表有明确需求时形成单独合法动作或后置；未知扩展不得抹除。现状截图只是能力与缺陷证据，不是设计模板。

样稿位于本机 .test-artifacts/neo-ias-baseline-1230/mockup.html；明确静态演示，不是可运行产品。先看 Entry 实测四页，不按 IAS 现状仿制。不需要等待 1216 才开始 1195–1198；共同抽取，Init 试点交叉核验后推进其它页面。
