# Task 0823 · 由组件声明涟漪绘制部位

状态：待验收

## 1. 任务目标与范围

让组件以少量语义声明决定是否需要独立的浏览器转场快照，避免动画管理器枚举业务类名。先完成身份和参与判断，原生切换由 0827 落地。

必读 [[ai/initiatives/next-render-management/native-ripple|原生转场共同规格]]。

## 2. 当前实现

核对隔离前后的 next-play-motion.ts、next-area-page.css、HUD、Area、强化、通讯录与消息模板。旧 plate/art/mask 只描述装饰，不能代表完整卡片。旧声明成果按可用部分吸收，保留隔离备份。

## 3. 目标设计

按共同规格第 2、4 节确定默认根快照、独立小件和真正保留项。完整外层含文字、图标与动作，嵌套只选一层；部分裁切、无稳定键或超预算回归根。未命名元素自然进入根画面。

## 4. 施工方案

核对已有身份，优先 data-ui-key、会话与消息键、部位及实体归属。实现可测试的筛选与新旧配对，提供普通卡片接入示例。不得恢复手工描画或要求临时再建一套背景捕获器。

## 5. 依赖与施工边界

核对 0821、0822 的实际检查点。隔离补丁不得整包覆盖当前工作树或任务文件。允许与 0827 一起完成浏览器验收。

## 6. 验收标准

未知业务类名的整卡可独立参加，卡内按钮、文字与 SVG 不会重复命名。同 Spot 多部位不冲突，滚动边界安全，无旧名称残留。

## 7. 工作项

- [x] 清点隔离成果和已有身份
- [x] 完成完整组件筛选与配对
- [x] 提供示例与针对性回归

## 8. 施工记录

2026-12-24（基线 31295640，按 native-ripple.md 修订）

现有组件在完整外层自己声明数据属性，原生转场服务读取，不再由业务类名中央清单推断：

| 实际组件 | data-next-motion-piece |
| --- | --- |
| 右栏设施 article | ledger-spot:<Spot ID> |
| AreaHero 大卡 article | gallery-spot:<Spot ID> |
| 强化 article（含展开详情） | ledger-enh:<Enhancement ID> |
| 联系人完整 button | contact-row:<Variant ID> |
| 学生摘要 article | contact-summary:<Variant ID> |
| 经典聊天历史完整条目外层 | 空标记；结合实际 flow stream、replayId 与 data-flow-entry-key |

例如普通设施卡直接添加 data-next-motion-piece="ledger-spot:base:spot:credit_printer"，不把内部插图、标题、Lv.、价格按钮或 SVG 单独标记。相同设施大卡的 key 为 gallery-spot:base:spot:credit_printer。真实 DOM 已完整绘制，浏览器直接捕获它；同一对象多部位不碰撞。新增其他完整卡可以按其真实部位与实体 ID 声明，不需要中央再登记组件类名。

固定三个栏外层和各真实滚动容器提供 data-next-motion-clip：left/center/right、area-left-list、area-right-list、area-detail、contacts-left-list、contacts-right-list、flow。它们是裁切检查边界而不是独立动画件。HUD、主图、场景标题、空态、未明确要求独立的控件或未知新业务对象均留在根图；不重复标记父卡和子按钮、头像或装饰。位置型演出层、当前未获稳定键的输入层仍留根图。经典 renderChatHistory 显式开启完整消息声明，通用 Flow renderChatEntry 默认不参与；不允许一般 marks 任意伪造 motion 属性。Legacy 使用相同条目模板时声明保持无行为，转场服务只扫描实际 Next Play 根。

自动化：tests/ui/workspace/next-area-visual.test.ts 新增实际模板检查，覆盖同一 Spot 不同身份、完整强化、联系人与摘要、真实聊天条目键及子节点不再命名、无标记通用 Flow 及伪造标记被忽略。专项 4/4 通过。随后已与0827联合完成真实 Chrome 159 区域、通讯录、真实旅行、快速中断及降级验收；完整部件的旧文字、图标和按钮共同退场，圆面经过后新件入场。根与三栏节点保留，临时命名/样式清零。详情与过程帧见0827的施工记录。
