# Task 0476 · 迁移 Spot 的支付和等级升级

状态：待处理

## 1. 任务目标与范围

在 Spot 表单增删和排序购买方案、等级升级与效果。编辑和撤销均可在文件视图观察。本切片对应 M04-B 的 E4c，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`world.ts` 的 `SpotDef.purchaseOptions` 与 `levelUpgrades`、`LevelUpgradeDef` 已区分支付、条件和效果。`runtime-editor/collections.ts` 已有支付和升级的 render/read 组合，`runtime-editor-payment-actions.test.ts` 可追查现用入口。

## 3. 目标设计

`PaymentOptionDef[]` 的方案之间为 OR，单方案费用为 AND。`levelUpgrades` 各行持有 `level/paymentOptions/condition/effects`。复用当前领域策略，保留由文件持有的列表次序。

## 4. 施工方案

从现行支付和升级控件接到 `SpotDef` 的实际文件，联合 0473 的条件/效果绑定。输入中间值归工作文件状态，需同时调多个字段时一次提交。

## 5. 依赖与施工边界

交付依赖 [[ai/plan/task-0458-author-world-resource-open|0458]]、[[ai/plan/task-0462-author-structured-field-conflicts|0462]]、[[ai/plan/task-0473-author-ias-shared-controls|0473]]。文件归属上线前按 [[ai/plan/task-0479-author-legacy-write-guard|0479]] 验证旧入口隔离。功能、揭示和卡池归 0477。保留游戏购买与升级语义。

## 6. 验收标准

同一方案增删费用、移动方案、设置升级等级和效果。校验输入未完成、交叉撤销和保存失败。返回游戏前购买试验仍使用旧规则，成功应用后使用新规则。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 接管 Spot 支付与升级的实际集合控件。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。提供真实财务控件字段与合规样本给 0482。
