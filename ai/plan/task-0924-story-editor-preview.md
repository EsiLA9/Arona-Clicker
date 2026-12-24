# Task 0924 · 演出预览与编辑器门面收尾

状态：待处理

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

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 迁出预览请求、场景显示和终止恢复，清掉已转移的私有代理和重复刷新。
- [ ] 预览中换文档、取消、启动失败与重新预览不污染正式存档或当前工作稿。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
