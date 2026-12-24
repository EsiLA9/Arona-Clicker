# Task 0946 · 剧情预览、只读目录与门面收尾

状态：待处理

## 1. 任务目标与范围

把剧情预览从正式实例中迁到独立用例，完成故事领域收口。

## 2. 当前实现

GameInstance.previewStoryWithContent 约 178 行，story-directory-view、story-authoring 与编辑器预览消费不同资料。

主责索引 0946 共 4 条。基准路径样本 `src/arona-clicker/contracts/runtime/story-authoring.ts`、`src/arona-clicker/contracts/runtime/story-presentation.ts`、`src/arona-clicker/contracts/story/story-query.ts`。

## 3. 目标设计

预览用例获得指定版本内容、独立执行环境与只读报告。目录和可见性投影只读，正式 GameInstance 与 StoryService 不承载预览业务。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。迁移构建、运行、诊断及释放步骤，接回 0924 的编辑入口和运行时工厂。清理跨模块直取大对象的残留，复核故事门面规模。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/story-domain-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0945，只以本项实际消费的既有成果为前置。保持剧情定义、正式与重读语义、回执、奖励、Flag 和存档格式。复用 0880 的事件身份校验，不能由 UI 决定领域资格。

## 6. 验收标准

author-preview-run-storage、目录与重读回归通过。预览取消或失败不污染正式进度、订阅和作者草案。给出独立运行与真实 UI 两侧证据。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 迁移构建、运行、诊断及释放步骤，接回 0924 的编辑入口和运行时工厂。
- [ ] author-preview-run-storage、目录与重读回归通过。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
