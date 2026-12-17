# Task 0620 · 在现有收藏和角色详情中读全局统计

状态：待验收

## 1. 任务目标与范围

让角色查询与资源统计使用相近的选择、查看、切换和返回方式。

归属 [角色全局统计与设施 Manager 退出](../initiatives/character-progress/README.md) · 首批可施工。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

联系人以形态持有为前提，characterFacts 区分场景与本人，收藏和详情拥有各自展示入口。

- [src/ui/components/inventory/collection.ts](../../src/ui/components/inventory/collection.ts)
- [src/ui/presentation/character-facts.ts](../../src/ui/presentation/character-facts.ts)
- [src/ui/components/character/contacts.ts](../../src/ui/components/character/contacts.ts)
- [src/ui/controller/controller-actions-contacts.ts](../../src/ui/controller/controller-actions-contacts.ts)

## 3. 目标设计

沿用现有列表、详情和作用域提示。原型汇总下能独立选择 Variant，分开显示当前、曾获与历史峰值。未揭示项不输出私有名称、头像、ID 或提示。

若现有收藏页已经能展示同一事实，直接统一来源。玩家可见性以授权投影为准，作者查看隐藏内容不能反向污染玩家视图。

## 4. 施工方案

用同一只读统计查询和失效通知接入，不另建角色控制台或本地账本。处理空集合、撤销别名、未持有但曾获得、返回原选择。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可先准备样本与失败用例。正式交付依赖 [[ai/plan/task-0619-character-totals|0619 沿统一归属管理角色全局统计]]。直接供 [[ai/plan/task-0629-player-wave|0629 按实际玩家变化刷新界面]]、[[ai/plan/task-0630-station-proof|0630 夜班车站验证两世界经营与剧情]] 使用。

F、G。移除设施 Manager 玩法及其全部投影。保留招募、装备、培养、好感、对话和既有合法持有范围。新增角色统计只归 Global，沿用统一查询、命令、失效和存档方式。Character 与 Variant 是领域键，不是新账户。

## 6. 验收标准

两种形态不同等级，当前和峰值不混；切线与冷开不丢收藏，双宿主销毁一个不影响另一个，无角色包不显示虚假入口。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/ui/character/player-character-facts.test.ts tests/engineering-modularization/commerce-receipt-feedback.test.ts
```

## 7. 工作项

- [x] 统一列表与详情的查询。
- [x] 实现形态切换与权限隔离。
- [x] 记录「在现有收藏和角色详情中读全局统计」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

实际入口为「设置 → 记录 → 打开完整图鉴 → 角色收藏」。有角色声明时提供既有分类导航，空收藏不列出未获条目，无角色声明时不创建角色分类，但原闲聊／色彩／装备入口保留。查原型和差分均读同一全局 Stats 查询；培养面板沿原右栏展示当期数值与全局峰值。选择按原型记住该形态，列表回退保留原行与滚动。当前持有来自 Roster，可在其他轮只显示「曾获、当前未持有」。未获身份不渲染名称、图片、内部 ID 或隐藏占位数；当前有效的表现别名可显示，撤销后改回原名。图鉴渲染与绑定仅在本控制器的现有 Modal 中，通过已提交后的角色／表现／切线事件刷新；销毁一个宿主不影响另一个。

真实 Chromium 131，`ARONA_TEST_CHROME=… node scripts/check-browser-adoption.mjs --characters`：一次性开发态从真实控制台投送普通／泳装／普通三次，实际鼠标点击通讯录角色和训练令普通形态 Lv.1→Lv.5，进入记录图鉴切到泳装仍 Lv.1，退回列表再进入保持泳装，零未捕获异常。原生是隔离开发档，不冒充正常账号冷开；正式存档老截面回读、换轮和换源由 0619 真实运行时测试证明，真实双 UI host、无角色包和历史无现持由本任务 DOM 测试覆盖。未做平台、物理输入或人工体验验收。
