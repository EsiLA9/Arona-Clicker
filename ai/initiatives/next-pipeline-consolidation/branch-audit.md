# Next 改造后，哪些页面还有东西值得做？

审查对象：本机单工作树 `main @ 1472010e`，0879–0887 均已提交，审计开始时 `git status --short` 无输出。本报告只作取舍，不实施任何修复或退役。这里的「完整」指一条操作能达到它向玩家或作者承诺的目的，不是指一定有 Next 外观。

## 建议负责人先决定的四件事

1. **先修有实际后果的入口。** Legacy 的“开始新游戏”与读档绕过 Next 那层确认（P15）；旧存档/记录页把不会切换的分类做成按钮（P16）。这两项比“尚未把某页换皮”优先级高。
2. **把角色管理和通讯录分清，而不是删掉一个。** 通讯录管找人、对话、摘要；选中学生进入的独立页管培养、突破、装备和配色。后者能真操作，Next 应首先承接这个已有目的页（P02），同时理顺 HUD「学生/其他玩法」在不同上下文的行为（P03、P05、P20）。
3. **删空入口，不删真实用途。** 故事目录已经能重读，独立“故事档案”只能显示一段尚未提供的说明；记录的“闲聊收集”能查池和次数，却不能重读（P01、P23）。建议先撤空壳入口；只有负责人决定做跨轮可搜索历史时再扩展。所谓“会话记录”实际是开发日志（P04），不要把两者合成又一个含糊的记录页。
4. **作者只保留一条正式写路。** 旧作者启动器仍显示多种现已退役的写入入口；高级工作文件已经接管正式写入。优先把人引到能保存的位置，保留仍有价值的只读图鉴，别把引擎直写重新放出来（E01–E03）。

### 取舍短名单

| 决策 | 候选 | 判定 |
| --- | --- | --- |
| 优先补齐 | P15、P16、P20、P22；随后 P02、P08、P17、P21 | 先管进度误操作、空点击和选中反馈，再迁完整服务、修字段或补回无法选择的数据 |
| 优先合并／退役 | P01、P03、P04、P05、E01–E02 | 先给剩余独立价值安排去处，再清理旧入口；特别是效果追踪不是背包使用说明 |
| 明确保留 | P02 的真实培养、P13、P14 的共享入口、P23 的合法只读路径、D01 的发布/开发分界 | 旧外观、条件禁用、未获学生隐藏、重读不发奖、故障回退并不等于未实现 |
| 证据不足，需产品决定 | P07、P10–P12、P18–P19；E03 | 有些是历史 UI 只有监听无按钮，有些只在自定义包、启动失败或特定资格下可到；没有把静态“未见”当作永不可达 |

## 入口覆盖：我们是怎么找到它们的

先从 [实际启动](../../../src/ui/main.ts)、[路由值](../../../src/ui/workspace/workspace-router.ts)、[Next 注册与 supports](../../../src/ui/workspace/game-page-renderers.ts)、[实际 Legacy 分发](../../../src/ui/workspace/workspace-renderer.ts)、独立星图和编辑器启动器向下走；再由按钮 `data-*`、渲染器和命令反查生产者/消费者。未注册不等于不能用。开发文档和测试只解释意图或做佐证，本轮隔离 Chrome 路线另列。

| 范围 | 对到的入口 / 正常输出 | 审计关键点 |
| --- | --- | --- |
| 启动、恢复、标题 | 正式 /game 的包恢复、采用、本机存档、首启与继续；独立的星图/init 和全局强化，进入前概览、取消/返回、停放与重启 | P18–P19。0887 真实拖拽后取消概览保留镜头；旧数据库拒绝不写原数据是保护 |
| 游戏首页/区域、HUD | game、area、contacts 共用 Area 实现，但 supports 区分私聊、tool tab 和界面归属；普通 Area 地图是独立有 sessionId 的 area-map，不等于 MapRun | P02–P07、P14、P17、P20。Spot 产出/点击、强化、正常移动、受限原因与 Tooltip 分开看 |
| 背包、商店、抽卡 | service:inventory，shop 和 gacha 会话、来源/池、数量、报价、回执、无资源/无池、回到来源；商店店主名与真实下单不同 | P07、P13；无购买能力或余额不足被禁用应保留；商店会话不等于全局招募 |
| 设置、记录、存档、包 | 五个 service 值全有 Next 注册。记录总览＋六个业务类别，贸易的四类实际为解锁、购物、招募、突破；有确认/取消、草稿撤销和持久修订 | P15–P16、P23；只读/无内容/无当前可用存档不是空壳，Next 的现有交易记录也不是完整历史账本 |
| 角色、私聊、主动和被动剧情 | contacts、character、story、剧情确认、重读、选项、阻挡、独立开场与资料卡；不同 run 的回执与角色归属分开验证 | P01–P04、P08、P10–P11、P20–P22。各分支看实际入口而不是只统计页名 |
| 弹窗、主题、图层 | 共用 Modal、Portal、Help、用户主题能力、编辑/预览回退、按 host 的图层顺序、主题与资源不就绪；原生过渡/fallback 和 CSS 命中 | P08–P09、P12、P17、P21；动态图片过期更新拒收与原生 API 不可用不是功能欠账 |
| 作者面（不计玩家页面） | story-editor、world-editor；基础 runtime 编辑器与高级工作文件、Story/Entry/World/高级目录和 Provider，三版本只读和文件归属，Codex、表单/诊断 | E 系列；查看得到数据与能保存到正式工程两回事 |
| 开发与混合入口 | 帧检查、dev deep link、独立区域演示、固定开发数据包、diagnostic root；工程外插件及未载入包不得武断判死 | D01；开发专属工具不计玩家覆盖，正式启动纳入的包仍会影响玩家 |
| 排除的范围 | `map-entry`、`map` 中 Gameplay B 专属图内回合/敌方手牌/遭遇算法；B 专用调试控制台与演示 | 普通 area-map、基础设施进入训练、作战/地图门槛、回程、共用渲染和作者类型仍审。独立 `operation` 不因名称直接排除 |

