# Task 0973 · 建立编辑器应用入口并切断控制器互引

状态：待验收

## 1. 任务目标与范围

使游戏打开编辑器无需了解工具实现。

## 2. 当前实现

controller/workbench-documents.ts、story-editor/controller.ts 与 controller/controller.ts 形成含类型的依赖回路，先按当前图复核边类型。

## 3. 目标设计

工作台消费文档能力，具体编辑器实现这些能力。应用装配处创建工具和提供者，游戏只提供目标与必要的平台能力。

## 4. 施工方案

从文档注册、打开和退出反推最小输入输出。迁移首个真实 Story 文档路径，删除对游戏控制器类型的反向引用，同步复查再导出。

从 workbench-documents.ts 实际读取的字段和动作逐个检查。仅把 Pick<StoryEditorController, …> 换成对等的大接口仍然保留了原依赖。按文档注册、预览、工作稿使用方分别核实必要能力，优先复用已有文档协议。

## 5. 依赖与施工边界

顺序接续 0972，以实际消费的成果为前置。遵循 [[ai/initiatives/editor-application/README|本组设计]] 与 [[ai/initiatives/navigation-commit/runbook|连续施工总纲]]。以 controller/controller.ts 从 bindEditorWorkbench 到 openNextSystemService 之前的连续区段为调查起点。逐项查真实调用，拆开混合职责。禁止复制整个区段为另一个总控制器，或用完整 this 的闭包代替端口。

## 6. 验收标准

Story、World 均能进入退出。给出迁移前后依赖路径，消除该回路且无新增值环。工作台测试可用小型替身独立运行。

## 7. 工作项

- [x] 从实际消费者核对上述入口、状态归属和对应测试。
- [x] 使游戏打开编辑器无需了解工具实现，核查实际接线及旧路径去向。
- [x] 执行第六节对照，记录结果、差异和未验项。

## 8. 施工记录

EditorApplication 创建工作台、工具及文档注册；StoryEditorHost 不再引用 UIController，实际依赖检查不再报告原 controller→workbench-documents→story-editor→controller 混合环。迁移真实消费者及测试入口。 见 [[ai/initiatives/editor-application/verification]]。
