# NEO 现行验收基线（1229–1233）

基准代码 acf4bda9；本次只读重新核实源码入口、旧三轮记录、实际浏览器结果和截图，不将归档后的 Task 状态当作产品验收。69f290de、cf919469、acf4bda9 的旧交接可通过 git show 读取。先前最终编译通过、14文件41项定向测试和两项 Chrome 综合通过；本轮新的全仓回归正在执行，结果待独立记录，不能提前宣布通过。

## 1229 / 1230：声明与实际能力

实际根来自 src/data-services/datapack/fragment-parser.ts 的 DATAPACK_LIST_FIELDS / DATAPACK_SINGLETON_FIELDS，与现行 schema 成员及 working-members、实际页面对照；不是永久数量常量。36 数组根已在隔离 Edge 分三批打开：25 Base、6实际已加载普通包、5最小合法新作者样本。三批均无页面异常；打开不代表可编辑全部成员。E=真实浏览器打开，W=实际明确类型化写入证据，T=针对性领域/DOM测试（不是独立浏览器验收），P=仅保持/缺口。每项下列明确证据范围与待验项，不以整段 JSON 替换充当类型化编辑。历史只读、无效值、返回和实际回读只有在证据列明确记载时算验证；未提及即待验。

通用来源日志：.test-artifacts/neo-coverage-open-result.json（Base）、neo-coverage-other-result.json（普通包）、neo-coverage-fixtures-result.json（5最小合规声明，没有采用新工作稿或改玩家状态）。以下文件名均相对于 .test-artifacts。

