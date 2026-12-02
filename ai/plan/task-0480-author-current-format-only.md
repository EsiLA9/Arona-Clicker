# Task 0480 · 移除旧作者格式解析与自动迁移

状态：已完成

## 1. 任务目标与范围

导入和编辑当前格式数据行为一致，旧格式获得可定位的失败，无自动改写、旧草稿导入或兼容名单。本切片对应 M04-B 的 M1，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`migrateLegacyStoryEntries()` 被 `fragment-parser.ts`、`reference-index.ts`、`pack-storage.ts` 和 `story-editor/persistence.ts` 调用。包库读取/旧草稿还有备份后迁移路径。`StoryDirectoryDef` 等合同可能仍有旧字段承载位置。需逐个区分正在使用的字段与迁移专用别名。

## 3. 目标设计

现行作者合同与当前格式快照继续有效。源包、工作副本与成功应用快照按各自职责保存。旧 ZIP/JSON/旧存储外壳遇到不支持的结构时给明确错误与当前格式的重新导入或重建路径。原始文件及本机留存不做批量删除。

## 4. 施工方案

### Step 1 · 先收口公共解析与引用

从 `fragment-parser.ts::parseFragmentValue()` 和 `reference-index.ts` 的 `migrateLegacyStoryEntries()` 调用开始。项目内自带包与测试夹具采用 `activation`、正式 `catalog` 等当前字段。已有的 `validateStoryEntryActivation` 负责定位拒绝旧字段和混合数据。`readProject()` 的原文、当前定义与诊断同源，`parsePack()` 的输入遵守相同格式。验证当前 ZIP 分片、旧字段拒绝和原始对象不变。交付给 0461，避免公共写入绑定旧转换结果。

### Step 2 · 退出存储自动迁移

按 `pack-storage.ts` 和 `story-editor/persistence.ts` 的现用读取入口移除旧前置备份与自动转换。当前格式快照和现有 UI 尚使用的当前结构应可读。旧信封提示重建或重新导入，保留已有原件并退出写入。0481 随消费者迁移再移除旧写职责。

## 5. 依赖与施工边界

Step 1 沿用已归档 Task 0457 的物理读取结果，协调公共解析和当前格式夹具。Step 2 依赖 [[ai/plan/task-0479-author-legacy-write-guard|0479]] 的写资格证据。迁移只处理当前格式，仍承载现有行为的字段依合同保留。

## 6. 验收标准

当前原始 ZIP 分片、当前格式工作文件、包库和成功快照可读。旧混合字段或旧信封拒绝并不改原件。只改名称不会改写同文件其他结构。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [x] 删除旧字段转换并改齐当前包和相应用例。
- [x] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

2026-12-02 · Step 1 已接线。`parseFragmentValue()` 使用现行 Entry 校验，拒绝旧字段及混合结构，并报告分片、表内位置和字段。`readProject()` 保留原始声明与物理地址，引用索引直接分析原始声明，不再推导旧字段所对应的引用。当前格式的已有 ZIP 分片和跨文件写入样本通过定向回归。Step 2 继续处理包库存储与旧草稿的读取。

2026-12-02 · Step 2 已交付。JSON 与 IndexedDB 包库读取共用当前格式校验，对包库和最近成功应用快照的旧 Entry 报告具体字段。Story 草稿按现行 Entry 合同恢复，保留当前格式的待修正输入。旧信封、旧 Entry 或已退役的 `reply` 字段触发读取失败，原件保留；IAS 遇到不可读信封后，后续保存和关闭均不会覆盖旧记录。已移除自动转换及备份回写。当前工程回归和本机存储用例共 6 个文件、19 项通过，另通过 TypeScript、架构和文档检查。
