# Task 0460 · 让作者搜索、引用及诊断定位到源文件

状态：待处理

## 1. 任务目标与范围

从作者搜索找到未应用定义，打开实际文件。在表单里查询出入引用和包依赖诊断。本切片对应 M04-B 的 P1c，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`definition-catalog.ts` 的 `createDefinitionCatalog()` 支持 `find()`、`candidates()` 与覆盖信息，`reference-index.ts` 已用 `DeclarationRef`、`ReferencePoint` 表达引用。工作台多处引用和搜索仍基于运行资料或领域组装，未统一消费这些结果。

## 3. 目标设计

复用修订级的 `DefinitionCatalog` 与 `ReferenceIndex`。结果含包记录、声明身份、文件路径与可用字段指针。作者可见集合与候选启用集分别解析。缺依赖、重名或来源损坏显式展示。诊断带真实文件位置。

## 4. 施工方案

改接 World 和 Story 已有搜索、至少一个 World 引用选择器和一个 Story 引用查看器，替换对应 Registry 取候选分支。缓存只随现有读结果生命周期，切换搜索词不重读包。

## 5. 依赖与施工边界

交付依赖 [[ai/plan/task-0458-author-world-resource-open|0458]]、[[ai/plan/task-0459-author-story-directory-resource-open|0459]]。不建设全仓索引、增量传播或按控件重新注册引用规则。各领域新增选择器由各自 Task 迁。

## 6. 验收标准

创建 Spot、改名 Story、删除引用目标各触发新修订。搜索与引用同次可见，候选组合缺失与作者可见结果可同时解释。坏文件定位与修复后索引回归可操作。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 让真实搜索入口和引用视图共享声明、诊断及来源。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。领域控件复用搜索／引用／诊断输入。0465 复用物理位置。
