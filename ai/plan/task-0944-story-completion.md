# Task 0944 · 完成、奖励与后续反应

状态：待处理

## 1. 任务目标与范围

把完成效果形成与实际发奖分开，保证仅在指定时机提交一次。

## 2. 当前实现

completeSession、completion-effect-plan 和 story-rewards 共同涉及完成标记、收益与后续入口。

主责索引 0944 共 3 条。基准路径样本 `src/arona-clicker/services/story/completion-effect-plan.ts`、`src/arona-clicker/services/story/story-rewards.ts`。关联验证样本 `tests/engineering-modularization/story-completion.test.ts`。

## 3. 目标设计

完成计划读取冻结事实，正式提交者决定结果，成功后一次性通知。失败、替换、重读和已完成请求保留各自语义。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。拆分完成判定、效果形成、事务执行和后续交接。复核提交前后可失败的步骤，禁止在多个模块复制发奖条件。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/story-domain-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0943，只以本项实际消费的既有成果为前置。保持剧情定义、正式与重读语义、回执、奖励、Flag 和存档格式。复用 0880 的事件身份校验，不能由 UI 决定领域资格。

## 6. 验收标准

story-completion 及资源到账样本验证 Flag、奖励、历史、通知和后续次数。重复完成和重读不重复结算。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 拆分完成判定、效果形成、事务执行和后续交接。
- [ ] story-completion 及资源到账样本验证 Flag、奖励、历史、通知和后续次数。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
