# Task 0976 · 迁移作者来源与运行内容采用通知

状态：待验收

## 1. 任务目标与范围

分开作者文件、工作稿和正式实例的管理权。

## 2. 当前实现

controller/controller.ts 的 worldAuthoringSources、controller/workbench-documents.ts 和 runtime-editor/actions.ts 连接文档与作者服务。

## 3. 目标设计

作者来源由编辑器侧适配，文件读写走已有服务，正式运行采用仍由 Runtime 裁定。应用只接收必要的刷新与重置通知。

## 4. 施工方案

逐条追踪当前编辑、上次可运行和上一大版本。迁移来源查询、保存回执投递与采用通知，按原文档身份收取延迟结果。

关闭页面只解绑展示。已发出的保存由原工程和文档接收结果，运行时采用由正式实例所有者确认。检查离开后完成、同 ID 不同工程以及回到同一版本三个时点。

## 5. 依赖与施工边界

顺序接续 0975，以实际消费的成果为前置。遵循 [[ai/initiatives/editor-application/README|本组设计]] 与 [[ai/initiatives/navigation-commit/runbook|连续施工总纲]]。以 controller/controller.ts 从 bindEditorWorkbench 到 openNextSystemService 之前的连续区段为调查起点。逐项查真实调用，拆开混合职责。禁止复制整个区段为另一个总控制器，或用完整 this 的闭包代替端口。

## 6. 验收标准

非当前版本只读。保存中切换文档后回执归原稿。保存成功但采用失败能看出差别，游戏实例和返回来源不被误换。

## 7. 工作项

- [x] 从实际消费者核对上述入口、状态归属和对应测试。
- [x] 分开作者文件、工作稿和正式实例的管理权，核查实际接线及旧路径去向。
- [x] 执行第六节对照，记录结果、差异和未验项。

## 8. 施工记录

WorkbenchAuthorSources 拥有不可变 ProjectRead、来源订阅、精确 revision 索引及失效释放；原始保存会话及三版本持有者不改变。真实三版本及 adoption 回执测试通过。 见 [[ai/initiatives/editor-application/verification]]。
