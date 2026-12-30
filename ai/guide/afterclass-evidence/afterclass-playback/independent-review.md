# Gameplay-B · 独立交付前复核

范围：正式废墟调查从内容到入口、可阅读性、局部更新，以及与日常游戏相邻边界。此文记录实际代码及本轮测试，不替代手工体验。

## 真实入口不是开发台

默认包中的地图终端位于夏莱主厅（`gameplay-b:spot:operation_terminal`），购买费用为 0；功能绑定 `ruins-trip-entry` 到 `gameplay-b:map:ruins-field-trip`。Base 免费的阿比多斯联络点正常购买触发星野、芹香、白子加入。没有隐式生成新角色。

独立新增 [[tests/ui/workspace/field-trip-stock-route.test.ts|stock-route 回归]]：加载完全未改动的正式 Base 与 Gameplay B 默认定义，没有更改铁门血量、没有开发台、没有直接投送学生。进入已结束开场剧情的夏莱办公室（测试明确跳过这一段不相关的展示）；在实际 UIController/Next 页面中点选联络点、购买取得三人，点选地图终端、购买，等待正常视觉刷新、正式地图入口、队伍选择和出发。断言 Run 身份、1–3 选择范围中的实际三人、真实铁门 10/货箱 6、一处 Click、一次推进及流节点保留。

一开始同步读取页面发现终端购买后状态已经 Lv.1，但旧画面仍是 Lv.0；没有改生产刷新规则，只给予最多 600ms 的自然更新，按钮随后出现且整条断言通过。因此本轮证明“状态提交与延后一帧刷新并非同一时刻”，不应把刚完成命令那一瞬间的 DOM 当作拒绝或不可达。若实际浏览器长时间仍不出现则仍要作为首入口故障追查。

## 独立运行的相邻回归

测试使用本仓已有依赖。第一次通过正式 `npm test -- …` 执行时 5 套相邻回归全绿，stock-route 的同步观察失败。多个施工者并行写 `.test-artifacts/latest.log`，故独立诊断改用相同 Vitest CLI 直接获取 stdout，不重写共享报告。更新仅为上述正常刷新等待。独立第二次执行：

```text
node node_modules/vitest/vitest.mjs run tests/ui/workspace/field-trip-stock-route.test.ts tests/data/area-map/area-map-pack.test.ts tests/engineering-modularization/area-travel-commit.test.ts tests/engineering-modularization/story-completion.test.ts tests/ui/workspace/next-shop-integration.test.ts tests/ui/workspace/next-inventory-integration.test.ts --reporter=dot --silent
```

| 实际测试文件 | 通过数 | 验证边界 |
|---|---:|---|
| tests/ui/workspace/field-trip-stock-route.test.ts | 1 | 正式 Base 招募、Spot 购买、原样默认包、真实 Controller/路由和 Click |
| tests/data/area-map/area-map-pack.test.ts | 2 | 真正 ZIP 分片的 AreaMap 数据、循环地图引用、显式空声明 |
| tests/engineering-modularization/area-travel-commit.test.ts | 5 | 区域切换的正式提交与原有行为（非玩法 B） |
| tests/engineering-modularization/story-completion.test.ts | 6 | 剧情结束奖励、提交与回执、失败准备与恢复 |
| tests/ui/workspace/next-shop-integration.test.ts | 7 | 普通商店交易、禁止重复购买、过期报价、篮子及区域焦点 |
| tests/ui/workspace/next-inventory-integration.test.ts | 5 | 账户背包、真实消耗品、DOM 身份、导航和滚动 |

结果：**6 套件、26/26 测试通过，17.34 秒，退出码 0**。这是施工树当时的真实结果，不自动延伸到后续未运行的提交；最终提交后总回归另计。AreaMap 页面镜头和真实鼠标、SVG 命中未在本轮独立验证。

## UI 与场景可读性审阅

### 源码与 DOM 测试可以支持的结论

- `field-trip-page.ts` 用同一 `actorRow` 生产左右实体区域。镜像由 CSS 改排列方向，不翻转文字；portrait 有无图均有 fallback，场景量表用实际 actor 的语义、当前数和上限。场景无该项容量时不制造资源条。
- 小牌、选换牌与角色侧的读取复用牌面渲染，手牌使用真实 slot id；展示费用、获得技力、目标名、行动类别。大卡展开状态是页面局部状态，不会提交游戏。
- `field-trip-interaction.ts` 复用已有 `FlowScroll`、`patchMapDOM`，按 `instanceKey` 追加历史；Card/Actor 的身份及分区根不是随每次指向重建。正常 UI 操作的独立测试已检查一次 Click 后旧 flow 节点保留。
- 实际按钮带文字，选队与演出模式用 `aria-pressed`，大卡用 `aria-expanded`；退出、继续、发现有文字提示。手牌轮次和正式资源以真实回执消费，不因颜色变化作规则判断。

### 发现并交给相应施工方的事项

- 小牌初期只展示效果类别（例如“伤害”），数字藏于规则定义，大卡说明亦仅文字。这会造成第一次 Click 的预期不明确，已要求使用规则投影实际数值摘要，不从中文牌名硬推。施工方正在补强，最终以其提交和回归为准。
- Buff 名称的 tooltip 若依赖侧栏内部 CSS 伪元素，会被 `overflow:auto` 裁切，尤其最靠边的一行；需要有效浮层或实际浏览器验证。主张保留鼠标交互要求，不为满足检查而另造一整套键盘操作。
- 语义层可直白增强：独立聊天流适宜为 `role=log`，卡的可访问名称应含费用和目标或关联描述；目前 `aria-expanded`、`aria-pressed` 已比无语义 div 更明确，但不能据此声称完整无障碍验收。
- 真实宽屏比例、长名、3 人双牌同时存在、手势线端点、动画连续性，以及左右独立滚动的物理命中均依赖真实渲染和输入环境，缺证。主色系及卡牌等级视觉与原型的相似度应由人在成图上判断，源码颜色不能等价为视觉验收。

## 退出旧验收入口

旧 `scripts/browser/gameplay-b-input-proof.mjs` 依赖开发台 `startMap gameplay-b:map:minimal-battle`、旧 AG-1 目标与草稿合同，已经不再适用。脚本删除，传入旧 `--gameplay-b-input-proof` 明确报“已退役，请用 --field-trip-proof”，不会落到另一个通用检查假成功。历史验收记录继续保持原样。

新版独立浏览器验收方式以及明确未验证范围见 [[ai/guide/afterclass-evidence/afterclass-playback/native-proof]]。