| 根 | 类型/入口 | 已证写入或明确只读 | 尚需核实 |
| --- | --- | --- | --- |
| inits | E Base / world | W 名称、开局故事、默认区域增删、断链、触发器/进入效果、主题与表现；neoias-collections-r3b、neoias-rules-v3、neoias-failure-retry-v2、neoias-keyboard-narrow-v3；失败/历史/0值及组字保护 | 起始资源各复杂边界、全部进入/运行语义；extra原文保留 |
| areas | E Base / world | W 默认Spot、邻接、地图选择与跳转、进入效果、主题/表现；collections-r3b、rules-v3、visuals-v4，子实体归属未改 | 全部跨图约束及历史引用异常；复杂表现条件 |
| spots | E Base / world | W 第二购买与Lv2第二支付、非法负数、历史、资源和动态表达式选择、两同类功能身份及顺序；collections-r3b、expression-r3、visuals-v4、keyboard-narrow-v3 | 所有功能枚举执行及游戏消费未证；旧扩展原文保留 |
| maps | E 普通包 / entity-document | W Gameplay B 专业地点/场景/目标/出口/对象、卡牌动作、物品及队伍规则；neo-field-trip-editor-browser-result，r20回读，历史禁写，receive空/缺省区分 | 各场景游戏运行与动作组合需产品回归 |
| areaMaps | E Base / entity-document | 既有专业图画布、引用/节点；neo-ias-baseline-1230/map.png 及既有地图专项 | 最新全部节点操作、局部ID/历史异常及冷启动重新验 |
| enhancements | E Base / entity-document | W 挂载、价格、Affector、功能、主题和表现；neo-enhancement-document、neo-enhancement-theme-round3 r6，未采用包、历史、兄弟字段保持 | 全部复杂效果以及联动运行未证 |
| activeStories | E Base / story | W Entry真实编辑、未采用试播、失败重试/pending；neo-markdown-preview.log、neo-story-pending-fixed-result、neo-management-boundaries-final.log | 各 activation/outcome 深层组合与版本复验 |
| passiveStories | E Base / story | 专业 Entry 入口真实存在；沿用共同工作副本协议 | 被动入口所有成员、运行释放回证缺口 |
| stories | E Base / story | 既有剧情专业编辑、试播、节点/输入切换保护；neo-story-pending-fixed-result | 全演出和节点类型的最新全量真机未证 |
| storyDirectories | E 最小合法样本 / entity-document | W 顺序12、声明字段/归属；neo-entity-actual 与成员定向回归 | 各目录树关系和历史跳转复验 |
| items | E Base / entity-document | W 价格零值/清除、实际名称、揭示和历史；neo-entity-actual、neo-expression-shop-round2 | 全类型和游戏物品消费未证 |
| dropTables | E Base / entity-document | T 明确专业集合、新增显式合法候选；养成领域回归 | 动态条件和抽取执行真实组合 |
| triggerDefs | E Base / entity-document | W 事件分支、非法周期拒绝、条件/效果/引用/历史；neo-rules-round3 | 游戏事件实际触发所有分支 |
| milestones | E 普通包 / entity-document | W 最小合法样本，实际规则选择与0，r8原生字节；neo-rules-round3 | 完整进度计算与运行更新 |
| milestoneListeners | E 普通包 / entity-document | W 只允许引擎支持操作、资源/效果和准确关系；neo-rules-round3 | 全监听边界运行验证 |
| achievements | E 普通包 / entity-document | T 标题、线索、奖励文本、监听器引用，关系索引回归 | 奖励领取/运行语义及完整浏览器写 |
| funcletDefs | E 最小合法样本 / entity-document | W 实际动态表达式树、零值、非法值/引用、参数保留；neo-expression-shop-round2 | 已知运行 execute 固定返回0；另案，不将编辑功能误当求值修复 |
| characters | E Base / entity-document | T 标量与羁绊里程碑真实工作副本验证 | 全部成员连续真机、羁绊运行 |
| resourceDefinitions | E Base / entity-document | W 顺序0及标签等当前声明能力；neo-entity-actual/定向成员回归 | 钱包/显示模式所有取值与缺省实际执行 |
| pics | E Base / entity-document | 专业图片查看，实际IAS引用目录/缩略图，neoias-visuals-v4 | 新增、替换、原文件/授权、无图与坏源全量真机 |
| charaProfiles | E Base / entity-document | T 专业角色档案字段/数组成员 | 所有档案成员真机/历史/回读 |
| passivePools | E Base / entity-document | W owner、tags；条件、循环防护 T，neo-rules-round3 | 实际池抽取、冷却、条件边界 |
| npcs | E Base / entity-document | T 名称、头像引用实际成员路径 | NPC全成员组合与真机保存 |
| characterVariants | E Base / entity-document | W Shiroko新技能，非法0拒绝、等级12、费用0、效果2、历史；neo-growth-round3，专武/装备槽/羁绊关联 T | 所有技能与成长游戏消费；真实复杂角色全量回归 |
| cultivateCurves | E Base / entity-document | W maxLevel/star费用/经验表缺省、0、空集合和非法值、历史；neo-cultivate-curve-v2，动态表达式共享 | levelBonusPerLevel 当前无运行消费者；运行求值另案 |
| colorGroups | E Base / entity-document | T 实际颜色与组合、已有角色色引用 | 全部配色模式/无效资产真机组合 |
| colorEquipments | E Base / entity-document | T 色组/主题关系、实际专业能力 | 游戏穿戴/卸载、全历史及来源实机 |
| themeDesigns | E 普通包 / entity-document | T 明确宿主结构及引用校验，保留原宿主形状 | 全部特有设计字段与使用者真机 |
| themes | E Base / entity-document | W/T 实际宿主、区域/状态图层、顺序、父引用和透明度，未采用 B/历史；round3-handoff主题最终专项 | local palette / paintPolicy / motion / infoItems / 响应式及任意扩展不造通用表单，保留原件 |
| favoriteItems | E 最小合法样本 / entity-document | T 阶段、费用、效果、归属，专业成员与实际 Variant 关联 | 全阶段独立真机/解锁运行 |
| uniqueWeapons | E 最小合法样本 / entity-document | T 星级、价格/效果、合法归属，专业成员回归 | 全星级真机/游戏解锁 |
| traits | E 最小合法样本 / entity-document | T 真实特性成员与Variant关联保护 | 全效果/领取入口及运行验证 |
| gears | E Base / entity-document | W/T 专业层级、费用/效果；neo-entity-actual、neo-growth-round3、正整数领域回归 | 实际全部装备强化/游戏装配 |
| gachaPools | E Base / entity-document | 专业页与针对性作者来源/历史测试 | 真游戏抽取与全价支付/结果回执未证 |
| shops | E Base / entity-document | W 商品数量模式、min/max矛盾拦截、揭示、兄弟项不变；neo-expression-shop-round2，transaction-safe 奖励 T | 真实交易回执/运行结算及全部库存条件 |
| tags | E 普通包 / entity-document | W 父级选择、清除及明确声明，成员回归 | 全实际标签消费者和历史 |
| gearConfig | 单例 | W 真实材料增删、保留兄弟项；current-neo-settings-result | 全配置运行及缺省/非空组合 |
| characterPersistConfig | 单例 | W 实际未采用包 chatRead配置、运行不变，历史只读；current-neo-settings-result | 全声明枚举及实际读档语义 |
| affectionConfig | 单例 | W 实际新增/清除、历史，3配置联合记录 current-neo-settings-result | 好感全部数值及运行消费 |

