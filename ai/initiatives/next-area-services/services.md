# Area 设施与强化：现有能力、显示位置与操作入口

审计基线：`2f3caa4c`，2026-12-24。本文核对正式源码和 Base 声明，不把 Afterclass 的演示当成游戏能力。以下为本轮施工裁定与待验证路径，并非验收通过声明。

## 页面如何组织

右侧生产设施负责快速比较价格、产出及重复操作；切至强化仍在 Play 三栏，同一聊天、同一区域详情保留。中栏 AreaHero 的大卡帮助认识当前区域，点击卡身进入同一设施详情。需要停下来阅读的条件、成长、说明与效果不再藏在鼠标悬停中。其他尚未迁移的页面继续使用原 Tooltip 与 Legacy。

常驻中栏和右栏各有自己的选中项、滚动；区域、世界线或内容修订变化后复核归属和可见性。查看、选择、付费是不同动作：点击名称、插画、卡身或详情箭头不应触发购买。

## 设施：从正式数据到操作

| 实际能力 | 正式来源 | 本轮显示位置与操作 |
| --- | --- | --- |
| 当前区域与可见设施 | `game.world.spotsOfArea`、实际 Spot.areaId；`getSpotReveal`、`resolveEntityPresentation` | 中栏大卡、右栏列表都使用同一个区域投影；全局进度设施仍须有真实本地归属，否则不混进列表。 |
| 当前等级、资源产出 | `view.spotLevels`、`getSpotYieldBreakdown`（内部 `evaluateSpotYields`） | 常驻 Lv.、每 Tick 多资源实际产量；详情列出资源、总产量语义和实际功能。世界总产量另列，不能把两者相加。 |
| 获取、升级、实际费用 | `game.spot.getPaymentOptions(id,action)`，`getGrowthPreview(id)`，`getEffectiveMaxLevel(id)` | 右栏价格与主动作，详情列出可用支付方式、持有、缺口、限制、升级前后与可靠估时。 |
| 可执行升级 | `data-upgrade` → `executeSpotPayment` → 正式命令/支付选择弹窗 | 仍使用当前命令的报价与回执判定，不手算价格或直接写等级；每个按钮只有一个作用。 |
| 采集、招募、商店、停放、彻底重开、演练、地图、行动 | `renderSpotServiceActions` 依 `functionalitiesOf`、`definitionsOf`；既有 `data-collect-spot`、`data-open-spot-gacha`、`data-open-spot-shop`、`data-park-init`、`data-retire-init-run`、`data-open-variant-training`、`data-map-entry-open`、`data-operation-start` 等 | 右栏及详情保留必要服务，卡片上只提供明确分离的快捷操作，不嵌套按钮、不把功能直接当购买。未迁移服务仍走既有弹窗/工作区，关闭后保留合适返回位置；重开/停放是实例生命周期变更，不强行恢复旧聚焦。 |
| 图片及造型 | `buildNextVisualStacks`、`NextAreaVisualRuntime`，既有主题/揭示逻辑 | 右栏小图、中栏大图是两个绘制部位，同 Pic 能共享加载，层、裁切、透明度、错误与所有权独立。 |
| 增益来源与条件 | Spot 正式功能、`buildConditionView`/条件文本、`getGrowthPreview` 与现有 Affector 描述 | 详情展示实际产量与可读已知规则。数值公开查询没有逐个来源可精确对账的归因报告，不凭标签或描述编造本级加成。 |

当详情不能付费时，区分等级上限、尚未允许获取、条件不满足、缺少资源或物品、无购买方案和价格无效。增长预测只展示正式返回的 `nextYields`，当引擎不能证明时明确未知，不补出一个估计数字。隐藏存在的设施不入列；只知道存在时使用无身份的占位，不显示名字、图片、等级、产量或未揭示条件；已知名字不等于已知效用。

真实 Base 例子：

- 夏莱主厅的信用印刷机（`base:spot:credit_printer`）是生产设施；资料室的卷宗整理台（`base:spot:archive`）只出现在资料室；夏莱天台没有设施，应该是正常空态。
- `base:spot:variant_training` 是实际演练服务；`base:spot:abydos_student_recruitment` 是具有招募功能的全局共享进度设施，展示时仍核对它配置的 Area。
- `base:spot:field_work`、`base:spot:tactical_desk` 可用于可见和条件变化验证；严谨的未揭示、满级、余额不足和特殊支付测试使用独立测试数据，不改生产包。

## 强化：本地、已获与全局选择

