# Task 0474 · 迁移 Init 的费用、起始剧情与揭示

状态：待处理

## 1. 任务目标与范围

编辑未启用世界线的购买费用、起始剧情与揭示设置，应用前只改工作文件并保留现有入场效果等其他字段。本切片对应 M04-B 的 E4a，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`world.ts` 的 `InitDef` 包含 `purchaseCost: ResourceAmount[]`、`enterEffects: EntryEffectDef[]`、`startStoryId`、`triggers`、`revealTriggers` 等。`world-browser.ts` 当前已有默认区域和部分标量，旧复杂入口经 Runtime 编辑控制。

## 3. 目标设计

### Init 的实际字段与支持范围

`world.ts::InitDef` 包含必需的 `id/name/description/defaultAreas`，以及可选 `startStoryId/purchaseCost/revealTriggers/enterEffects/triggers`。`purchaseCost:ResourceAmount[]` 的行是 `{resourceId,amount:number}`。`RevealTrigger` 为 `{reveal,condition?}`。`INIT_CONTENT_POLICY` 的提示明确说现有专用 UI 未开放 enterEffects、triggers、theme、extra。文件写入保留这些原值，本次以现有文件/通用定义入口处理它们。

```json
{"before":{"purchaseCost":[{"resourceId":"base:resource:credit","amount":100}]},"after":{"purchaseCost":[{"resourceId":"base:resource:credit","amount":120}],"revealTriggers":[{"reveal":"name"}]}}
```

| 当前入口 | 字段和操作 |
| --- | --- |
| `runtime-editor/view.ts` 的 `resource-amount-list` 与 `actions.ts::readRuntimeDefinitionExtensions` | 当前按 `resourceId=数值` 读行。换成共用资源选择和数字输入时保留 `purchaseCost` 形状，缺值或非法数值保存原文，不被 `Number('')` 转成零。删除列表保持现行空值语义。 |
| `INIT_CONTENT_POLICY` 起始剧情和默认 Area，`world-browser.ts` 的默认列表 | `startStoryId` 清空移除可选字段。`defaultAreas` 有序且每项属于当前 Init。实际 Runtime 入口会识别已有 active Entry 目标，作者选择与诊断遵循可证的当前规则。 |
| `INIT_REVEAL_EXTENSION`、`REVEAL_TRIGGER_PROTOTYPE` | 每行写 reveal 及可选 Condition/ConditionGroup，清条件移除 condition。无需修改其他声明。 |


## 4. 施工方案

### Step 1 · Init 基础与费用／开场

接上述控件以及现行 `data-runtime-editor-new-definition`、删除；显式选择目标 JSON 与 `inits`，生成 `name/description/defaultAreas` 基本声明。已存在定义的 ID 若原表单固定则保持只读。核对 Init 删除时依赖存在的拒绝，并把活动标签回交 0458 的失效呈现。验费用与开场引用、默认列表顺序、撤销与失败保存；退出 `saveRuntimeDefinitionDraft` 的旧内容写入。交付当前 Init 文件目标给揭示 Step。

### Step 2 · 揭示

用共享条件部件迁已有 reveal 行。添加、移除条件及改目标均验证实际文件，失效引用诊断及刷新恢复。未接管的 enterEffects/triggers 记录为通用文件可维护。正式应用仍经返回游戏。

## 5. 依赖与施工边界

交付依赖 [[ai/plan/task-0458-author-world-resource-open|0458]]、[[ai/plan/task-0460-author-search-reference-diagnostics|0460]]、[[ai/plan/task-0473-author-ias-shared-controls|0473]]。文件归属上线前按 [[ai/plan/task-0479-author-legacy-write-guard|0479]] 验证旧入口隔离。Area 拓扑、Spot 功能、通用主题编辑器和 Enhancement 实体各自有归属。

## 6. 验收标准

对同一 Init 两项费用维护顺序和撤销。配置起始 Story、删或更换揭示项。输入错误可恢复，应用后按原规则收费、启动和揭示。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 接管 Init 的购买费用、入场和揭示。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。登记 Init 已迁字段、控件和原写路径。