三轮文档已归档，固定来源以 git show acf4bda9:ai/initiatives/neo-editor-coverage/current-coverage.md、round3-handoff.md 和 git show cf919469:ai/initiatives/neo-editor-coverage/round2-handoff.md 为准。其中「入口存在」不是「所有嵌套成员可编辑」，未知 extra、作者原文、复杂局部表现及另案 ID/复制均明确保留。无自动生成全量 JSON 面板作为替代方案。

## 1231：三条直接消费者的五层与保存

| 层 | Entry 关系/门控 | Spot 第二支付动态表达式 | Enhancement 挂载/表现 |
| --- | --- | --- | --- |
| 领域 | StoryEntry真实激活/条件/奖励契约、Story关系与作用边界 | SpotDef purchaseOptions / levelUpgrades 的费用、条件、ValueExpression，保持实际交易语义 | EnhancementDef attachment/affectors/price/addsFunctionalities/Theme/EntityPresentation |
| 声明 | 当前作者 record+table+id+path+pointer，依赖解析使用 AuthoringProjectIndex；同版历史不能拿当前 A 补上 B | 费用路径 purchaseOptions[1].costs[1] 或 levelUpgrades[0].paymentOptions[1].costs[1]，母实体唯一 | 唯一 enhancements 作者文件，内联主题/表现仍属于该声明，不能重写挂载 |
| 编辑管理 | StoryDocumentSession.readWorkingTarget→entry-actions.ts commitWorkingEntryEdits→changeWorkingDefinitions→PackWorkingCopies.writeFrom；exact 当前稿/历史权限，持久化 flush 与失败票据分开 | create-world-spot-edits.ts 与 world-edit-model.ts 的当前 owner/revision/path 校验；changeWorkingDefinitions→writeFrom；子表达式只更新父列表草稿，父保存一次 | entity-workbench.ts 当前 working row、typed changeWorkingMember；明确 draft.inputs、accepted copy、save port；保留既有安全专业字段 writer |
| 公共 UI | createNeoEntryColumns→neoDocumentColumns、Navi、neo-controls，绑定释放随文档；关系版属由 exact occurrence 控制 | neoDocumentColumns、neoWorldAmountRows→openWorkingListDialog→openNeoValueExpression；同一实际 ModalManager 子栈，取消释放，引用只取作者源 | enhancementDocumentColumns、neoIdentityOverview、关系卡和主题/表现、条件/费用共用组件；右栏不绑定写 |
| 业务页 | Entry四页：基本、奖励、详细门控、编排归属 | Spot四页：基本、购买升级、功能、提示条件；具体购买项不与第一项串写 | Enhancement三页：基本、效果功能、主题表现；选中功能详情可返回 |

