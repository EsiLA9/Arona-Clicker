# Task 0479 · 封住已接管包的草稿、包库和热改写口

状态：待处理

## 1. 任务目标与范围

用接管工作副本的包从现有 Story、Directory、IAS 界面编辑时，任何旧草稿、直接改包和热改入口都无法成为第二写口。本切片对应 M04-B 的 M2a，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`runtime.ts` 已在部分入口查询 `workingCopies.owns()`，并有 `saveStoryAuthoringToPack()`、`saveStoryDirectoryToPack()`、`applyStoryAuthoring()`、`applyRuntimeWorldDraft()`、`applyRuntimeSpotMutation()`、`persistRuntimeEditingPack()` 等路径。`StoryDraftPersistence` 和 `RuntimeEditorDraftPersistence` 有独立存储键。

## 3. 目标设计

包已被工作副本接管时，写资格统一跟随实际包记录，未知来源拒绝猜测。JSON 或已迁专用控件可写。旧包库管理元信息及正式启用配置仍按其合同处理，工作文件控制作者内容。

## 4. 施工方案

逐个从现用菜单、键盘入口、直接命令和包管理追踪保护，修掉可绕过的路径。新接管的包隐藏相应旧动作，仍未迁移的控件清楚提供只读状态或通用文件入口。建立具名阻断矩阵用于后续验收。

## 5. 依赖与施工边界

依赖已交付的 0450–0455 与 0456 已有能力，可立即开工。保留仍有现用消费者的旧代码，最终删除归 0481。没有旧草稿导入与双写同步。

## 6. 验收标准

使用确有工作副本的包分别发起旧草稿保存、直接写包内容和热改请求。确认作者文件、包库内容和实际 Registry 均未被旧入口修改，并验证正式应用路径依然可用。

## 7. 工作项

- [ ] 补齐已接管包的拒绝矩阵并修复实际绕行。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。矩阵为领域任务上线和 0481 清理提供依据。
