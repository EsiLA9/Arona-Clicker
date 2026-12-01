# Task 0457 · 用工作文件读取物理声明与分片诊断

状态：实现与自动化验收已完成；真实浏览器验收待补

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

- [x] 复用工作副本的 PackSource 与项目读取，上线分片定义弹窗。
- [x] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

### 本次实现

- `src/data-services/datapack/working-copy.ts`：新增 `readWorkingProject(copy)`，通过现有 `asSource()` 适配工作文件并用 `WeakMap` 按不可变副本复用 `ProjectRead`。
- `src/ui/workspace/pack-working-definitions.ts`：弹窗列表接管 `readWorkingProject()`，字段值来自 `DefinitionRecord.value` 原始声明。列表选项和地址行提供 `recordId/revision/path/table/id/pointer`，`pointer` 直接取 `DefinitionRecord.source.documentPointer`。迟到结果需同时匹配读取批次、弹窗连接状态和当前副本对象。
- `src/data-services/datapack/working-definitions.ts`：已有字段修改扫描时跳过非法 JSON 邻片；将弹窗原地址传入修改命令并据此定位，跨健康分片的同表同 ID 仍拒绝写入。坏文件原文仍由工作文件视图维护。
- 接管消费者：`/game` 高级编辑器「编辑定义字段」弹窗。该消费者此前通过 `workingDefinitionFiles()` 同步遍历并解析所有 JSON；现在由工作副本 `PackSource → readProject()` 提供原始声明和逐文件诊断。

### 自动化验收

- `npm test -- tests/engineering-modularization/r1-regressions.test.ts --maxWorkers=1`：1 个测试文件、19 个用例通过。
- Happy DOM 中从定义弹窗消费者打开双分片工作包：健康 Spot 选择项携带 `recordId/revision/path/table/id/pointer`，`pointer=/spots/0`；另一分片非法 JSON 时展示 `world/other.json` 诊断，健康 Spot 可显示字段；仅读取不增加工作修订且不改变运行 Registry。
- 修复邻片后重新读取，JSON 诊断消失；另一个分片增加相同 Spot ID 后，两条声明均按来源展示，选中时出现来源冲突并隐藏字段编辑入口。
- `r1-regressions.test.ts` 验证 `.datapack-layout` 重排让弹窗列表按布局显示顺序变化，选项仍保持声明原始 `path/pointer`；项目读取样本也验证 `ordinal` 改变而 `a.json#/spots/0`、`b.json#/spots/0` 地址不变。
- 延迟 r1 的读取后，先返回并显示修复后的 r2，再释放 r1；弹窗地址继续显示 r2，r1 的旧诊断不会覆盖新结果。

### 交接与剩余边界

- 0461 Step 1 可复用的健康样本： Spot 为 `base:spot:credit_printer`；双分片回归中地址为 `{recordId: <本次编辑态包 ID>, revision: 1, path: "world/spots.json", table: "spots", id: "base:spot:credit_printer", pointer: "/spots/0"}`。实际样本由测试生成；当前未取得“用同一地址修改健康分片并回读”的验收证据，交给 0461 施工验证。
- 未运行真实浏览器；Happy DOM 证据验证了同一 UI 消费者与弹窗 DOM，不等同浏览器证据。因此本 Task 尚不满足真实弹窗结项条件，台账浏览器列仍为“待验”。
- 0480 后续清理公共旧格式转换；本次 UI 读取不消费转换后的合包对象。字段修改函数现有解析路径仍由 0480/0461 继续核对。
