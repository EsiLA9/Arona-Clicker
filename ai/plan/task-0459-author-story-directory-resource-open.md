# Task 0459 · 从作者文件打开 Story、Entry 和 Directory

状态：待处理

## 1. 任务目标与范围

在未应用的包中直接浏览并打开 Story、Entry 或 Directory，选中的包和文件可追认。本切片对应 M04-B 的 P1b-S，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`story-editor/controller.ts` 的 `getStoryPackSources()` 与 `packQuery` 仍供来源读取，已有工作副本分支使用 `workingDefinitionFiles()` 查故事和 Entry。目录管理混用工作文件行、包投影及目录实例。

## 3. 目标设计

`stories`、`activeStories`、`passiveStories`、`storyDirectories` 的声明及展示名从当前修订派生。目录的 `initId`、明确路径和自动分组分别使用当前定义及纯投影，标签保留资源引用与界面状态。

## 4. 施工方案

分别改接 Story Explorer、资源打开资格和 Directory 展示入口。沿文件身份重新定位 Entry 或目录。删除资源后让旧标签卡在明确失效状态，保留其他实例。保留独立 Preview 所用的固定输入入口。

## 5. 依赖与施工边界

交付依赖 [[ai/plan/task-0457-author-working-project-read|0457]]。只改目录和打开。复合表单、目录命令和试播内部迁移另有归属。

## 6. 验收标准

同名不同包、主动与被动 Entry、分片源、未启用包与已删资源均可明确区分。跨标签打开和返回保留原导航，不创建旧草稿。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 将 Story、Entry、Directory 的来源、树和打开资格接到作者文件。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。交给 Story、Entry 与 Directory 控件任务统一的打开上下文。
