# Task 0620 · 在现有收藏和角色详情中读全局统计

状态：待处理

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

- [ ] 统一列表与详情的查询。
- [ ] 实现形态切换与权限隔离。
- [ ] 记录「在现有收藏和角色详情中读全局统计」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

待施工。
