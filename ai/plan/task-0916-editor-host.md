# Task 0916 · 编辑器宿主与工作台接入

状态：待验收

## 1. 任务目标与范围

使工作台可独立挂载、替换工具并退出，玩家控制器无需理解工具内部动作。

## 2. 当前实现

UIController.bindEditorWorkbench 约 239 行，editor-workbench、editor-workspace、editor-ribbon 和 workbench-documents 已承担部分职责。

主责索引 0916 共 17 条。基准路径样本 `src/ui/components/shared/active-editing-pack-picker.ts`、`src/ui/controller/editor-theme-controls.ts`、`src/ui/controller/workbench-documents.ts`。关联验证样本 `tests/engineering-modularization/author-integrated-buttons.test.ts`、`tests/engineering-modularization/pack-maintenance-entry.test.ts`。

## 3. 目标设计

编辑器工作台拥有挂载、工具注册、布局与释放，UIController 只负责进入、退出与必要环境提供。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。以正式 /game 编辑器入口追踪 Ribbon、工具栏、维护与调试绑定。将具体行为交给工具实例，统一切换前后释放。保留现有工具选择、主题与布局记忆。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/editor-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0915，只以本项实际消费的既有成果为前置。保留现有工程读写、三种版本、历史与工具跳转。测试使用隔离作者工程，不写真实工作稿。作者数据服务本身跨组交给 0933–0935。

## 6. 验收标准

反复进入工作台、切换工具和模式，动作单次生效。workbench-registration、editor-frame-geometry 与 author-integrated-buttons 行为一致。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 以正式 /game 编辑器入口追踪 Ribbon、工具栏、维护与调试绑定。
- [x] 反复进入工作台、切换工具和模式，动作单次生效。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

- /game 编辑器工作台真实挂载入口仍由 UIController.renderApp 触发，原 bindEditorWorkbench 变为显式 WorkbenchHostPort 组装。新增 editor-workbench-host.ts 自主拥有 shell DOM 的 capture guard、原生 Ribbon 命令守卫、工具/标签/资源事件路由、焦点提示、布局和观察释放。原 AbortController 在替换/关闭时退休，安装中抛错立即 abort；Pack organization 和世界声明 subscribe 仍按原顺序，单个注册失败不会遗留前序观察。实际打开、失败与回退仍通过原有工作台导航及事务方法，不把 Controller 或宽上下文交给 shell。
- author-maintenance-tool.ts 改为读取包目录、配置修订及活跃工具归属的显式端口，诊断与文件打开用已接线的作者文件/诊断能力，维持真实记录地址、无效选定和切换时释放。工作台版本、导航、布局记忆、主题与现有注册声明不变。本片其余原生布局、Ribbon、注册、Theme 控件、DOM 和渲染文件经检查保持现有职责；编辑器工具与文档事务的深层重构分别留给 0917/0918，未另外创建工作台实例或保存对象。
- 开工前 7 文件 23 项通过、author-integrated-buttons 1 项本来环境跳过。改后共享树实测先 22 项通过、1 项维护入口因并行删除局部端口变量而失败、1 项同样跳过；恢复真实 host 变量后，pack-maintenance-entry 和 author-maintenance-tool 独立 2 项通过（真实切换记录/布局、迟到报告/所有权）。新增 editor-workbench-host.test 验证局部注册失败的释放、退役 DOM 无动作、同一 shell 重挂一次动作。runtime-editor-bindings 与该测试同组 2 项通过。既有 workbench-registration 4 项、editor-frame-geometry 4 项、author-content-version-workbench 7 项均通过。真实浏览器、全部历史工程和全量门控待整组复核。

- 复跑命令：node node_modules/vitest/vitest.mjs run tests/engineering-modularization/{workbench-registration,author-integrated-buttons,pack-maintenance-entry,current-operation-authoring}.test.ts tests/ui/workspace/{editor-frame-geometry,author-content-version-workbench}.test.ts tests/ui/runtime-editor/runtime-editor-payment-actions.test.ts --maxWorkers=1 --silent --reporter=dot（共享树并行施工采用 CLI 以隔离日志）；维护页补跑 tests/engineering-modularization/pack-maintenance-entry.test.ts tests/ui/workspace/author-maintenance-tool.test.ts 2/2；最后窄宿主和表单两文件 3/3。
