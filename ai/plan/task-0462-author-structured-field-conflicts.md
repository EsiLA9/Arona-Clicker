# Task 0462 · 统一集合编辑、待修正输入与跨标签撤销

状态：待处理

## 1. 任务目标与范围

从一个标签修改标签列表或默认设施，另一标签看到结果并可撤销。数字中间态可以回读和修正。本切片对应 M04-B 的 P2b，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`WorkingDefinitionChange` 有 `field`、`replace` 等操作。`WorkingFieldInput` 已记录 `path/table/id/field/baseRevision/original/raw`。IAS 默认项及标签已有文件控件。文本替换与已有未完成字段的冲突仍需统一。

## 3. 目标设计

### 当前字段输入和修订

`working-copy.ts::WorkingFieldInput` 记录 `path/table/id/field/baseRevision/original/raw`。`changeWorkingDefinitions` 将实际 JSON 与待修正输入一起写入新修订。以 `content.json` 中 `spots` 的 `base:spot:credit_printer` 为样本，`maxLevel` 原为 10 时输入 `-`，文件仍是 10，另一个标签同时看到原文字段 `-` 和未修正标记。应用当前修订必须指到该声明的 `maxLevel` 并停止。改成 `11` 后，同一次提交把文件的数字改为 11 并清掉同位置原文。

```json
{"path":"content.json","table":"spots","id":"base:spot:credit_printer","field":"maxLevel","baseRevision":18,"original":"10","raw":"-"}
```

JSON 在另一标签改 `name` 时保留以上原文关联。JSON 改 `maxLevel` 到 12 后展示文件新值与旧原文的冲突，允许明确采用文件值或在新版本上重新提交原文。撤销按包恢复文件及原文，产生新修订，所有视图更新。两个保存结果显示各自修订，持久化失败时保留当前内存内容。


## 4. 施工方案

### Step 1 · 有序集合

使用 `world-browser.ts` 的默认 Area、默认 Spot 和标签增删控件。删除并重加 `defaultSpots` 最前项，实际文件应移到末尾，其他字段和顺序保持。标签 `["editor","workbench"]` 是 `TagPath`，编辑器的斜线输入只是文本表示。接 0461 提交和订阅，去掉集合控件各自调 `flush`。交付集合写入给后续领域。

### Step 2 · 对象和冲突

在通用定义弹窗编辑对象并用 Spot 数字框验证非法输入。跨标签测试同字段与无关字段、撤销以及刷新后的原文。定向核对集合重排后是否仍能用稳定的节点、选项或定义 ID，其他情况按顶层字段处理。取消冲突操作时保留两个现有输入来源供选择，存盘失败可重试。退掉已迁控件的标签级作者原文。跨重启的完整撤销历史继续留在后续范围。

## 5. 依赖与施工边界

交付依赖 [[ai/plan/task-0461-author-field-autosave|0461]]。完整撤销历史只要求同一页面。刷新恢复已持久化的文件和字段输入。通用任意嵌套并发框架留空。

## 6. 验收标准

输入 `-`、换序、移除再撤销。另标签看见输入状态。JSON 改同一或无关字段分别验证。保存、重进、应用阻断与修正后正常应用。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 交付集合／对象、字段原文冲突及跨标签撤销。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。给复合控件可复用的集合、待修正输入和共享撤销合同。
