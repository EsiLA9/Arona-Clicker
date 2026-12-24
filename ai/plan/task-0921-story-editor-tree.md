# Task 0921 · 故事目录、关系与引用导航

状态：待处理

## 1. 任务目标与范围

让不同目录中的相同条目既保留导航来源，也共享正确的引用事实。

## 2. 当前实现

bindDirectoryInstance、directory-management、relations-model、linked-story-navi 等涉及多层目录与引用。

主责索引 0921 共 18 条。基准路径样本 `src/ui/story-editor/condition-reference-navi.ts`、`src/ui/story-editor/directory-instance.ts`、`src/ui/story-editor/directory-management-state.ts`。关联验证样本 `tests/engineering-modularization/author-linked-story-navi.test.ts`、`tests/ui/workspace/historical-entry-identity.test.ts`。

## 3. 目标设计

目录实例处理展开与选择，关系投影统一提供调用者、被调用者、归属与导航信息。引用跳转不修改文档内容。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。迁出目录事件、关系索引消费与路径恢复，复用工作台来源和版本。核查同 Entry 多归属、嵌套池和失效引用。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/editor-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0920，只以本项实际消费的既有成果为前置。保留现有工程读写、三种版本、历史与工具跳转。测试使用隔离作者工程，不写真实工作稿。作者数据服务本身跨组交给 0933–0935。

## 6. 验收标准

通过 author-story-effective-relations 与 linked-story-navi，验证同对象不同目录定位、历史版本关系更新、空引用回退和返回滚动。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 迁出目录事件、关系索引消费与路径恢复，复用工作台来源和版本。
- [ ] 通过 author-story-effective-relations 与 linked-story-navi，验证同对象不同目录定位、历史版本关系更新、空引用回退和返回滚动。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
