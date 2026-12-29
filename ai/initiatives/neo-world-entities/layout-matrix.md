# 1159 · NEO 世界实体四页组合与复用设计

以 [Init / Area 调查](research-init-area.md)、[Spot / Enhancement 调查](research-spot-enhancement.md) 以及真实旧工作台四轮写入/保存/重开的实证为依据。冻结首期界面与写入边界，**1162 验证两组实际消费者前不得铺开四页**。

## 1. 保留真实入口与文档所有权

| 入口 | 保留的身份、读写与生命周期 | 新组合 |
| --- | --- | --- |
| Init、Area、Spot | application.ts::openAuthorDeclaration → world provider，documents.ts 原 open/restore/close/返回，worldFileVersionTarget，原 WorldBrowserSession。worldWorkingFields 定位唯一 copy+table+path+pointer+ID | editor-workbench.ts::supportsNeo 扩展 world，在 projectWorldDocument 判断 NEO 组合。只增 entity-workbench 的支持列表不会接通真正入口 |
| Enhancement | entity-document，现有 EntityDraft / resolveEntityDocument / setEntityInput / saveEntity / accepted revision / AuthorViewSave，现有 bindUnifiedAffectorEditor | 原工具内重新组合业务列，不另建 provider 或效果保存者 |
| 版本 | editor-workbench.ts::prepareFileVersionSelection / AuthorFileView.generation / canWrite / 原 FileVersionTarget | 向新列传真实 declaration、mode、source。历史原值来源禁止从当前作者索引补齐 |
| 只读、异常、恢复草稿 | 原工作副本、作者索引诊断和离开/恢复守卫 | 只读原值，保留旧异常入口，无权限不开放写操作 |

四页共用的是少量**呈现组件、候选选择和精确字段提交接口**，不是新实体模型或保存系统。世界三页复用 changeWorkingDefinitions、worldWorkingFields、现有 domain validators 和 acceptedWorldViewEdits；强化用 EntityDraft 的原 owner。旧 bindWorldEditor 绑定 data-ias-working-fields、持有 AuthorViewSave 并订阅工作副本。不能将整个 binder 分别绑定到中/右两栏，造成两个保存 owner 及重复监听；同一实例的挂载协调保留一个受理副本，必要时抽出窄的字段命令连接两栏。异步保存与监听受 AbortSignal、实例、source、revision、generation 保护；失去视图只撤出当前 UI 发布，不丢已接受的数据。

原世界旧 UI 拥有复杂结构化编辑、文件编辑及恢复能力。NEO 不重复整页旧表单、折叠树或完整 JSON。首期未重做的复杂字段通过摘要及原权威编辑入口保留。未知字段、extra、缺省与无关数组顺序不会因打开或保存另一个字段而改写。

## 2. 四页草图及唯一写位置

共同外壳：左栏现有高级编辑器树；顶部现有 Ribbon、版本与浏览实例横条。中栏现有 workspace titlebar，右栏统一身份区和 SwitchTabs「属性 / 关系」。选局部行可进已有二级右栏详情，标题返回原页；独立实体点击原导航打开真实实例。选择与滚动仅存在对应实例的视图记忆，不复制数据字段。

### Init · 世界线

    左：现有树      中：所属区域                         右：属性 / 关系
                    Area 行：名称 · 默认 ✓               ID / 来源（只读）
                    Area 行：名称 · 默认 —               名称、描述、标签
                    管理有序默认区域名单                 开场 Story/Entry、解锁费用
                    失效项保留原值                         倾斜数值 / 别名、主题
                    点 Area → 准确实体实例                关系：所有确切归属、反查路径

唯一写入口：中栏 defaultAreas，添加同 Init 唯一解析区域，移除与排序只改变名单，不改 Area.initId。右栏 name、description、tags、startStoryId、purchaseCost、worldTilt（字符串）、worldTiltAlias、themeId；与原内联 theme 冲突遵循既有规则，缺省不强填。复杂 triggers、enterEffects、revealTriggers、presentation 等保留现有专用能力或只读摘要。夏莱办公室四个所属区域只有一个 default，不能将三个非默认区域隐藏。

### Area · 区域

    左：现有树      中：所属地点                         右：属性 / 关系
                    Spot 行：名称 · 默认 ✓               ID / 来源（只读）
                    Spot 行：名称 · 默认 —               名称、描述、标签、所属 Init
                    管理有序默认地点名单                 封面 Pic、导航 Map、Theme
                    点 Spot → 准确实例                    相邻区域、快速通过、进入条件
                                                        关系：归属、默认来源、挂载强化

唯一写入口：中栏 defaultSpots；右栏 name、description、tags、initId（明确改归属，不自动改别的实体名单）、coverPicId、navigationMapId、themeId、adjacentAreaIds（只允许同 Init）、quickPassage、enterCondition。普通导航 Map 与所属 Init 核验，不把 atlas 纳作区域图。reveal/onVisitReveal/enterEffects/复杂表现保留旧编辑或摘要；不覆盖显式门槛、不把省略变成 []。夏莱主厅 6 个归属地点，3 个默认；食堂默认名单空仍有地点。Base coverPicId 初始缺省，必须证明选择新增/清除真的写源文件，而不是默认图推断。