**路由统计不要混算。** WorkspaceRoute 有 **14 个 kind**：game、story-editor、world-editor、service、shop、gacha、character、contacts、story、area、area-map、map-entry、operation、map。service 展为五种后共 **18 个持名工作区键**；正式 Next registry 有 **12 个键**（五项 service 加 game/area/contacts/story/shop/gacha/area-map）。没有常规 Next 注册的六项是两个编辑器、character、operation、map-entry、map。独立选择器由宿主专门承接，星图/全局强化不是此分母中第 19/20 个工作区。一个键也可能因 supports、故障或玩家偏好使用 Legacy，这是设计行为，不能用 12/18 计算“做完比例”。

**分支枚举口径。** 用仓库 TypeScript AST 对 `src/ui/**/*.ts(x)`（含 src/ui/main.ts；不计 .d.ts、CSS 与资源）逐文件扫 switch、case、default、if、条件表达式、union 节点及至少两属性的变量对象字面量；再对行为型分支逐类追读。362 个源文件、46 个 switch / 269 个具名 case / 22 个 default、9,791 个 if、7,772 个三元、1,972 个 union 语法节点及 345 个这类对象表。后三项是检索线索，不是互异领域类型/注册数。主要 switch 分布：组件 9，Controller 2，开发 1，流 2，展示 9，Runtime Editor 13，Story Editor 4，Workspace 6。总数含 B 共享代码；排除的是其专属玩法判定，不是假装源文件未扫描。直接核过 action/kind/op/section、路由兜底、能力注册、DOM 属性生产和绑定、固定禁用/占位、条件及包数据。不是声称运行了数千个 if。源码引用行号以本次提交为准。

## 候选逐项判断

“证据”里的**实机**限定下文证据清单；**组件实测**是给当前正式函数隔离输入，**集成**指真实组件接通后自动测试，并非宣称浏览器逐场景实测。每行是一个待裁定目的或分支族；同类值已列同一行。

本表共有 **40 个审议单元**：其中 5 个以整页为主、35 个以具体交互/同源分支族为主。共涉及 27 项玩家侧、11 项作者侧、2 项开发侧。这不是“未完成页面数”；一个死按钮不会把整页判为未完成。

### 玩家入口与共享表现

#### P01 · 故事 → 故事档案（Next、Legacy）

