# Task 0941 · 请求调度、连锁启动与移交

状态：待处理

## 1. 任务目标与范围

保证链式故事和效果请求不会提前消费、重复执行或失去恢复机会。

## 2. 当前实现

StoryService.processCommittedStarts、handoffEffectStart 与 story-effect-binding、story-follow-up-mount 处理排队和后续。

主责索引 0941 共 7 条。基准路径样本 `src/arona-clicker/services/story/story-effect-binding.ts`、`src/arona-clicker/services/story/story-follow-up-mount.ts`。关联验证样本 `tests/engineering-modularization/author-story-effective-relations-ui.test.ts`、`tests/engineering-modularization/author-story-effective-relations.test.ts`。

## 3. 目标设计

请求身份、调度顺序和可重试状态由单一队列拥有，接受请求、实际开始和完成分别有明确结果。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。沿 effect 启动、失败、到达后续和链式启动提取调度策略与正式交接。保留事务观察限制、深度保护和失败保留语义。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/story-domain-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0940，只以本项实际消费的既有成果为前置。保持剧情定义、正式与重读语义、回执、奖励、Flag 和存档格式。复用 0880 的事件身份校验，不能由 UI 决定领域资格。

## 6. 验收标准

story-effect-handoff、story-effect-pump、story-arrival-follow-up 通过。重复通知不双启，拒绝不误记完成，合法后续仍能启动。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 沿 effect 启动、失败、到达后续和链式启动提取调度策略与正式交接。
- [ ] story-effect-handoff、story-effect-pump、story-arrival-follow-up 通过。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