真实证据：Entry 未采用包编辑与试播、损坏作者JSON/失败回执/返回实例（neo-management-boundaries-final.log、neo-story-pending-fixed-result.json、neo-markdown-preview.log）；Spot collections-r3b 恰增一次修订与最终r14，expression-r3 子窗确认不写、父窗恰+1、导航旧窗禁写、reload 完整同值；Enhancement neo-enhancement-document-result 及 neo-enhancement-theme-round3-result 未采用 B r6、原件兄弟字段精确不变。管理层 accepted 与数据库 persistence 分立；队列可合并修订，DB head 不等于本地 revision 是正常情况（neoias-keyboard-narrow-v3-result 实际 local3 / head2 / persisted3）。不能据此删除旧 Story save（仍结束行内输入）、现行 flush 与历史恢复或共享服务。现行重复或临时胶水必须由后续职责治理再核对；本处不提前去除，1222阻塞及1262独立门槛保持。

## 1232：同主题视觉基线与差异（真实截图）

同一1440×960 浅蓝主题实看：
- neo-ias-baseline-1230/entry-basic.png：青渐变主卡，标题黑，关联 Story 整卡彩色、基础/奖励/门控/归属四页；异常状态才出现保存重试反馈。
- neo-ias-baseline-1230/final-init-basic.png、final-area-basic.png、final-spot-basic.png：同一双栏与页签骨架、淡灰蓝主卡和靛蓝标题，实际色卡/裸文本的引用密度不一致；常驻底部保存和文档操作。最新 neoias-collections-r3b-spot-payments.png 左世界树正常，早期诊断展开占满左栏画面不再可作为现行 bug 证据。
- neo-ias-baseline-1230/enhancement-basic.png：初始专业页顶部保存与打开源文件不同于IAS底部，挂载/图片/主题的选择控件不同于完整 Navi。右栏含固定ID和原文件但缺独立类型/Mod 项。最新 neo-enhancement-theme-round3-appearance-current.png 已有第三页及专业主题/表现；neo-ias-baseline-1230/ias-presentation.png 显示同一表现编辑结构。

共通：实际 neoDocumentColumns、neoIdentityOverview、neo-controls、右栏信息与关系只读。差异：右栏 raw path/ID 较长，Entry 关系更具彩色实体卡语义；同类按钮布局、正文顶距和主卡图标有待统一。必须保留准确诊断和具体作者来源；不能拿截图当作最新版本全部主题外观证据。现行截图跨早中晚不同工序，需要在下一轮同次冷启动重新截取五个相同视图；目前仅 Init/Spot 在980×760实机验证（ias-narrow-init、ias-narrow-spot），其他三个窄屏待验。优先统一公共关系卡密度、身份字号/顶部间距、需要显式确认的动作位置与历史/错误态一致性，保留各业务页自身结构；1251–1256实施，不在基线直接调整 CSS，不借视觉工作扩张另案 ID/复制。

## 1233：可重复验收样本与运行基线

- 用既有 .test-artifacts/task1162-world-harness.mjs 的 withWorldQA。新起本机独立 Vite 端口，真实 Edge headless、新 context、不读取用户浏览器资料；创建 Base 新版本作者工作副本，将隔离测试包按真实界面纳入或明确保持未采用。不修改工作树的数据原件。明确 A运行、B未采用同ID、C只读、历史版来源分别核对；不得因为浏览到B改写运行 A，也不能用 A替补 B的缺失引用。
- 回放实证脚本 .test-artifacts/neo-ias-baseline-1230/collections-r3.mjs、expression-r3.mjs、failure-retry.mjs、keyboard-narrow.mjs、visuals.mjs、rules.mjs、enhancement-document.mjs；执行 node 对应脚本，按脚本保留的 port、fixture和结果文件核对。fixture 包含第二含物品+资源的支付、实际两个同类功能、孤儿默认区域、作者范围引用，均只在隔离工作副本构造。测试当前/历史/返回/取消/失败/刷新，核对 persistedRevision 与原生字节，而非仅 DOM 或 savedStamp.head。
- 普通实体和 Gameplay B 真实证据：neo-expression-shop-round2.mjs、neo-field-trip-editor-browser-result.json、neo-growth-round3-result.json、neo-rules-round3-result.json、neo-enhancement-theme-round3-result.json；三根入口结果及 current-neo-settings-result.json 如上。有证据不等于同一新代码下已经复跑；无真实脚本/当前结果的历史项标待验。
- 本轮全仓 npm test 与类型/必要构建正在执行；日志由负责运行的 Agent 补录。此前已知无全仓通过结论，失败/跳过/未运行必须按实际结果记录，不得算通过。该基线不是1223或1262最终签收。

