# Task 0924 · 演出预览与编辑器门面收尾

状态：待验收

## 1. 任务目标与范围

保证预览有独立的开始与结束，并让故事编辑主控制器退回协调职责。

## 2. 当前实现

preview-view、scene-view、view、transfer-view 与 StoryEditorController 协调预览及主面板。

主责索引 0924 共 5 条。基准路径样本 `src/ui/story-editor/preview-view.ts`、`src/ui/story-editor/scene-view.ts`、`src/ui/story-editor/transfer-view.ts`。关联验证样本 `tests/engineering-modularization/author-preview-run-storage.test.ts`。

## 3. 目标设计

预览只接收指定版本的候选内容，拥有独立会话和销毁。主控制器保留组装与应用入口，运行实例创建在 0946 衔接。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。迁出预览请求、场景显示和终止恢复，清掉已转移的私有代理和重复刷新。汇总控制器剩余跨域调用及必要兼容入口。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/editor-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0923，只以本项实际消费的既有成果为前置。保留现有工程读写、三种版本、历史与工具跳转。测试使用隔离作者工程，不写真实工作稿。作者数据服务本身跨组交给 0933–0935。

## 6. 验收标准

预览中换文档、取消、启动失败与重新预览不污染正式存档或当前工作稿。通过 author-preview-run-storage，列明剩余大方法理由。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 迁出预览请求、场景显示和终止恢复，清掉已转移的私有代理和重复刷新。
- [x] 预览中换文档、取消、启动失败与重新预览不污染正式存档或当前工作稿。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

- 正式入口：Story / Entry 的试播按钮 → `executePreviewCommand` → `StoryPreviewSession.execute/run`。owner 自行选择工作文件、原型或历史版本候选，拥有 preview reader、launch、pending token、200ms 更新 timer、显示快照签名、返回 scroll/focus、decision/advance/restart/close。原控制器的相应私有状态和重复实现已删除。`binding-preview-reference` 与 authoring click 调用同一 session；`preview-view`、`scene-view` 保留纯投影，`view`/`transfer-view` 保留独立显示/传输职责。
- `prepareWorkingPreview` 是控制器向会话提供的来源租约和业务命令装配，继续使用现有 `createWorkingStoryAuthoringPreview`，不创建新的 Runtime、不持有正式存档写 API。来源守卫校验选择、版本 generation、浏览实例/state、record、Entry/Story id、recordEpoch、sessionId；同源后续工作稿修改不改已发布冻结候选，切换/关闭撤销发布资格。后到成功结果直接 close，不复活已关闭页面。并行请求被 pending token 限制；首次失败显示错误，失败的 restart 保留此前仍有效的预览，成功后释放旧实例，退出后恢复滚动与原按钮焦点一次。
- 原型同步请求也检查目标/版本是否仍为原来选中的来源，并捕获候选生成异常；预览关闭清除投影、会话、timer 与 pending token。预览不决策正式运行的存档行为，运行实例创建仍按 0946 后续边界处理。
- 与 0919/0920 的交接：来源变化回调退出预览，局部 binder 调用 `previewSession.active/decide`，不经原预览私有字段；面板实例与 source read/lease、保存、导航在其他本组 owner。保留主控制器 `refresh`（组装面板投影和恢复实际宿主定位）、`authoringClick`（既有目标/路由/工作文件协调，非预览逻辑）、`themeContentClick`（其自身编辑器生命周期）、Entry/文件的确认与提交（0918/0922 边界）等大方法。此项不声称其余方法已经全面分治；所有者短期兼容入口仅供实际调用。控制器基线 6439 行，本组并行拆分后继续下降，最终尺寸由组验收统一采样。
- 基线 3 文件/10 测试通过（同 0923）。新增 `story-preview-inspector-ownership` 验证异步取消/切换后候选释放、restart 失败保留与成功释放、关闭只恢复一次，且该会话未引入正式写接口；`r1-regressions-story-forms` 包含正式编辑器入口、冻结试播和返回定位；`author-preview-run-storage` 核对真实工作版本与运行记录。串行验证结果附下。

- 本片最终串行回归（Vitest `--maxWorkers=1 --minWorkers=1`）：`r1-regressions-story-forms` 5、`author-story-effective-relations-ui` 1、`story-preview-inspector-ownership` 3、`author-story-effective-relations` 2、`author-preview-run-storage` 1、`author-required-creation` 1，共 6 文件 13 测试通过。真实表单包含 Choice/节点/Entry 工作文件写回，关联 UI 测试包含未保存文件变化后反向链接和 Flag 表同步，真实试播包含冻结候选与原编辑器保留。未声称已逐项完成手工浏览器操作；全组编译、结构审计与浏览器由统一验收记录。
- 原生 Chromium 对照：b179 基线与本组完整重新构建产物（Vite 构建成功），使用相同 `--content-versions-proof`、同一 Chromium、独立端口与 profile；Story rail 的显式点击修正用于两边。两边均通过 A2 入口确认并播放 `ENGINE-PROOF-B2`、后续历史/当前版本混合试播、冻结候选及不采用正式存档的断言，最后都在第 757 行找不到 `[data-modal-action="undo"]`，无未捕获异常。此前过渡构建曾因旧 binder 仍读旧 preview 私有字段而停在等待条件决定；经完整重建已排除该假故障，不能称整个浏览器脚本全通过，历史 undo 阻塞在 b179 基线也可重现。
