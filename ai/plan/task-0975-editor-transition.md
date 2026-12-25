# Task 0975 · 让工作台独立管理工具切换与浏览恢复

状态：待验收

## 1. 任务目标与范围

使编辑器内部切换不增加游戏历史。

## 2. 当前实现

controller/controller.ts 的 transitionWorkbench、restoreEditorWorkbench 与 workspace/editor-workbench.ts 的 switchView 共同参与切换。

## 3. 目标设计

工作台拥有活动工具、浏览实例与恢复记录。只有进出编辑器应用才经过游戏导航，内部挂载复用统一确认语义。

## 4. 施工方案

接管工具目标解析、文档准备、同实例复用与失败恢复。按项目、实体和版本核对恢复键，清理重复的游戏侧恢复分支。

区分切换工具、退出编辑器和正式关闭文档。首次挂载失败时不发布错误活动身份，已打开文档可在 DOM 解除后存续。不要用缓存整棵旧页面维持草稿。

## 5. 依赖与施工边界

顺序接续 0974，以实际消费的成果为前置。遵循 [[ai/initiatives/editor-application/README|本组设计]] 与 [[ai/initiatives/navigation-commit/runbook|连续施工总纲]]。以 controller/controller.ts 从 bindEditorWorkbench 到 openNextSystemService 之前的连续区段为调查起点。逐项查真实调用，拆开混合职责。禁止复制整个区段为另一个总控制器，或用完整 this 的闭包代替端口。

## 6. 验收标准

Story→World→Story 回到原选区与版本。首次点击即进入加载态，晚到响应不覆盖新工具，拒绝退出后文档仍可编辑。

## 7. 工作项

- [x] 从实际消费者核对上述入口、状态归属和对应测试。
- [x] 使编辑器内部切换不增加游戏历史，核查实际接线及旧路径去向。
- [x] 执行第六节对照，记录结果、差异和未验项。

## 8. 施工记录

EditorNavigation 拥有工具切换、工作台位置历史、延迟导航和来源恢复；外层改变只以捕获的 enter/restore 回执通知游戏。实际 Story/World 与工具、故障注入回归通过。 见 [[ai/initiatives/editor-application/verification]]。