`visibleEnhancementCardIds` 是当前右侧可管理的未购集合：排除 invisible 和 owned；attachment 为 Area、Init 时仅对应当前地点/世界线，缺省 attachment 是跨地点可用的普通强化，显式 global 由独立全局选择页处理。新右栏在原规则内增加当前范围已获显示，跨区已获普通强化仍可从完整管理入口查看；全局选取入口仍能看到原有全局集合。

`getEnhancementReveal` 的 purchaseable 仅代表已满足解锁，不能解释成余额充足；现有 `EnhancementService.purchaseEnhancement` 按存在、未拥有、可见、解锁条件、正式支付授权顺序提交。其价格基于 `resourceAccount → paymentRow → authorizePayment`，处理钱包归属、同账户合并、小数精度和实际支付；本轮需要一个复用同一报价路径的只读查询，不能在 UI 中另造价格计算。显示实际缺口而不把资金不足误写成未解锁。

| 实际内容 | 显示与操作 |
| --- | --- |
| 名称、状态、简要效果、费用 | 右栏紧凑列表。nameKnown、utilityKnown、conditionKnown 分别控制显示；仅已揭示或正式可购买后展示相应细节。 |
| 范围、逐项效果、条件、限制 | 点击右栏条目常驻展开，不占用聊天或设施详情；用 `describeAffectorPack` 和既有条件树，不只截取 `enhMultiplierLabel` 的首个倍率，不用原始 JSON 充当效果说明。 |
| 购买与实付款 | `data-purchase-enh` → `ctrl.commands.purchaseEnhancement`，保持 surface token/正式回执。显示实际扣款和失败原因；购买成功后保留当前阅读条目并变成已获状态，相关设施和资源同步刷新。 |
| 已购管理、不可撤回 | `data-open-enh-manager` → 原管理弹窗的 `data-remove-enh` → `commands.removeEnhancement`。已获完整列表，移除结果明确反馈；irreversible 不提供可点击移除。 |
| 全局选择 | `data-open-global-enh-select` → `openGlobalEnhancementSelect` → 原图谱选择页；购买/停用仍用原正式命令。返回当前 Play 后恢复标签、合法聚焦、滚动与聊天锚点；不在右栏复制全局图谱。 |

真实 Base 例子：财政系统升级（200 信用点，全局信用点产出 ×1.5；非 global attachment）、办公室动线优化（150 信用点，office 标签设施 ×1.25）、野外后勤协议（除了倍率还有外源停放功能），以及主厅专属夏莱夜间照明（240 信用点，购买后应用墨蓝主题，不可撤回）。它们验证成本、已知规则、跨区、功能注入及真实视觉影响。具体可见与购买资格由当前运行时决定。

## 悬停信息的去向

| 原显示点 | 新位置 | 保留的旧能力 |
| --- | --- | --- |
| `tooltip-detail-spot.ts` 的产出、成长、有效上限、获取条件、揭示与标签 | 专属设施详情；价格与关键收益的短摘要同时留在列表 | 未迁移的 Legacy 与其他工作区仍可读取原 Tooltip。 |
| `spot-growth-detail.ts` 的费用、缺口、估时、总产量与升级前后 | 详情中有语义分组，重用正式增长预览及格式化 | 不将 Tooltip 整块复制到弹窗。 |
| `tooltip-detail-enh.ts` 的作用域、倍率、挂载包、条件、叠加限制 | 强化条目的独立展开详情 | Legacy 强化卡继续可 Hover。 |
| 标签描述、图标用途等短信息 | 可读标签/简短提示；关键条件不只靠 title | 保留短提示和 Hover 不影响浏览流。 |

## 实现边界与验收

先接通右栏强化 tab、稳定选中与统一报价，再升级中栏大卡及详情。大卡与右栏使用相同实体查询和 focus 意图。Play 根、HUD、三栏、区域主图不随右栏标签或详情展开重新建立。真实旅行、颜色更新才进入已经建立的视觉转场逻辑。普通数字、付款结果、筛选和当前标签不发动整场涟漪。

验收入口为实际 `/game`：夏莱主厅聊天 → 区域 → 大卡/右栏进入同一详情 → 返回列表 → 切强化 → 查看并购买普通强化（包括不足）→ 管理/全局选择返回 → 旅行到资料室或空天台。辅以独立回归覆盖未知/过期选择、实际一次命令、等级上限、付款后描述与产出更新、共享图层独立画位、滚动及 Legacy 保留。此阶段尚未执行这些新增验收，第一组动效完成后实施。