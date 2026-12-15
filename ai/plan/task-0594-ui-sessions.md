# Task 0594 · 会话恢复、冲突与表现补放

状态：待处理

## 1. 任务目标与范围

明确区分继续、刷新、重试与补看。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0540|审查 0540]]。

## 2. 当前实现

剧情结束、地图商店和行动确认均可能收到旧输入或已提交结果，按钮状态无法证明提交事实。

- `src/ui/controller/controller-actions-story.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/controller/controller-actions-operation.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/controller/controller-events.ts`，直接引用见 `src/ui/controller/controller.ts`

## 3. 目标设计

命令绑定会话、步骤和输入。重复回执只恢复显示，旧版异输入提示刷新当前步骤。剧情已完成时只补表现，地图与行动分别显示当前可做选择。

读档失败区分可挂起和整局拒绝。给出缺失来源、能否继续和返回位置。定义恢复后重新检查，禁止擅自把玩家导向同名活动。

## 4. 施工方案

按 0565–0567 的结果接线，删除失败自动重发、恢复时再次领奖和将最新结果当新成功的路径。表现仍由各玩法自己实现。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0565-engine-story|0565]]、[[ai/plan/task-0567-engine-resume|0567]]、[[ai/plan/task-0579-ui-dispatch|0579]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0600-ui-accept|0600]]。

## 6. 验收标准

双击、过期命令、切页返回、缺活动恢复、剧情通知失败重开各验证一次。检查余额、奖励、随机步及实际焦点。

定向回归从 `npm test -- tests/ui/workspace/operation-workspace.test.ts tests/ui/gameplay-b/gameplay-b-map-workspace.test.ts tests/ui/story/story-ending-navigation.test.ts` 开始。

## 7. 工作项

- [ ] 让操作区按会话结果选择动作。
- [ ] 贯穿重试与恢复后的表现。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
