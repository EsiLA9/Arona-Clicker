# Task 0944 · 完成、奖励与后续反应

状态：待验收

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

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 拆分完成判定、效果形成、事务执行和后续交接。
- [x] story-completion 及资源到账样本验证 Flag、奖励、历史、通知和后续次数。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

2026-12-25，接续 1ea99b26。原始主责三个路径全部核查，未新建第二份剧情进度、重复奖励条件或独立写入口。

### 真实调用链及职责

- StoryNodePlayer 的 completed → StoryService.handleTerminal/completeSession → `story-completion.ts` 中 `storyEnding`（根/终止/结算 Story、最后选择和实际 Entry）、`prepareFormalStoryCompletion`（worldProgressId + historyId、内容指纹、已有完成身份冲突或回执）、`commitStoryEnding`。正式用例仅此一处 `CommandCommit.execute('story.finish')`，通过工作态写入端口继续提交；未把业务交给 UI，也未把整份 StoryService/EffectEngine/Registry 透传给用例。Registry 使用明确的动态查表 getter，事务、写口、查询和 effect 调用使用绑定函数。
- `completion-effect-plan.ts` 先冻结、校验全部 numeric 值及合法目标，再按声明顺序执行：状态 effect 取得真实 receipt、triggerStory 仅在当前事务内提交 durable request、表现只记录 displayId/意图；合成有 ordinal 的 awards 和保序 presentation 数据。`story-rewards.ts` 保留唯一 first/repeat/conditional 选择、当前运行 visitedStoryIds 的 scoped 查询及 passive cooldown/block 写口。正式事务顺序仍为奖励条件/数值冻结 → 每条执行 → 生成结果表现步骤 → passive facts → `commitStoryCompletion`（历史、读状态、目录、区域投递、统计、storyCompleted 事件）→ 同事务准备 tail → 写入 ctx.facts() 作为 receipt；未移动/复制 MutationService 的提交授权规则。
- StoryService 持有唯一 session.finishing 及每 owner 完成结果缓存；只在成功后安装表现队列。Replay 跳过正式提交；既有 completionId 转为回执重放，不二次发奖。rejected 进入 terminal 等新 token 重试结算，indeterminate 保留故障不自动重试；已提交的表现失败保存 nextIndex/retry，恢复只续播未执行部分，不重发奖励或完成事件。`finishPresentation` 在 release 时验证父子 waitKey/return receipt 才复制被准许的 local Flags；关闭移除统一交由 0942 lifecycle.complete，完成通知与 0941 durable start 唤醒仍仅在表现交接后发生（不是 `storyCompleted` 刚提交就切走）。
- 现有 story-completion 测试保留 5 个全链入口，对真实 GameInstance 新增第 6 个：先到账 +7，后续数值表达式读的是全部发奖前的同资源 0（不是新到账 7），永久 Flag=`ready`，三个 effect receipt ordinal/origin/after/delta 顺序，重复原 token、重读、历史条数不重复。没有独立重算/模拟假回执。

### 对照证据

- 施工前从不可变 da80fa60 Git archive 隔离运行，下组 1ea99b26 对 `src/arona-clicker/services/story/` 及原有 `story*.test.ts` 路径无差异（`git diff da80fa60 1ea99b26 -- ...` 空）；`npm test -- story-completion story-effect-handoff story-effect-pump story-arrival-follow-up story-presentation-session story-press-resume story-source-session passive-story-rng resource-wallet-settlement r1-regressions-entry-pool r1-regressions-story-forms --maxWorkers=1`：11 文件、55/55。再把新同输入测试复制入旧源码快照，`npm test -- story-completion --maxWorkers=1`：6/6，作为明确旧行为黄金验证。
- 初次并行施工 after 同 11 套：53/55。两个失败均为 0941 测试 spy 已迁出的 `StoryService.processCommittedStarts`，不是完成奖励故障；0941 接手迁到实际 queue owner 后，其独立 7 套 26/26 通过。后续集成快照 `story-completion` **6/6**，另 story-effect-handoff、story-arrival-follow-up、story-press-resume 通过（这四套合计 14/14）。同次额外 0945 recovery golden 4 例因隔离快照漏复制 ai fixture 文件 ENOENT，补齐 ai fixture 后，刷新最新 Story 源码及 0941 已修 spy，`npm test -- story-completion story-effect-handoff story-effect-pump story-arrival-follow-up story-press-resume story-recovery-golden --maxWorkers=1`：6 文件、**30/30 通过**（最终集成快照，含前次两类阻塞）。
- `npx --no-install tsc --noEmit` 并行中本项源码无诊断；剩余诊断随 0945 测试 readonly 索引施工继续解决，在组末再次统一检查。日志位于 `.test-artifacts/0944-{before,golden-before,after,final,final-rerun,ts-prep}.log`。真实外部 UI 点击/原生浏览器与负责人验收不在本项隔离测试范围内；保留全量组验收和结构指标收口。
