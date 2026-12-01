# Task 0461 · 统一普通字段与 JSON 文件的自动保存

状态：待处理

## 1. 任务目标与范围

在 JSON 文件视图、Story 名称和 IAS 名称任一处修改，工作文件自动保存，其他标签看同一修订。本切片对应 M04-B 的 P2a，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`PackWorkingCopies.write/edit/flush` 已提供修订、通知和串行保存队列。`pack-working-files.ts` 有自己的延迟保存，`pack-working-definitions.ts`、World 表单和 Story 控制器分别调用 `flush()`。

## 3. 目标设计

### 读写位置与保存结果

`WorkingDefinitionChange` 已包含 `{path, table, id}` 及 `field/remove/add/replace` 操作。`field` 带 `field/raw/asText/unset/unresolved`。0457 输出同一修订的 `recordId/revision/path/table/id/pointer`。此处扩展现有写入入口直接消费这组地址。先查包修订，再用路径和指针定位原始行，核对表与 ID。失效地址返回冲突，消费者重新读取地址后才可重试。声明对象作为读模型，保存时只对原始当前文件应用操作。

```json
{"before":{"id":"base:spot:credit_printer","name":"信用点打印机"},"after":{"id":"base:spot:credit_printer","name":"资料打印机"}}
```

同一语义值返回原修订。普通文本走 `PackWorkingCopies.edit`，定义字段走 `changeWorkingDefinitions`，两处在公共修改入口安排 `flush`。`savedRevision` 只记录真正完成的持久化。失败保留编辑中的修订并可重试。切换标签、重复渲染或存盘回执不再额外产生修订。快速连续更新由现有每包写队列保序，返回游戏仍可等待固定候选的写入。


## 4. 施工方案

### Step 1 · 用 0457 地址改健康分片

在 `pack-working-definitions.ts` 的 `data-working-field` 选中 Spot 并修改 `name`。同包另一分片损坏时，应写回健康分片原声明，保留坏文件原文。提交前插入改动使地址过时，验证它整笔被拒。写址和读址逐项对应后再移交专用控件。需证明全包 ID 唯一性的操作另遵 0463 的身份规则。

### Step 2 · 把局部保存动作收进公共入口

用 DATAPACK-FILES 文本框、Story `data-story-working-field` 与 IAS `data-ias-working-field` 的 `name` 做三条真实回归。去掉 `pack-working-files.ts`、`pack-working-definitions.ts` 以及两处样板为一次普通修改安排的独立定时器或直接 `flush`。模拟 R1 存盘未完成时写 R2，验证旧回执不回填内容。注入保存失败，切换标签再回来能读 R2 并重试。输入仍聚焦时返回游戏应保存最后一笔。交付供复合字段复用的提交与订阅。

## 5. 依赖与施工边界

交付依赖 [[ai/plan/task-0457-author-working-project-read|0457]] 的物理地址，合入公共读写前复核 [[ai/plan/task-0480-author-current-format-only|0480]] Step 1 的当前格式解析。集合、冲突和真正多文件提交由 0462、0463 接续。

## 6. 验收标准

同值无新修订。输入未失焦直接返回也保存最后文本。快速写 R1/R2、注入早回执和失败后重试，验证文件及视图。跨标签无第二份作者内容。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 让 JSON、Story 标量和 IAS 标量共用自动保存。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。集合和领域控件用相同修改与保存入口。
