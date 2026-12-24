# Task 0916 · 编辑器宿主与工作台接入

状态：待处理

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

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 以正式 /game 编辑器入口追踪 Ribbon、工具栏、维护与调试绑定。
- [ ] 反复进入工作台、切换工具和模式，动作单次生效。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
