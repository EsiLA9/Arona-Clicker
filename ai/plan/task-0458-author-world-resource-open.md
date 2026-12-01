# Task 0458 · 从作者文件打开未启用的 IAS 资源

状态：待处理

## 1. 任务目标与范围

在未启用包的工作文件中新增 Spot 后，从 IAS Explorer 直接找到、打开并查看它，游戏仍保持当前组合。本切片对应 M04-B 的 P1b-W，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`world-browser-provider.ts` 的 `worldExplorerNodes()`、`prepareWorldBrowseSeed()` 消费 `WorldCatalog`。`controller.ts` 与 `runtime-pack-source.ts` 中的 `runtimeWorldPack()` 以运行来源推断目标。`world-browser.ts` 的文件表单虽能写工作副本，资源打开仍可能受运行投影限制。

## 3. 目标设计

World 工具用工作文件派生 Init／Area／Spot 摘要与层级，来源标签显示包记录。区分资源身份与当前文件地址。固定包若具备当前作者读取输入，可以显式只读显示。运行来源单列。丢失父项仍能定位声明并提示。

## 4. 施工方案

以一个已登记但未启用的工作包为首个消费者，改接 World Provider 的目录、打开资格及实际文件定位。移除文件来源按运行 Mod 名推断的分支。用注册 Explorer 的现有选择与打开合同接线。

## 5. 依赖与施工边界

在 [[ai/plan/task-0461-author-field-autosave|0461]] Step 1 读写闭环通过后接入。提交后按 `recordId + table + id` 重新解析活动标签。当前来源被删、改 ID 或分片失效时显示原因及工作文件入口，保持同 ID 其他来源独立。实际新建、删除和父子资格由 0474、0475、0477 处理。只迁 IAS 资源浏览及打开，保持导航器组合、左栏选择和 Workbench 生命周期。

## 6. 验收标准

同 ID 的两条来源可分别打开。改名和删除后左栏更新。选择或筛选不会重建其他栏。删去活动资源后显示失效状态并可返回文件。Registry 仍保持旧值。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 将 IAS 左栏和打开请求接到包记录与工作文件。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。交给 0460 和 IAS 控件任务可打开的来源化资源。