[Next 目录与子页](../../../src/ui/components/story/next-story-workspace.ts#L58)；[旧页面](../../../src/ui/components/story/story-workspace.ts#L29)；`controller-actions-story.ts#bindStoryActions` 的 `data-story-archive`。两端能进入，但只有占位说明和返回。

**替代与差别：** 目录已按入口提供已读/已完成及可重读；记录→闲聊收集仅统计本轮池/简介，不等于跨轮故事档案。

**裁定建议：** 可达未完成。**先收起或并入目录**；若要跨轮、跨世界检索，应单独裁定其内容。删除整个记录分类会丢真实收集功能。　｜　证据：实机＋源码。

#### P02 · 通讯录 → 学生 → 角色详情 / Character（Next 退到 Legacy）

[Next 学生摘要](../../../src/ui/components/character/next-contacts-page.ts) → [查验已拥有差分并打开](../../../src/ui/controller/controller-actions-contacts.ts#L123) → `controller.ts#openCharacterWorkspace` → [独立页](../../../src/ui/components/character/character-workspace.ts)。实际有训练、突破、装备、色装和角色外观。

**替代与差别：** 通讯录摘要和记录→角色收藏均不写培养状态；旧 Contacts 和独立页共享真实培养组件。

**裁定建议：** 完整但未迁 Next。**优先让原有培养操作接入 Next 详情**；保留 Legacy，不能把摘要当替代。涉及付费/成长按钮，需验证取消及返回。　｜　证据：集成＋源码。

#### P03 · Next HUD → 学生 (`legacy-tool=character`)

[HUD](../../../src/ui/components/shared/next-game-hud.ts#L28) → [改右栏](../../../src/ui/controller/controller-actions-next-area.ts#L40) → [仅 spot/enh 被 Next 的 game 接纳](../../../src/ui/workspace/game-page-renderers.ts#L75)。结果是 Legacy 游戏的学生栏，没选角色时只有提示。

**替代与差别：** 另一条「通讯录→指定学生→详情」才有明确的角色对象；底层培养界面不是两份。

**裁定建议：** 已部分替代。建议 HUD 指向可选人的通讯录/详情，保留显式 Legacy 的真实入口。不应放弃已选择对象的返回位置。　｜　证据：集成＋源码。

#### P04 · Next 主聊天 → 会话记录 (`legacy-tool=log`，非隔离剧情)

[Area 标头](../../../src/ui/components/world/next-area-page.ts#L198) → [选中 centerTab=log](../../../src/ui/controller/controller-actions-next-area.ts#L40) → [renderLogContent](../../../src/ui/columns/chat-content.ts#L177)。实际读取最近 60 条开发运行日志，有事件源、帧、导出、清空。

**替代与差别：** 聊天记录在聊天流；主动剧情回读在故事目录，均不等于运行日志。

**裁定建议：** 可达而名称与结果不符。**改名运行日志并移到设置/诊断，或接到真正的聊天历史**。不能假装已实现独立聊天档案。　｜　证据：源码＋集成。

#### P05 · Next HUD → 其他玩法 (`legacy-tool=other`)

[入口](../../../src/ui/components/shared/next-game-hud.ts#L28) → `rightTab='other'` → [renderInventoryEffectsContent](../../../src/ui/columns/inventory-effects.ts#L6)。展示简易背包、物品使用、到完整背包的入口，以及运行中生效的 Affector 来源/条件。

**替代与差别：** Next 背包已有筛选、使用及所选物品的 useEffects；并未替代「当前实际生效的效果」。

**裁定建议：** 部分重复。**先迁实时效果追踪，再收束旧背包**。该栏不是 Gameplay B，不能仅根据“其他玩法”删除。　｜　证据：源码。

#### P06 · Legacy 区域 → AreaHero 右栏

[区导航](../../../src/ui/columns/area-navigation.ts#L41) → `controller-actions-inventory.ts` 区域入口 → [createAreaWorkspaceFrame](../../../src/ui/components/world/area-workspace.ts#L46)。左/中运营与剧情入口仍有效，右栏固定写「区域详情将在此逐步设计」。

**替代与差别：** Next 的同一区有真实设施卡、Spot 详情；不是整个旧 Area 没用。

**裁定建议：** 可达占位。Legacy 保留简化详情，或复用可读事实；不重建另一套卡片和命令。　｜　证据：源码。

#### P07 · Legacy 普通招募 与 Spot 限定池

[Next 常规招募按钮](../../../src/ui/components/shared/next-game-hud.ts#L28)；`controller-actions-gacha.ts`、[Spot 功能](../../../src/ui/components/shared/production.ts)。常规 #open-gacha 在 Next HUD 有生产者；Legacy 有老弹窗和处理程序，不能仅因它们存在就说 Legacy 有普通入口。

**替代与差别：** 设施入口带 `via:spot`，走设施池范围，并非任意普通池的等价入口。

**裁定建议：** 疑似入口断层。先决定 Legacy 是否应提供普通招募；若应提供就恢复单入口，若不需要则审旧弹窗消费者。不要删抽卡引擎或设施池。　｜　证据：源码；不同数据包待确认。

#### P08 · 剧情确认 → 首次奖励摘要 `grantCharacter` / 未列出的奖励种类

[rewardLines](../../../src/ui/components/story/story-gate.ts#L26) 用 `String(effect.value)` 找角色；[结算规则](../../../src/arona-clicker/services/story/completion-effect-plan.ts#L24) 使用 `effect.target` 指向差分。隔离调用真实渲染函数，合法目标和值 0 得到「获得学生 0」。`default` 对未列出的 effect 不给 chip。

**替代与差别：** [已有奖励描述](../../../src/engine/effect/affector-text.ts#L125) 会读 target；复用玩家可披露的名称即可，不能原样枚举所有隐藏 Flag 与演出中间效果。

**裁定建议：** 可复现的展示错误。**修角色引用键、确定哪些可见奖励需要摘要**，不改发奖机制。本次未在 Base 里找到同配置的自然对话。　｜　证据：组件实测＋源码。

#### P09 · 地图/强化/剧情条件提示 `hasAreaMap`

[条件合同](../../../src/engine/types/expression.ts#L51) 声明此值；[describeConditionLeaf](../../../src/ui/presentation/condition-presentation.ts#L66) 无对应 case，退到通用文本。组件实测 `hasAreaMap base:areamap:city ＝ 1`。正式地图详情和解锁提示均调用这个展示器。

**替代与差别：** 其他 has 类谓词已有面向玩家的表达；条件实际求值未因此出错。

**裁定建议：** 部分实现。建议展示「已收录 ×× 地图」，无名称时才退到 ID。正式包里触发频度未实测。　｜　证据：组件实测＋源码。

#### P10 · 通讯录旧已读按钮 `data-mark-read`

[bindContactsActions](../../../src/ui/controller/controller-actions-contacts.ts#L159) 仍监听；正式 src 全文无对应按钮生产者，活徽标由 `controller.ts` 的 getUnread/readyStepCount 驱动。

**替代与差别：** 标记已读命令与“尚可送达的私聊步骤数”语义不同。

**裁定建议：** 疑似不可达。优先清掉多余 UI 监听；不联动删游戏命令、已读数据或通知服务，先核外部扩展。　｜　证据：静态/动态插件未知。

#### P11 · 独立触发闲聊按钮 `data-trigger-passive-story`

[bindStoryActions](../../../src/ui/controller/controller-actions-story.ts#L251) 有接收而仓库正式模板无生产者。普通聊天实际由发送/Click 路径触发，未满足条件会给反馈。

**替代与差别：** 正式 Click 能继续闲聊；移除旧监听不意味着移除被动剧情。

**裁定建议：** 疑似不可达。与 P10 相同的清理原则，分别核消费再删。　｜　证据：静态/动态插件未知。

#### P12 · 旧主题浮窗「全局层优先级拖排」

[renderLayerOrderSection](../../../src/ui/components/shared/header.ts#L93) 是未见调用的文件私有函数，仍生成 `data-theme-layer-order-*`；存储命令与 ThemeRuntime 上仍见旧名。

**替代与差别：** 当前**每个宿主**的多图层次序与这里的全局玩家/区域/世界/学生优先级是两件事；不能删前者。

**裁定建议：** 疑似被替代。先裁定旧优先级的内容包/存档消费者；若确认不需要，先退孤立 UI 生产者，再分开看存储。　｜　证据：静态；外包未知。

#### P13 · 商店身份区／店长聊天预留

[Next 商店 renderHero](../../../src/ui/components/inventory/next-shop-page.ts#L98) 只给身份与地点；正式商品、购买和结算走自己的路径。[商店任务原裁定](../next-shop/README.md) 明确此次不开发聊天。

**替代与差别：** 暂无店长聊天替代，亦无向玩家承诺可用的聊天按钮。

**裁定建议：** 刻意保留。没有真实玩法需求之前，不为占位新增空会话服务。　｜　证据：源码＋设计。

#### P14 · 普通设施跨入演练／Operation 与 MapRun

[共享 renderSpotServiceActions](../../../src/ui/components/shared/production.ts#L46) → `data-open-variant-training` / [renderOperationSpotFunctions](../../../src/ui/components/operation/operation-entry.ts#L7)；Base 定义转译演练场，独立 `operationEntry` 可由包声明。进入、退出、合法性及错误反馈是普通设施职责。

**替代与差别：** 真正 MapRun/Gameplay B 局内战斗排除；独立 OperationRun 有自己的入口、归属和结果，不能因为没登记 Next 就直接删。

**裁定建议：** 保留共同入口与域间边界；旧 Operation 内容是否有独立玩家/作者需求另行盘点，不推断所有外部包为空。　｜　证据：源码；外部内容未知。

#### P15 · Legacy 设置→存读档：读取并替换 / 开始新游戏

[旧存档主栏](../../../src/ui/components/shared/service-workspace.ts#L151) 挂 #load-game/#new-game；[读档绑定](../../../src/ui/controller/controller-save.ts#L96) 和[重开绑定](../../../src/ui/controller/controller-actions-topbar.ts#L153) 直接调用 restore/reset，没有确认选定的持久修订。`ui-host-lifetime.test.ts` 点一次即断言重置调用。

**替代与差别：** Next 确认会展示对象、检查当前修订并可取消，见 [next-saves-actions.ts](../../../src/ui/controller/next-saves-actions.ts#L73)。大厅未开局时的读取不是替换游戏中的进度。

**裁定建议：** **最高优先。** 将旧页的破坏性操作接同一确认；不要改大厅继续游戏，也不要另加持久化机制。否则从 Legacy 可能一击丢失当前进度。　｜　证据：隔离 Chrome、源码与回归。

#### P16 · Legacy 存档/记录左栏的 12 个分类按钮

[renderNavigation](../../../src/ui/components/shared/service-workspace.ts#L32)：存档 5 项、记录 7 项使用数字 id；只有 `datapack` 分支输出动作属性。首项固定显示当前，另 10 项可点但没有切换。

**替代与差别：** Next 存档有真正的操作与检查；Next 记录有总览＋成就、闲聊、色组、色装、角色、交易六分类。不是“标签、数据包贡献、导入/导出”的原样替身。

**裁定建议：** **优先收束假入口**。给有用功能链接，没承诺的类别去掉，不为旧标签硬造 12 个页。旧页图鉴弹窗按钮是真的。　｜　证据：隔离 Chrome 与源码。

#### P17 · AreaHero 选择本区域的表现外观

[Legacy 区域导航](../../../src/ui/columns/area-navigation.ts#L47) 在已知用途且非重读时显示 `renderEntityPresentationOptions('area',id)`；[Next Area 左/中栏](../../../src/ui/components/world/next-area-page.ts#L54) 消费结果但未给 Area 同类选择器，设施和强化有自己的选择器。

**替代与差别：** 设置里的全局选色不会写当前 Area 的表现。已有真实命令、资源和局部主题，没必要再建一套。

**裁定建议：** 部分实现。对声明多个可选外观的数据包优先补到区域详情，保持未揭示与重读限制。需在拥有多选项的正式包配置复验。　｜　证据：源码。

#### P18 · 可声明任意 graphCapability，但不能显示任意星图子图

[子图定义及目标查询](../../../src/ui/components/navigation/selector-graph.ts#L144) 正式注册 `base:graph:foundation`；未知 graph 或无目标节点时跳过。声明端 `affector-pack.ts#graphCapability` 可以给自定义 ID。

**替代与差别：** 根图已按公开 Init/Enh 数据生成；不是整个星图硬编码。主图回退能保证不白屏，不能展示这个作者的子图。

**裁定建议：** 能力边界/需裁定。只在确定数据包可作者建子图时开放元数据和布局，不能为了形式任意包装图算法。不删除 Foundation。　｜　证据：源码；未发现正常 Base 缺图。

#### P19 · 启动遇当前已采用内容不可恢复，启动壳只有重试

[main.ts#boot](../../../src/ui/main.ts#L299) 错误退出；[bootAdoptedSession](../../../src/arona-clicker/runtime/runtime.ts#L490) 保留失败原件，现行格式/组合校验失败可持续拒绝。在进入正式设置前无法从 UI 更换恢复源。

**替代与差别：** 上一代格式放弃兼容与「当前格式坏了」不同。游戏内存档管理无法从失败启动页进入。

**裁定建议：** 高影响低频。建议先保留/导出诊断和原数据，再由人明确选择从干净组合启动；禁止静默删档。当前损坏内容未在用户库注入。　｜　证据：静态故障路径，频率未知。

#### P20 · 通讯录内 HUD 的学生/其他玩法

[renderNextAreaPage](../../../src/ui/components/world/next-area-page.ts#L237) 在 contacts 共用 HUD；[对应点击](../../../src/ui/controller/controller-actions-next-area.ts#L40) 只有 area 会退出，contacts 只改 rightTab，仍满足 contacts 的 supports。通讯录局部绘制不消费该右栏值。

**替代与差别：** 从普通 Area 点击会去对应 Legacy 工具；同一按钮在通讯录不产生等价导航。

**裁定建议：** 高价值小修。制定目标导航或在不适用语境不放这个按钮。不要让所有私聊切换都退到 Legacy。　｜　证据：真实控制链；未另跑这个点击。

#### P21 · 角色羁绊邀请的心标与奖励语义

[renderStoryGate](../../../src/ui/components/story/story-gate.ts#L69) 把 `owned.level` 写作好感等级；Next 摘要把培养等级和好感分开。奖励始终从 first 读，即使在重读或完成后再进。

**替代与差别：** 正式结算和重读不改历史由引擎掌握；显示首次奖励不能当成重放也会发。

**裁定建议：** 部分实现。用好感事实；重读标注“不再发奖”或不展示首次奖励，保护演出变体。P08 的「学生 0」是另一个不同的映射错误。　｜　证据：源码；未专测不同双等级/有首次奖励的包。

#### P22 · 故事目录中切换条目时：右侧已换，中间选中视觉可能没换

[处理器](../../../src/ui/controller/controller-actions-story.ts#L211) 改 aria-pressed，仅更新右栏；[entryRow](../../../src/ui/components/story/next-story-workspace.ts) 初建使用 `.is-selected`，而[选中色 CSS](../../../src/ui/css/next-story-workspace.css#L13) 读 class，不读 aria-pressed。

**替代与差别：** 已有明确选中值，样式用同一事实即可，不需要重画整棵目录。

**裁定建议：** 可达的局部不一致。优先把 aria-pressed 与可见状态对齐，并测保留节点前后的实际计算样式。　｜　证据：源码；未另作像素验收。

#### P23 · Legacy 记录→老图鉴弹窗、通讯录→全局外观快捷入口

[旧记录入口](../../../src/ui/components/shared/service-workspace.ts#L224) 实际能开四分类只读图鉴；通讯录主题入口复用真实主题设置。Next 有更完整记录页，设置有全局外观。

**替代与差别：** 旧弹窗在 Legacy 是真消费者；角色个人配色与全局主题也不等价。

**裁定建议：** 刻意保留／重叠。可共享读模型与缩短入口，不能只凭存在两个外壳删掉旧用户路径。　｜　证据：源码＋Next 已验。

#### P24 · 背包/物品 Tooltip 显示参考售价，但无出售命令

[ItemDef.sellPrice](../../../src/data-services/contracts/item.ts#L20) → [Next 背包详情](../../../src/ui/components/inventory/next-inventory-page.ts#L84) 或[老 Tooltip](../../../src/ui/components/tooltip/tooltip-detail-item.ts#L34)。定义提供数值时会显示，现行正式生产查询/命令未找到物品回售链。

**替代与差别：** 商店的买入价格与库存物品回售不是同一服务。

**裁定建议：** 预留/决定价值。首选明确“参考价／不可出售”或隐藏空字段，不为显示数字另造回购经济。无实际采用该字段的 Base 声明证据。　｜　证据：静态，外包未知。

#### P25 · 正式帮助弹窗仍显示开发者模版说明

[bindTopBarActions](../../../src/ui/controller/controller-actions-topbar.ts#L142) 的帮助按钮打开真实 modal，但文本有“本弹窗为通用弹窗母版的示例用法”/hover 操作提示。

**替代与差别：** 两种 UI 都应解释今天能点击什么；保存或编辑帮助不等价于这个通用提示。

**裁定建议：** 优先级低但改动小。改帮助正文而不是替换正常 modal。　｜　证据：源码。

#### P26 · 强化管理器内的表现方案选择

[openEnhancementManager](../../../src/ui/controller/controller-modals.ts#L166) 把面板放在 body 下，模板内 [renderEnhancementManager](../../../src/ui/controller/controller-modals.ts#L131) 会生成可用方案的 `data-entity-presentation-select`；此弹窗单独绑定移除操作，外层表现选择事件绑在游戏根/页面区域。拥有带多种外观的强化时会出现按钮却没有对应的选择命令。

**替代与差别：** Next 强化详情中的选择器有真正绑定，但只覆盖当前范围；管理器能列出别处已获得的强化，不是完全重复。

**裁定建议：** 部分实现。复用相同选择处理与弹窗自己的释放，不独建新命令。要用含实际候选的包验收。　｜　证据：源码，未实机导入多外观样例。

#### P27 · 大厅／未进世界时的背包入口

星图根部及 Legacy 顶栏看场景隐藏背包，Next 从大厅先进设置/存档/记录等服务会使用默认 HUD，其中仍可能出现背包；`controller.ts#openNextSystemService` 接受合法服务页来源。

**替代与差别：** Global 物品在未进入世界时也可能值得只读查看；不能仅由按钮可见性不一推断越权或缺页。

**裁定建议：** 证据不足，先决定大厅是否允许查全局库存并统一入口。不要一概禁用背包。　｜　证据：静态；产品边界未知。

### 作者工作区（不计玩家页面）

#### E01 · Legacy Runtime Editor 启动器 → 创建及旧声明表单（作者）

[旧 launcher](../../../src/ui/runtime-editor/launcher.ts#L13)、[actions 分发](../../../src/ui/runtime-editor/actions.ts#L910)；正式启动 [main.ts](../../../src/ui/main.ts#L147) 退役旧作者写路径。旧表单对归工作副本的文件会引导打开工作文件，但仍列多个旧动作。

**替代与差别：** [openPackRecordEditor](../../../src/ui/controller/controller.ts#L1921) 及 World/Story 工作台才是今天的写入链；旧 runtime-codex 仍有真实独立只读作用。

**裁定建议：** 已替代写路径、未完全清掉入口。**先分流只读图鉴与作者动作**，移除/重定向有替代的旧入口，不重新开放直接写运行时。　｜　证据：源码，分窗口权限与自定义宿主需复核。

#### E02 · 老作者设施表单新增 clickYield

[旧 collection-prototypes 的 readItem](../../../src/ui/runtime-editor/collection-prototypes.ts#L197) 展示 clickYield，却只对 flow/linearYield 读取资源与数量；[写入策略](../../../src/data-services/authoring/content-policy-dsl.ts#L158) 会拒缺字段。

**替代与差别：** 高级编辑器 [working-spot-functions](../../../src/ui/runtime-editor/working-spot-functions.ts#L43) 正常读写。

**裁定建议：** 优先随 E01 收束旧入口；不应把已退役样本误作玩家 Click 或经济引擎损坏。　｜　证据：源码。

#### E03 · 高级设施编辑器 → 新增 `variantTrainingEntry`

[既有功能的表单](../../../src/ui/runtime-editor/working-spot-functions.ts#L105) 过滤可新增类型；Base 的设施及生产按钮实际消费这个类型。

**替代与差别：** 原有声明保留，仍可从源文件编写；与 B 独占 mapEntry 不同，公共入口有独立作者价值。

**裁定建议：** 部分作者能力。按今后是否保留转译演练决定开放这个低成本模板，不能为迁 UI 重新写演练。　｜　证据：源码。

#### E04 · 通用实体工作台的字段/数组编辑

[Entity Workbench](../../../src/ui/workspace/entity-workbench.ts#L140) → [entity-document](../../../src/ui/workspace/entity-document.ts#L176)。角色、商店、物品、资源等按已有字段出表单，只显示对象已有属性；非空数组拆成固定条数输入，没有常规增/删/重排，新建入口主要在经济 items。

**替代与差别：** 源文件可手写完整；不是一块空页，已有值能改。

**裁定建议：** 部分实现。优先按高频数据（商店/招募/资源/角色）补“新增可选字段、增删列表项”，不建万能表单。要维持未知字段、版本和存档语义。　｜　证据：源码。

#### E05 · 作者设置 `extras` 的深层跳转

[settingsTool](../../../src/ui/workspace/entity-settings.ts#L105) 支持打开配置并用 JSON 修改；[Controller](../../../src/ui/controller/controller.ts#L2916) 的直接声明入口只专门接受部分 config，通用 documentFields 无 extras。

**替代与差别：** 从设置列表能编辑，不等于所有引用/文件成员跳转都能打开；确实能产出 extras bookmark 的数据尚未证实。

**裁定建议：** 证据不足。若有真实深链消费，就让它复用设置逻辑，否则收束无效分路。不作为整个编辑器不可用。　｜　证据：静态，真实书签来源未知。

#### E06 · 剧情节点合同残留 `moveToCharaspace.thinking`

[story-node](../../../src/data-services/contracts/story-node.ts#L146) 声明可选值；现代属性页不提供，投影仅接受角色 key，[执行器](../../../src/arona-clicker/services/story/story-node-player.ts#L526) 当场切换；未见该节点字段消费者。

**替代与差别：** 真正的 Talklet 节奏 thinking 是另一字段、有效。

**裁定建议：** 疑似退役且低价值。先核对外部包和当前 Schema 再去掉过时字段，或明确是否真要该节点延时；不要删正常演出节奏。　｜　证据：源码。

#### E07 · 作者创建故事时无旧 `kizunaCard` 类型

[作者属性](../../../src/ui/story-editor/property-fields.ts#L452) 不在新建选项里；[声明投影](../../../src/data-services/authoring/story-definition-projection.ts#L751) 仍接受旧节点，剧情服务仍消费并继续。

**替代与差别：** 新建入口使用 entryCard.continuation；历史声明的合法羁绊不是没有实现。

**裁定建议：** 刻意保留。若不再需要兼容，先单独裁定作者输入格式；不删除玩家的羁绊功能。　｜　证据：源码＋前序实机。

#### E08 · Story 旧「保存草稿／保存到编辑态包／运行内容」

[旧视图](../../../src/ui/story-editor/view.ts#L409) 在文件工作源里按只读/条件关闭旧动作；当前 [controller](../../../src/ui/controller/controller.ts#L1482) 走工作文件保存链。

**替代与差别：** 已有 saveWorkingDocument 和试播，不能把旧按钮的禁用解释为不可保存，也不能把试播删除。

**裁定建议：** 已替代。按作者来源收束文案、默认入口，确认非文件会话还需哪些后再退旧分支。　｜　证据：源码。

#### E09 · World 浏览器没有任何 Init 可选时

[openWorldBrowser](../../../src/ui/controller/controller.ts#L4316) → [world-browser-provider](../../../src/ui/runtime-editor/world-browser-provider.ts#L135) 以现有 Init 打开；没有这些定义时可能无动作。

**替代与差别：** 正常 Base 有 Init，空档是否允许需与作者项目创建规则核实；合法空态可提供新建/挑选。

**裁定建议：** 证据不足。先造一个合法空工程验证，不为被 schema 排除的状态加空页面。　｜　证据：静态。

#### E10 · 旧定义描述/诊断文件与旧导出入口

`runtime-editor/definition-descriptor.ts`、`definition-diagnostics.ts` 及旧 barrel 未见正式内部调用；新作者核查由 [author-diagnostic-review](../../../src/ui/workspace/author-diagnostic-review.ts) 等承接。

**替代与差别：** 不同于 editor-static-directory：后者仍受专项测试和 Gallery 原型构建使用，不能按无 src import 一律删。

**裁定建议：** 疑似无消费者。先确认外部插件导入约定，再有选择清理旧诊断实现；不据此删原型。　｜　证据：静态；仓外引用未知。

#### E11 · Runtime Codex 的运行时图鉴

[旧 Runtime Editor](../../../src/ui/runtime-editor/view.ts#L398) 有合法只读入口；[renderDefinitionInspector](../../../src/ui/runtime-editor/codex-details/render.ts#L521) 提供概述/关系/原始字段，某些关系未识别时明确提示覆盖限制。

**替代与差别：** 作者文件的诊断不等于当前实际加载 Registry；Codex 和 E01 的旧写表单不能一起删除。Next 侧直达入口较弱。

**裁定建议：** 保留可读能力。按真实需要补关系规则或把入口安在高级工具内，而非重做一个只读浏览器。　｜　证据：源码。

### 开发与启动边界

#### D01 · 开发页、区域地图演示、帧检查和固定开发数据包

[main.ts](../../../src/ui/main.ts#L76) 的 areaMapDemo、[dev-navigation](../../../src/ui/development/dev-navigation.ts#L39) 和 devPage/deep link 有 DEV 限制；正式启动另走 [development-datapack-loader](../../../src/ui/development/development-datapack-loader.ts#L5) 和 main.ts:170–195。

**替代与差别：** 诊断入口 `src/main.ts` 单独建临时 runtime，不等于 /game。固定开发包是正式包库的一类记录，不等于 DEV 工具。

**裁定建议：** 明确保留，拆开统计；是否让正式包分发携带样例属发行决策。本次未另做生产构建。　｜　证据：源码＋开发环境实机。

#### D02 · 开发 deep link 的类型/布局限制

[dev-navigation](../../../src/ui/development/dev-navigation.ts#L9) 接受 Story、Entry、Init、Area、Spot 与 runtime tab；mode/view override 明确拒绝。作者仍可从工作台切其他类型。

**替代与差别：** 跨类型自动化可以后续扩展；拒绝无约定的布局 override 不意味着产品页面缺失。

**裁定建议：** 刻意保留。除非确有自动化工作流，暂不增加入口 API。　｜　证据：源码。

## 哪些看似没做，其实应该保留

- **没有资格不等于假按钮。** 角色培养的 `no-curve/at-max/insufficient-shards` 分别表示该差分不支持突破、等级已满、碎片不足。进区“尚未开放”和受限图节点不可选择是游戏信息揭示机制。交易失败、读档不适配、只读预览不能应用都需要让人知道原因。
- **未知值并非一概欠 case。** 交易记录展示对当前四个 display.kind 都有文案；设置 appearance/help 以外默认落首页；路由未知 service 回 game；开发帧检查区分 14 种证据步骤。Tooltip 遇不再存在的实体不显示详情，是保护。相比之下 P09 是合同里已有的值却露出内部表达，应另算。
- **不要跟着旧注释判。** Contacts 说 getUnread “预留”，当前 Controller 实际提供 readyStepCount。已获得差分才能透露的头像、读取过期内容保留原 ID、故事回放不再发奖，并不意味着没有实现。
- **角色工作区本身不能因 Next 缺注册被删。** 局部 `conversationVariantId=null` 的空说明在正常按差分进页时很少会到，但这只是守护状态。记录→收藏是跨轮统计，育成是对当前持有角色发命令。
- **显式降级和历史死入口分开。** 无 API/减少动态效果时原生涟漪回退；图片等待、超时或失效不占住游戏。旧工作文件只读/缺编辑权限不应重新写运行实例。它们与 P10/P11 的孤立事件处理器不是一类。

## 复验材料与仍未证明的事

1. **故事档案和记录的实际差异**：`.test-artifacts/game-branch-audit.json` 与 `game-branch-audit-01…04-*.png`。隔离 /game → 菜单 → 故事目录 → 故事档案，实际提示独立档案尚未提供，可返回；图鉴与统计 → 闲聊收集 → 设备简报，右侧显示池/说明/当前轮次收集次数，没有播放按钮。真正的剧情目录重读另见 `game-story-0887-final.json`。
2. **角色并非死路**：`.test-artifacts/game-render-management-0888-char-audit.json`。隔离数据免费招募 → 通讯录选 Serika → 资料 → 实际挂载 Legacy 角色工作区 → 返回仍为 Next 通讯录和同一名学生。角色培养的每个付款按钮未在此审计逐一点。
3. **与整机测试分开的组件反例**：把 `grantCharacter(target='audit:variant:hero',value=0)` 交给真实 `renderStoryGate`，其奖励为「获得学生 0」；把 `hasAreaMap(key='base:areamap:city', comparator='==', value=1)` 交给真实 `describeConditionLeaf`，得到 `hasAreaMap base:areamap:city ＝ 1`。两次均为隔离输入、当前源码的内存编译，不是修改 Base 内容或玩家存档，也不是引擎没有执行奖励/判断的证明。
4. **旧存档的关键反例**：`.test-artifacts/game-legacy-save-audit.json` 与同名前缀 01–08 PNG。只在一次性隔离浏览器建立测试档：Legacy 存档 r2、8 帧 → 仅点一次“开始新游戏” → r3、0 帧大厅，原世界轮次为空。浏览器 dialog 和游戏 modal 两种计数均为 0。旧记录的“故事/学生”与旧存档的“本地存档/自动保存”四个按钮实点后，所有 aria-current 及中/右栏标题都没变。未实点普通 Legacy 读档覆盖，判断来自调用链。
另外两个作者面反例同样走正式函数：旧 clickYield 表单给定 resource/amount 后，readItem 只留下 id/kind，validateFunctionalityList 真实返回 `functionalities[0].resource` 缺失；把 `thinking:0.8` 给 moveToCharaspace 节点，projectStoryDefinition 真实拒绝 `nodes[0].thinking: 未知字段`。

5. **治理前序的交叉证据**：0879–0887 的游戏/系统服务/星图/故事/过渡/资源实测全部链接在[0887 记录](../../plan/task-0887-next-pipeline-proof.md)。旧 `game-render-management` 验证脚本一条断言仍把 Area→Records→返回预期写成 game；新版裁定和本次实点为 Area、保留位置，这属于**旧验收脚本期望待同步**，不是玩家回错页面。
6. **限制**：隔离浏览器使用本机开发服务的正式 /game，不在真实玩家库里试破坏性操作；外部 MOD、自定义宿主、被移除的包和所有旧存档都不能凭默认内容穷尽。未新建生产构建，也没声明已做长程内存审计。疑似无消费者的 UI 监听、外部数据包的缺省字段、完全损坏时的恢复均由负责人先裁定。只写本报告、任务记录及索引，未据此删除或改动产品。

## 附：46 个 switch 的复核定位

以下不是 46 个缺陷，而是核对入口完整性的目录。像头像花纹、颜色值和纯计算不逐 branch 立项；玩法 B 专用 UI 的动作理由只记边界。多数假按钮实际藏在 DOM 属性／事件分发（P16），只数 switch 会漏报。

| 归属 | switch 文件:行、判别字段（按同名文件的目录区分） |
| --- | --- |
| 组件（9） | [enhancements.ts:37](../../../src/ui/components/inventory/enhancements.ts#L37) `att.kind`；[map-workspace.ts:630](../../../src/ui/components/map/map-workspace.ts#L630) `reason`；[operation-workspace.ts:66](../../../src/ui/components/operation/operation-workspace.ts#L66) `reasonId`；[next-settings-page.ts:45](../../../src/ui/components/settings/next-settings-page.ts#L45) `section(state)`；[next-records-page.ts:45](../../../src/ui/components/shared/next-records-page.ts#L45) `d.kind`；[story-gate.ts:30](../../../src/ui/components/story/story-gate.ts#L30) `effect.op`；[story.ts:625](../../../src/ui/components/story/story.ts#L625) `entry.kind`；[tooltip.ts:42](../../../src/ui/components/tooltip/tooltip.ts#L42) `kind`；[next-area-model.ts:43](../../../src/ui/components/world/next-area-model.ts#L43) `reason` |
| 控制器（2） | [controller-modals.ts:361](../../../src/ui/controller/controller-modals.ts#L361) `key`；[next-saves-actions.ts:102](../../../src/ui/controller/next-saves-actions.ts#L102) `target.dataset.savesAction` |
| 开发（1） | [frame-inspector.ts:17](../../../src/ui/development/frame-inspector.ts#L17) `step.kind` |
| 流（2） | [map-flow-model.ts:445](../../../src/ui/flow/map-flow-model.ts#L445) `reason`；[map-flow-model.ts:617](../../../src/ui/flow/map-flow-model.ts#L617) `reason` |
| 表现（9） | [avatar-renderer.ts:4](../../../src/ui/presentation/avatar-renderer.ts#L4) `pattern`；[avatar-renderer.ts:38](../../../src/ui/presentation/avatar-renderer.ts#L38) `pattern`；[condition-presentation.ts:70](../../../src/ui/presentation/condition-presentation.ts#L70) `condition.target`；[next-render-plan.ts:259](../../../src/ui/presentation/next-render-plan.ts#L259) `a.kind`；[next-render-plan.ts:272](../../../src/ui/presentation/next-render-plan.ts#L272) `a.kind`；[next-surfaces.ts:100](../../../src/ui/presentation/next-surfaces.ts#L100) `p.kind`；[operation-card-relation.ts:23](../../../src/ui/presentation/operation-card-relation.ts#L23) `port`；[operation-card-relation.ts:71](../../../src/ui/presentation/operation-card-relation.ts#L71) `port`；[presentation-service.ts:321](../../../src/ui/presentation/presentation-service.ts#L321) `component.anchor` |
| Runtime Editor（13） | [state.ts:48](../../../src/ui/runtime-editor/codex/state.ts#L48) `action.type`；[collection-prototypes.ts:83](../../../src/ui/runtime-editor/collection-prototypes.ts#L83) `kind`；[collection-prototypes.ts:161](../../../src/ui/runtime-editor/collection-prototypes.ts#L161) `item.kind`；[condition-target-editors.ts:140](../../../src/ui/runtime-editor/condition-target-editors.ts#L140) `target`；[condition-target-editors.ts:152](../../../src/ui/runtime-editor/condition-target-editors.ts#L152) `target`；[definition-diagnostics.ts:305](../../../src/ui/runtime-editor/definition-diagnostics.ts#L305) `typeof value`；[form.ts:77](../../../src/ui/runtime-editor/form.ts#L77) `field.kind`；[reference-options.ts:33](../../../src/ui/runtime-editor/reference-options.ts#L33) `kind`；[state.ts:262](../../../src/ui/runtime-editor/state.ts#L262) `kind`；[state.ts:272](../../../src/ui/runtime-editor/state.ts#L272) `kind`；[state.ts:282](../../../src/ui/runtime-editor/state.ts#L282) `kind`；[view.ts:987](../../../src/ui/runtime-editor/view.ts#L987) `extension.editor`；[view.ts:1006](../../../src/ui/runtime-editor/view.ts#L1006) `editor.browserFilter` |
| Story Editor（4） | [property-options.ts:62](../../../src/ui/story-editor/property-options.ts#L62) `kind`；[view.ts:89](../../../src/ui/story-editor/view.ts#L89) `effect.op`；[view.ts:139](../../../src/ui/story-editor/view.ts#L139) `action.kind`；[working-entry-outcomes.ts:20](../../../src/ui/story-editor/working-entry-outcomes.ts#L20) `field` |
| 工作区（6） | [author-diagnostic-review.ts:27](../../../src/ui/workspace/author-diagnostic-review.ts#L27) `issue.reference.status`；[author-view-save.ts:169](../../../src/ui/workspace/author-view-save.ts#L169) `state.kind`；[editor-workspace-appearance.ts:135](../../../src/ui/workspace/editor-workspace-appearance.ts#L135) `intent.kind`；[editor-workspace.ts:569](../../../src/ui/workspace/editor-workspace.ts#L569) `stage`；[story-search.ts:45](../../../src/ui/workspace/story-search.ts#L45) `input.kind`；[workspace-router.ts:50](../../../src/ui/workspace/workspace-router.ts#L50) `service` |

补充：旧 Legacy 存档/记录侧栏的具体值见 P16；数据包的 classic/development 切换有真实分派。作者面从 Provider、表单字段、基于 choice/options 的事件与文件 deep link 交叉复查。目录弹层有些适配器里的 select 回调看似空，但真正的节点 choose/open 仍在目录桥层执行；不能把局部空回调计作功能缺口。绩效、形式上的 case 完备与可使用性分别判断。
