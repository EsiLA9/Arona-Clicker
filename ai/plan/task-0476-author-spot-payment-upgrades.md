# Task 0476 · 迁移 Spot 的支付和等级升级

状态：待处理

## 1. 任务目标与范围

在 Spot 表单增删和排序购买方案、等级升级与效果。编辑和撤销均可在文件视图观察。本切片对应 M04-B 的 E4c，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`world.ts` 的 `SpotDef.purchaseOptions` 与 `levelUpgrades`、`LevelUpgradeDef` 已区分支付、条件和效果。`runtime-editor/collections.ts` 已有支付和升级的 render/read 组合，`runtime-editor-payment-actions.test.ts` 可追查现用入口。

## 3. 目标设计

### 支付合同和控件

`cost.ts` 的 `PaymentOptionDef{id,label?,condition?,costs}` 持有单个方案。`CostItem` 分 `{type:'resource',resourceId,amount:ValueExpression}` 和 `{type:'item',itemId,amount:ValueExpression}`。`world.ts::LevelUpgradeDef` 有 `level/paymentOptions/condition?/effects`。`purchaseOptions` 属 Spot，升级的支付只属于对应 `levelUpgrades[]`。方案 OR、费用 AND，方案 ID 稳定。排序不准借数组下标当身份。

```json
{"purchaseOptions":[{"id":"purchase","costs":[{"type":"resource","resourceId":"base:resource:credit","amount":{"type":"const","value":10}}]}],"levelUpgrades":[{"level":2,"paymentOptions":[{"id":"upgrade-2","costs":[{"type":"resource","resourceId":"base:resource:credit","amount":{"type":"const","value":100}}]}],"effects":[{"op":"setSpotLevel","target":"base:spot:credit_printer","value":"2"}]}]}
```

| 入口 | 实际变动 |
| --- | --- |
| `collections.ts::renderPaymentOptionList/readPaymentOptionRows`，`PAYMENT_OPTION_PROTOTYPE` 与 `PAYMENT_COST_PROTOTYPE` | 购买页保存 purchaseOptions，升级弹窗保存当前 level 行的 paymentOptions。resource 切 item 时保留合法 amount，清 resourceId，明确选择有效 itemId。可选 label/condition 清空移除。 |
| `LEVEL_UPGRADE_PROTOTYPE` 与已有 `data-ias-working-field="maxLevel"` | 操作 levelUpgrades 的等级、条件、效果、有序方案。等级必须按既有验证，改 maxLevel 时保留升级原文并定位不合法等级，避免自动删规则。 |


## 4. 施工方案

### Step 1 · 购买支付和控制条件

沿现有支付卡与子弹窗接文件。将金额常量 10 改 20，核对只写 `amount.value`。添加和换序第二方案后买一份只选其一；同一方案资源不足按现行行为。测试数字或表达式中间值、价格失效引用、撤销、保存失败。交付可复用支付组给升级。

### Step 2 · 等级升级

保留升级行顺序和稳定 level，接条件及效果块，检查某等级修改不会改其他等级和购买价格。复用 `tests/ui/runtime-editor/runtime-editor-payment-actions.test.ts` 的实际用户入口并加文件/应用证据。成功返回游戏前旧升级仍可读，失败恢复旧组合。迁接后退出 Spot 费用与升级向运行草稿、Spot 热写调用的路径。

## 5. 依赖与施工边界

交付依赖 [[ai/plan/task-0458-author-world-resource-open|0458]]、[[ai/plan/task-0462-author-structured-field-conflicts|0462]]、[[ai/plan/task-0473-author-ias-shared-controls|0473]]。文件归属上线前按 [[ai/plan/task-0479-author-legacy-write-guard|0479]] 验证旧入口隔离。功能、揭示和卡池归 0477。保留游戏购买与升级语义。

## 6. 验收标准

同一方案增删费用、移动方案、设置升级等级和效果。校验输入未完成、交叉撤销和保存失败。返回游戏前购买试验仍使用旧规则，成功应用后使用新规则。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 接管 Spot 支付与升级的实际集合控件。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。提供真实财务控件字段与合规样本给 0482。