### Spot · 地点

    左：现有树      中：原生功能                          右：属性 / 关系
                    [生产/交互/商店/调查 摘要]             ID / 来源（只读）
                    + 共用插入、移动、复制、删除          名称/描述/标签/Area/图标/主题/色组
                    选行→右栏二级局部功能详情             购买方案 OR → 费用 AND
                    不列运行时取得的额外能力               逐级升级方案、条件、效果
                                                        关系：默认来源、直接挂载/明确提供

功能列表中栏只摘要，唯一详情写处是选中条目的二级右栏，写原生 functionalities 的局部 id、类型、requiresOwned、condition、类型明确参数（资源、计算表达式、Map/Shop 等）。类型切换遵循既有 Spot 规则，明确分支改变才移除不适用的分支内容；未知字段仍保留。右栏属性 name、description、tags、areaId、iconPicId、themeId、colorGroupId、purchaseOptions、levelUpgrades、maxLevel、global、gachaPools；复杂条件、效果、揭示、表现沿用专用入口或保留可读摘要。购买 OR 与内费用 AND、升级 level/condition/effects 不混同。关系页只显示真实声明，不能从有效 tag、持有、临时 revealed 或功能投影推断全部潜在作用关系。

### Enhancement · 强化

    左：现有树      中：已有统一效果编辑器                 右：属性 / 关系
                    effects / affectors / bundles          ID / 来源（只读）
                    追加功能（同 Spot 摘要行）             名称/描述/标签/图标/主题
                    选行→右栏二级功能详情                  attachment：Area / Spot / Global
                                                        price、autoApply、不可撤回/叠加声明
                                                        关系：确切挂载与引用者

中栏原 effects、affectors、affectorBundles 复用原统一编辑器，addsFunctionalities 与 Spot 同功能摘要/详情组件，但独立保存回调。二级详情才写功能行。右栏 name、description、tags、iconPicId、themeId、attachment、price、autoApply、irreversible、maxStacks（只编辑已有声明，不设计新的叠加执行）。global 不有 Area/Spot 目标。切换到 area/spot 明确选择合法对象；不生成多条隐式归属。复杂 Reveal、表现及现有特殊 Affector 保留原工具能力。用 credit_system 的直接 Area 挂载、user-theme-editor 的 global 无目标验证差异。

### 共用异常分支

- 首次开页无选择：正常内容/空集合态。历史原声明/关联目标缺失或多解：原值+明确理由、禁跳、不用第一个候选代替。声明不存在则不开放编辑。
- 默认名单中的断链/错误归属单独保留原值；合法可写状态允许明确移除，不改其它实体。可选字段只能在用户确认后新增或清除，不默默补 []、{}、空 ID。
- 上一大版本/上次可运行：原声明只读。若没有该版完整索引，则显示本声明原始引用及「反查未获同版完整索引」，不可显示「无人引用」。AuthorFileView.semanticReference 明确是当前同 Mod 导航服务；不能使用它的当前名称/关系充当历史事实。跳转当前版本需明示。
- 取消/离开/失权/并发：确认前校验 instance、scope、table、ID occurrence、path、版本、原选值；失败保留原数据、输入与旧的受理版本。异步回执不改已离开的栏目；原失败保存动作可以重试。当前未知输入不应因切页被覆盖。

## 3. 复用矩阵

