# Task 0460 · 让作者搜索、引用及诊断定位到源文件

状态：待处理

## 1. 任务目标与范围

从作者搜索找到未应用定义，打开实际文件。在表单里查询出入引用和包依赖诊断。本切片对应 M04-B 的 P1c，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`definition-catalog.ts` 的 `createDefinitionCatalog()` 支持 `find()`、`candidates()` 与覆盖信息，`reference-index.ts` 已用 `DeclarationRef`、`ReferencePoint` 表达引用。工作台多处引用和搜索仍基于运行资料或领域组装，未统一消费这些结果。

## 3. 目标设计

### 声明、引用与显示值

`DefinitionRecord` 来自 `project-source.ts`，有 `occurrenceId, table, value, source, ordinal`。`CatalogDeclaration` 在 `definition-catalog.ts` 加 `key/name/state`，`state` 为 `unique | duplicate | unkeyed`。`ReferencePoint` 在 `reference-index.ts` 以 `packageRef/occurrenceId` 关联声明，并能定位字段。`packageRef` 和物理指针用于这次读取，跨修订和标签重定位要带包记录和业务 ID。引用字段存合同要求的 ID，包记录、显示名、候选状态和引用链都由读取时派生。

以下片段使用现有 Area ID。删除一个相邻目标引用时，文件只改变 `adjacentAreaIds` 的选中项。只在搜索框清除目标名时，文件保持原样。

```json
{"before":{"id":"base:area:schale_main","adjacentAreaIds":["base:area:schale_library","base:area:schale_rooftop"]},"after":{"id":"base:area:schale_main","adjacentAreaIds":["base:area:schale_library"]}}
```

| 真实入口 | 接收的数据与操作 |
| --- | --- |
| IAS 左栏 `world-browser.ts::describeWorldExplorer`，Story 左栏的来源和搜索 | 使用目录的可读声明，搜索名称、ID、表和文件。明确打开传来源与声明，选中与筛选只更新左栏。 |
| `story-editor/property-options.ts::storyReferenceOptions`、`condition-reference-navi.ts::conditionReferenceChoices` | 先改 Story Transfer 和 Entry 关联剧情样板。选择时写 `transfer.storyId` 或 `storyId`，重新搜索或更换高亮不写。 |
| IAS 原拓扑查找 `runtime-editor/actions.ts` 的 `data-runtime-area-topology-*` | 查当前作者 Area。选项保留包与 Init，目标资格由 0475 检查，实际拓扑字段仍由 Area 持有。 |
| 通用定义弹窗 `data-working-definition-status` | 显示路径与字段指针。跳转打开该修订的工作文件。无法定位或已改 ID 时，提示重查来源。 |


## 4. 施工方案

### Step 1 · 搜索和声明回跳

接两种 Explorer 的现有搜索输入和打开命令。改名 Spot 与删除 Story 时检查搜索结果在该修订变化，搜索未启用包、同 ID 不同包和坏文件的健康分片。验证只改变左栏。交付搜索结果到声明打开的地址，引用选择器随后消费。

### Step 2 · 引用选取及诊断

迁 Story Transfer、Entry `storyId` 与 IAS 拓扑候选的查询。测试一个未启用目标可在作者层选中、但缺启用依赖时应用有定位诊断，重复 ID 无法凭字符串判定来源时保持冲突。删除目标保留原 ID 并显示断链，撤销恢复引用，失败保存保留内存修改。退掉这些消费者直接从 Registry 或旧草稿补候选的分支。其余领域专用选择器由各 Task 改接。

## 5. 依赖与施工边界

交付依赖 [[ai/plan/task-0458-author-world-resource-open|0458]]、[[ai/plan/task-0459-author-story-directory-resource-open|0459]]。不建设全仓索引、增量传播或按控件重新注册引用规则。各领域新增选择器由各自 Task 迁。

## 6. 验收标准

创建 Spot、改名 Story、删除引用目标各触发新修订。搜索与引用同次可见，候选组合缺失与作者可见结果可同时解释。坏文件定位与修复后索引回归可操作。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 让真实搜索入口和引用视图共享声明、诊断及来源。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。领域控件复用搜索／引用／诊断输入。0465 复用物理位置。
