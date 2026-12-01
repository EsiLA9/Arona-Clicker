# Task 0475 · 迁移 Area 的拓扑、进入条件与揭示

状态：待处理

## 1. 任务目标与范围

在 Area 表单编辑所属世界线、相邻区域、真实进入条件和访问揭示，验证四类配置保持各自含义。本切片对应 M04-B 的 E4b，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`AreaDef` 有 `initId`、`adjacentAreaIds`、`navigationMapId`、`quickPassage`、`enterEffects`、`enterCondition`、`reveal`、`onVisitReveal`。默认设施已接文件。现有 Runtime World 操作仍可能将复杂字段提交到运行草稿。

## 3. 目标设计

只写实际 `AreaDef`。导航图引用不等于相邻拓扑，获知信息不等于满足进入条件。使用当前合同与实际来源提供引用。若现有操作明确连带修改同包其他定义，用 0463 的一批提交。

## 4. 施工方案

按现有 Area 控件接其中尚未迁移的拓扑、条件、进入效果和揭示，更新作者投影并验证回退。标记正式接管后的原写入口退出。

## 5. 依赖与施工边界

交付依赖 [[ai/plan/task-0458-author-world-resource-open|0458]]、[[ai/plan/task-0460-author-search-reference-diagnostics|0460]]、[[ai/plan/task-0473-author-ias-shared-controls|0473]]。文件归属上线前按 [[ai/plan/task-0479-author-legacy-write-guard|0479]] 验证旧入口隔离。不迁 AreaMap 自身节点编辑，不改变移动、通行或可见性业务规则。

## 6. 验收标准

在两包里挑选候选 Area 与地图。修改相邻关系、清空进入条件、更新访问揭示。检查独立语义、工作文件和应用后可观察变化。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 接管 Area 的拓扑、访问条件与信息揭示。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。登记 Area 已迁字段和旧写路径，供覆盖审计。