| 已有符号、消费者 | 裁定与共享输入 | 实际新消费者 | 写入/销毁责任 |
| --- | --- | --- | --- |
| createEditorWorkspaceColumn、renderWorkspaceTitlebar、switchTabs、renderOverlayViewport / bindOverlayScrollbars；Map/Story | 直接复用 slot、key、title、内容、back、视图记忆 | 四页 | 现有 workspace lifecycle、AbortSignal；不让每栏持有保存 |
| neoLine、neoValue、neoTextControl、neoSelectControl、neoAction；Map、Pic、Story | 直接复用值、控件 attrs、只读原因 | 四页 | caller 负责确切字段/权限；呈现层不写 registry |
| neoRelationCard、neoRelationRow、renderReferenceLabel、renderEntityNaviCard；Story 与 Map 关系行 | 直接复用基础组件，仅抽取一个中性关系/子项行，输入 exact target、path、label、默认状态、ready、导航 attrs；不要嵌套按钮 | Init→Area、Area→Spot；四页关系 | 原宿主导航/回退；组件不猜表、包、ID |
| AuthoringProjectIndex.references、resolveIndexedReference、resolveAuthorSemanticReference；Map/Story/Pic | 现有索引，1161 补真实缺项（如 Enhancement.addsFunctionalities.mapId），保留 occurrence；归属取明确 incoming 的 $.initId / $.areaId，默认取另一 outgoing | 四页 | 读取同作者版，异步只接受当前 generation；覆盖不足是状态，不自行扫描 registry |
| renderNaviChooser / bindNaviChooser、naviMatches / naviIdentity；Map、NEO Story | 直接共用选择器；若需适配，只传 scope、候选、现选值、live guard/commit callback。一份多选顺序和确认逻辑 | 两层默认名单；Area 封面/地图、强化挂载等 | 捕获原值与候选 occurrence；确认重验；取消或关闭释放 |
| neoInsertionPoint、neoRowActions、bindNeoCollection；Story/Map/统一效果 | 直接复用集合意图，提取 SpotFunctionalityDef 中性行与详情字段；参考 working-spot-functions / createWorldSpotEdits 的专用校验，保留其旧入口 | Spot.functionalities 与 Enhancement.addsFunctionalities | 各 caller 传 sourceKind、field、允许枚举和独立回调；局部身份仅属于该来源，不能把运行功能合并列表写回 |
| openWorkingListDialog / renderWorkingListButton 的 neo 选项；resource-amount / payment-cost，Story reward 与 World 费用 | 直接复用资源数量/引用/费项行。仅此层共用，number 与 ValueExpression 保存原语义 | Init.purchaseCost 与 Enhancement.price；Spot.purchaseOptions[*].costs 与 levelUpgrades[*].paymentOptions[*].costs | 各自 path 小范围写，保留多方案 OR、costs AND、其他升级效果及条件 |
| renderConditionField / openConditionDialog；World、Map、Story | 直接用已有 purpose、owner scope、历史只读、实际 domain validator | Area 进入条件、Spot 功能/升级条件 | 原字段 owner 校验，不改新 Reveal、Functionality、availability 语义 |
| renderUnifiedAffectorEditor / bindUnifiedAffectorEditor；Enhancement、Item、ColorEquipment | 强化原地复用其专用编辑器，不提取新万能表单 | Enhancement 中栏，与其原三个消费者回归 | EntityDraft/submit 原作用与组合保存，独立来源，不写第二种影子字段 |
| AuthorViewSave、authorSaveState、authorConflictControls；World、Entity、Pic、Map | 直接复用现行两种文档写 owner 和同一 persistence service | 四页 | 保存、重试、接受版本、关闭计划各由真正文档负责 |

Story 的 StoryEditorState、剧情播放、NeoLocation 不移进世界页。故事跳转只调用已有作者引用导航。共享层只新增两组确实重复的小行/候选适配，单页特例留在页内。

## 4. 两组实证走查（1162 硬门槛）与引用（1161）

**第一组：父子名单。** 隔离副本打开 Init 夏莱办公室。索引显示实际所属 4 Area，只默认 1。共用行与 Navi 追加同 Init 的资料室，确认重读原声明与期限，写 defaultAreas，资料室 initId 完全不变。原 worldWorkingFields → changeWorkingDefinitions 接受新 revision，沿 AuthorViewSave 持久化；索引未追上时提示读取中，不拿 registry 补值。再打开 Area 夏莱主厅，使用同一行/chooser 添加已有非默认地点 field_work，差异只是 parent 字段由 initId 变 areaId、写字段由 defaultAreas 变 defaultSpots。真实操作须有修改、取消、保存重开、只读往返。歧义、失效项、不同表同名均不得被静默修正。

**第二组：功能与支付。** 在 Spot 信用点制造机及适合的强化副本用相同功能行/详情分别改一次合法局部参数或新增 clickYield。来源标记 native vs enhancement 不混；local id 跨来源同名可以区分，不能把生产 lane 当作可任意附加类型；确认只写各自准确文件。费用用同一 resource-amount dialog 修改 Init/强化的资源数值，再用相同金额行修改 Spot 某方案成本，另一方案、升级条件/effects 必须深等。取消与旧回调再用均无写入；保存重开，未知字段不丢。每个新共享符号必须已有这两组真实调用，不能只凭样册截图或单元函数导出过门槛。

**反查往返：** Area 右栏关系点「所属 Init」，借原 openAuthorDeclaration(record, table, id, path, locate) 打开准确实体，原 Area 实例选择、页和滚动保存；从确切 incoming 的 source record/table/key/path 反查，可定位行则调用原定位，否则停在正确实体并显示路径。重复出现的不同字段/数组位置保留各自关系，禁止按 target ID 合并。导航失败/待处理输入拒绝离开时不改选择或返回路径。历史同版索引不全时不自造反查。

## 5. 自查与施工放行门槛

- 四页唯一写入口、异常、历史、返回、空状态已明确。
- 矩阵只使用已有组件与两组确定的中性提取；无新视觉语言、万能表单、四份事件保存 owner、隐式跨文件同步。
- 保留 world / entity 两原 provider 和相应实例恢复、文件引用边界；新增可选字段的实际保存必须验证，不能让 setEntityInput 静默忽略（此前地图分组已发现此风险）。
- 复杂既有能力保留原入口；本轮不做新建/删除整实体、批量改归属、运行模拟、数据迁移、引擎重写。
- 1160/1161 生命周期、同版关系、历史和旧消费者回归实际落实后，才做 1162 两组真实操作；该证据完成后方可开放完整 1163–1166。任一抽象在实际消费者不成立，应修订设计。旧 DOM/固定视觉测试可按需求调整，真实数据与权限断言不可削弱。自动化、真实浏览器、人工验收分别记录。
