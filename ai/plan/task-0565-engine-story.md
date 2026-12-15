# Task 0565 · 剧情完成事实、首次奖励与表现重试

状态：待处理

## 1. 任务目标与范围

让剧情完成后即使展示失败也不会再次发奖。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/task-0537|审查 0537]]。

## 2. 当前实现

completeSession 同时维护 finishing、settled、completionRecorded 和奖励回执，特殊分支按根故事结算。

- `src/arona-clicker/services/story/story-service.ts`，直接引用见 `src/arona-clicker/runtime/runtime-wiring.ts`
- `src/arona-clicker/services/story/story-rewards.ts`，直接引用见 `src/arona-clicker/services/story/story-service.ts`

## 3. 目标设计

明确 Entry 决定奖励来源，结算故事决定首次，播放会话决定本次推进。将已检查、业务已提交、表现待恢复分开。完成事实与奖励回执共同确定已生效范围。

正常播放、续接、子剧情、重播共用结算判定。恢复先查已提交事实，缺少可靠结果时禁止盲目再跑效果。重播只恢复允许的表现，不能重取首次奖励。

## 4. 施工方案

将通知与后续跳转移出业务提交，删除把全部 finishing.error 映射为可重试 PlaybackFailed 的分支。对中途多个奖励的部分提交明确补偿或逐项回执。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0563-engine-command|0563]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0567-engine-resume|0567]]、[[ai/plan/task-0594-ui-sessions|0594]]。

## 6. 验收标准

通知抛错后立即存读档、重复推进和重播，完成日志与首次奖励各一次。第二项奖励异常时第一项不得重复。未完成退出不产生完成记录。

定向回归从 `npm test -- tests/engine/story/story-reward-receipts.test.ts tests/engine/story/story-rewards.test.ts` 开始。

## 7. 工作项

- [ ] 收拢完成状态及奖励凭据。
- [ ] 贯穿嵌套、失败、重播和恢复。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