## 此轮独立真实浏览器反例

2026-12-30 独立隔离 Edge 测试实际进入当前 Item/Story 页面：初始售价未设定，选择 credit、输入 98765、未确认；跨基本/行为页返回后候选消失，global/pack pending 都为 false。Story p4-work/base 输入 invalid-baseline-1229 后有 neoPending、accepted=4，换实例返回原文仍保留，但全局与包级 pending 都错误返回 false。工作副本 revision、saved/head、原始声明、原生文件 revision 和游戏运行状态均未变化；页面异常为0。该测试通过证明反例，不是产品能力通过。证据 .test-artifacts/neo1229-pending-baseline-result.json、同名 mjs 与 item-unconfirmed/item-returned/story-pending 三张图。修复归1236–1241。
## 1233 此轮全仓基线实测（2026-12-30）

基线代码 acf4bda9，工作树 src 在运行前后均未变。命令 npm test (AC_TEST_ARTIFACT=neo-1229-baseline) exit 1：332 文件 310通过 / 14失败 / 8跳过，1595测试 1559通过 / 21失败 / 15跳过；0未报告、0 worker errors，无OOM，467.24秒。原始 .test-artifacts/neo-1229-baseline.log 及 summary.json 保留。npx tsc --noEmit --pretty false exit0；npm run check:schema exit0（43合同字段、1025图节点）；check:architecture exit0，既有5条静态混合环review与超长文件warning保留；check:docs exit0，扫描180 Markdown，错误0。npm build 本轮基线未运行，最终1260与1269另行处理。

| 现有失败文件（共14，21失败） | 第一观察，不作最终归因 | 后续 |
| --- | --- | --- |
| author-linked-story-navi | IME compositionend 未出现预期候选弹层 | 1236/1253 优先复现，真实引用/IME 要保留 |
| author-unadopted-source | Entry 真实工作target后断言旧 neo-entry 标志为空 | 1251/1258 真实入口核实，不仅改选择器 |
| init-run-offline-window | Init A/B/C 隔离冷启断言 false | 1260 列为前置游戏侧失败，检查是否与本轮直接相关 |
| r1-regressions-entry-pool | 编辑池后的断言不符 | 1246/1260 核对现行入口和数据契约 |
| r1-regressions-file-persistence | 旧 generated modal 入口不存在 | 1246/1247 用正式现行作者入口重证、保留原文件与采用保护 |
| r1-regressions-story-forms | 同旧 generated modal | 1246 对照真实 Story 页面，不能恢复旧入口仅为过测试 |
| r1-regressions-working-declarations | 期待未采用 B 不出现在 sourceOptions，与已批准作者/运行隔离方向冲突 | 现行来源精确性不降低，以B独立编辑、A运行不变证实 |
| story-source-session（4） | late read、返回、依赖 speaker 与二进制资源 mock 断言失败 | 关键来源安全，需核查真实消费者及当前 fixture / 调用契约，不按旧断言默认过期 |
| task-manager | 归档冲突信息文案不同 | 非编辑产品，不改动用户归档 |
| global-enhancement-select（3） | 旧轮盘断言与现行星图输出差异 | 不修改玩家图以迁就旧UI断言；是否真实业务回归须核查 |
| ui-host-lifetime | repaint 后旧 renderInitSelect 次数0 | 现行可观察游戏状态，而非旧方法次数 |
| advanced-editor-entry | 旧空栏断言与当前真实 IAS 专页冲突 | 1258 验证正式非空工作台路径 |
| author-file-version-selection | mock 缺 declaration.record，引用解析抛错 | 1253 真实版本索引 + 完整 mock，保留历史安全 |
| other-pictures（3） | map symbol 构造缺字段导致 escapeHtml(undefined) | 1254/1260 区分当前 Map合同 mock 与实际真实产品 |

这是观察到的现有基线失败，不是之后造成的回归；仍需在1260按产品语义、夹具/过时断言和环境原因逐项归因。关键数据保护失败阻断1262。