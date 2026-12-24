# Task 0925 · 运行时编辑器动作按领域接管

状态：待处理

## 1. 任务目标与范围

使不同类别的运行时编辑动作可以独立修改、提交及回归。

## 2. 当前实现

runtime-editor/actions.ts 的 bindRuntimeDatapackEditorActions 约 312 行，另含 applyRuntimeEditorDraft、bindRuntimeInitAreaActions 等。

主责索引 0925 共 18 条。基准路径样本 `src/ui/runtime-editor/actions.ts`、`src/ui/runtime-editor/collection-prototypes.ts`、`src/ui/runtime-editor/collections.ts`。关联验证样本 `tests/engineering-modularization/current-operation-authoring.test.ts`、`tests/ui/runtime-editor/runtime-editor-payment-actions.test.ts`。

## 3. 目标设计

数据包动作、表单编辑、草案应用、导出与恢复分域。每个入口使用相同的权限与目标身份，宿主只装配需要的模块。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。追踪 launcher 到 actions、form、subdialog、persistence 的调用，按操作组提取处理器与表单转换，保留错误定位和草案校验。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/editor-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0924，只以本项实际消费的既有成果为前置。保留现有工程读写、三种版本、历史与工具跳转。测试使用隔离作者工程，不写真实工作稿。作者数据服务本身跨组交给 0933–0935。

## 6. 验收标准

创建、修改、校验失败、取消、重新打开及导出行为不变。runtime-editor-payment-actions 的同一操作无重复写入。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 追踪 launcher 到 actions、form、subdialog、persistence 的调用，按操作组提取处理器与表单转换，保留错误定位和草案校验。
- [ ] 创建、修改、校验失败、取消、重新打开及导出行为不变。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
