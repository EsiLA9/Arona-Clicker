# Task 0922 · Entry、文档、节点与编辑命令

状态：待处理

## 1. 任务目标与范围

把故事文档修改聚合成用户可理解且可以整体撤销的操作。

## 2. 当前实现

working-entry-commands、working-entry-fields、working-entry-outcomes、working-pool-editor、node-clipboard 与 authoring-model 已提供编辑能力。

主责索引 0922 共 12 条。基准路径样本 `src/ui/story-editor/author-story-analysis.ts`、`src/ui/story-editor/authoring-model.ts`、`src/ui/story-editor/authoring-view.ts`。

## 3. 目标设计

把入口、节点、池和剪贴板修改组织为领域编辑命令。命令返回明确变更和诊断，文档服务接收脏标记、撤销与保存，模板不自行修改源数据。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。沿 authoringClick 与各表单追一项增删改、复制和重排。聚合一次用户操作的历史与刷新，维持原引用约束、递归保护及失败撤销。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/editor-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0921，只以本项实际消费的既有成果为前置。保留现有工程读写、三种版本、历史与工具跳转。测试使用隔离作者工程，不写真实工作稿。作者数据服务本身跨组交给 0933–0935。

## 6. 验收标准

用隔离工程编辑 Entry、池、节点，执行撤销重做与重开。检查声明、引用和原有内容一致，非法操作不留下半写入。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 沿 authoringClick 与各表单追一项增删改、复制和重排。
- [ ] 用隔离工程编辑 Entry、池、节点，执行撤销重做与重开。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
