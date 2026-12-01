# Task 0457 · 用工作文件读取物理声明与分片诊断

状态：待处理

## 1. 任务目标与范围

在「编辑定义字段」打开分片包，看到实际文件和声明位置。邻近文件 JSON 损坏时仍能读到健康文件。本切片对应 M04-B 的 P1a，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`working-copy.ts` 的 `asSource()` 已能把基线与差量交给 `parsePack()`。`working-definitions.ts` 另遍历工作包并对每个可编辑 JSON 调 `parseFragmentValue()`，坏文件会中断整次读取，且传入的对象会被旧 Entry 迁移改写。`project-source.ts` 的 `readProject()` 已积累原始 `SourceFile.raw`、逐声明 `DefinitionRecord` 与文件诊断。只对用于合包的副本做解析。

## 3. 目标设计

按包记录和工作修订复用 `ProjectRead`。`DefinitionRecord.source` 给出物理路径与该修订的 `documentPointer`，`occurrenceId` 表达该次读取中的声明位置。业务打开仍携带 `recordId + table + id`，同 ID 跨包时保持各自来源。同包同 ID 歧义禁止猜写。工作副本拥有文本，读取产物只读。

## 4. 施工方案

扩展现有 `PackSource` 适配，以 `readProject()` 接工作文件。将 `pack-working-definitions.ts` 的列表读面接到新结果。对照 `parsePack()` 和 `applyProjectOrder()` 核查取文件与物理指针，在坏文件、同包歧义和异步迟到读结果下显示可操作状态。提交时仍由写入端按当前修订验证原始位置。

### 与 0461 连续交付

先在已有「编辑定义字段」交付 `recordId/revision/path/table/id/pointer` 的物理地址。`pointer` 取 `DefinitionRecord.source.documentPointer`，排序后的 `ordinal` 仅供显示。健康分片的 Spot `name` 是验收样板，0461 用原地址完成读、定位、修改、跨标签回读。读取对象继续由 `SourceFile.raw` 和物理声明提供，项目合包值及旧格式转换值只作各自用途。0480 Step 1 可以独立清理解析转换，0457 先完成当前格式的读取，并在 0461 对接写入前对照其有效边界。

读取出错时标示路径及状态，保持同包健康分片的声明可选。同 ID 物理声明全部列出，明确存在同包歧义时禁止猜写。旧异步读取晚到要根据包、修订和当前选择丢弃。当前 Task 的交付是在真实定义弹窗中替换旧遍历，并提供可写地址样本，领域 Explorer 等 0461 首个 Step 通过后接入。

## 5. 依赖与施工边界

依赖已交付的 0450–0455 与 0456 已有能力，可立即开工。只交付读取、诊断与一个消费者。Explorer、引用、写入和运行构建各有后续任务。

## 6. 验收标准

同一修订复用一次读取。两个分片内同 ID 能展示来源，同包歧义拒绝编辑。坏 JSON 仅影响相应定位，健康文件仍能读。布局排序变化不改变指针指向的原始行。不相关字段的读取或写入不应改写历史字段。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 复用工作副本的 PackSource 与项目读取，上线分片定义弹窗。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。交给 0458、0459、0460、0461 使用的包修订级读取与来源地址。
