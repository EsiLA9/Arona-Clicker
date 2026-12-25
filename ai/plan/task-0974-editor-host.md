# Task 0974 · 迁出工作台安装与区域绑定

状态：待验收

## 1. 任务目标与范围

将工具栏、目录、栏目安装和释放交给编辑器宿主。

## 2. 当前实现

controller/controller.ts 的 bindEditorWorkbench、installWorkbenchRegions 与 workspace/editor-workbench-host.ts 分担挂载。

## 3. 目标设计

编辑器模块提供一次安装和对称释放，通用宿主只提供根与挂载确认。工具自带绑定器。

## 4. 施工方案

追踪 Ribbon、目录树、面板、主题监听和保留节点。合并到已有工作台宿主，迁移卸载及异常路径，移除游戏侧具体 DOM 查询。

列明共用宿主、工作台、工具三者各自创建并释放的资源。纯展示工具允许只提供内容。不得为其补齐整套页面导航钩子或持有游戏外壳。

## 5. 依赖与施工边界

顺序接续 0973，以实际消费的成果为前置。遵循 [[ai/initiatives/editor-application/README|本组设计]] 与 [[ai/initiatives/navigation-commit/runbook|连续施工总纲]]。以 controller/controller.ts 从 bindEditorWorkbench 到 openNextSystemService 之前的连续区段为调查起点。逐项查真实调用，拆开混合职责。禁止复制整个区段为另一个总控制器，或用完整 this 的闭包代替端口。

## 6. 验收标准

反复进入、折叠、换布局、退出后监听不累积。保留目录滚动与选择，区域安装失败后上一工具仍可用。

## 7. 工作项

- [x] 从实际消费者核对上述入口、状态归属和对应测试。
- [x] 将工具栏、目录、栏目安装和释放交给编辑器宿主，核查实际接线及旧路径去向。
- [x] 执行第六节对照，记录结果、差异和未验项。

## 8. 施工记录

EditorWorkbenchView 成为 shell/区域安装、资源对称释放、Chrome、焦点、滚动的所有者；候选栏绑定失败保留原 DOM，工作台挂载成功才确认。公共宿主只负责外层确认。 见 [[ai/initiatives/editor-application/verification]]。
