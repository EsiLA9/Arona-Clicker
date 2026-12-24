# 工作台、故事编辑器与运行时编辑器分治

## 预期结构与结项依据

一份编辑会话下，来源和版本决定数据身份，文档决定脏状态与保存，目录负责定位，命令负责编辑，面板消费只读投影。区域绑定获得局部能力并返回释放函数。StoryEditorController 只组装实例、选择与生命周期，Runtime Editor 的动作按正式业务域组合。先把宿主从 UIController 分离，再逐块迁出编辑器行为。

重点处理 bindEditorWorkbench、StoryEditorController.bind、bindDirectoryInstance、authoringClick、syncSource、bindRuntimeDatapackEditorActions 和 bindRuntimeEditorCodexActions。有限的工具族可用显式静态表，模式和资格判断保留有含义的穷举。每迁移一组，移除旧事件监听和重新查询路径。

完成时应能独立修改目录、条件、Entry 和世界实体中的任一部分，不需要加载全部编辑器。保证上一大版本、上次可运行与当前编辑的选择记忆，非当前版本只读，统一声明、引用、Flag 与诊断来源。

## 施工边界

保留现有工程读写、三种版本、历史与工具跳转。测试使用隔离作者工程，不写真实工作稿。作者数据服务本身跨组交给 0933–0935。

先读 [[ai/initiatives/architecture-foundation/night-run|夜间施工总纲]]，按 [[ai/initiatives/architecture-foundation/coverage|TS 主责清单]] 的编号核查。正文给出最终责任和验收场景。允许自主调查后调整私有结构与切分粒度，保留稳定对外行为。上组为 [[ai/initiatives/ui-controller-decomposition/README|玩家 UI 应用控制与表现模块拆解]]。完成后继续 [[ai/initiatives/runtime-composition/README|产品装配、运行生命周期与数据服务]]。

## 模块切片

- [[ai/plan/task-0916-editor-host|0916 · 编辑器宿主与工作台接入]]
- [[ai/plan/task-0917-editor-navigation|0917 · 工具导航、目录与浏览实例]]
- [[ai/plan/task-0918-editor-documents|0918 · 文档身份、版本、历史与保存]]
- [[ai/plan/task-0919-story-editor-session|0919 · 故事编辑会话与编辑源生命周期]]
- [[ai/plan/task-0920-story-editor-bind|0920 · 拆解故事编辑器事件绑定]]
- [[ai/plan/task-0921-story-editor-tree|0921 · 故事目录、关系与引用导航]]
- [[ai/plan/task-0922-story-editor-model|0922 · Entry、文档、节点与编辑命令]]
- [[ai/plan/task-0923-story-editor-inspector|0923 · 条件、Flag 与属性检查器]]
- [[ai/plan/task-0924-story-editor-preview|0924 · 演出预览与编辑器门面收尾]]
- [[ai/plan/task-0925-runtime-editor-actions|0925 · 运行时编辑器动作按领域接管]]
- [[ai/plan/task-0926-world-editor|0926 · 世界、图鉴与实体编辑能力]]
