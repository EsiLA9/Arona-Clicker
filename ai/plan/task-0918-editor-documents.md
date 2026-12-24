# Task 0918 · 文档身份、版本、历史与保存

状态：待处理

## 1. 任务目标与范围

让编辑、版本查阅和迟到的保存结果都指向正确文档。

## 2. 当前实现

author-file-versions、author-view-save、author-editor-history、author-save-conflicts 与 pack-working-files 共同参与文档操作。

主责索引 0918 共 31 条。基准路径样本 `src/ui/controller/controller-author-adoption.ts`、`src/ui/workspace/author-declaration-controls.ts`、`src/ui/workspace/author-diagnostic-review.ts`。关联验证样本 `tests/engineering-modularization/author-action-receipt.test.ts`、`tests/engineering-modularization/author-editor-history.test.ts`。

## 3. 目标设计

用原文档身份统一来源版本、查看位置和改动归属。展示版本与可写工作稿分离，保存结果落在发起文档，切走后仍可接收。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。追一条加载、修改、撤销、异步保存、关闭和冲突恢复路径。把控制器散落的版本判断和回执处理迁回现有文档服务，保留历史和失败恢复。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/editor-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0917，只以本项实际消费的既有成果为前置。保留现有工程读写、三种版本、历史与工具跳转。测试使用隔离作者工程，不写真实工作稿。作者数据服务本身跨组交给 0933–0935。

## 6. 验收标准

三态切换重进仍记忆，历史态不写。切换中保存、冲突、失败重试、关闭脏文档逐项核对，旧回执不覆盖新工作稿。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 追一条加载、修改、撤销、异步保存、关闭和冲突恢复路径。
- [ ] 三态切换重进仍记忆，历史态不写。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
