# Task 0941 · 请求调度、连锁启动与移交

状态：待验收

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

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 沿 effect 启动、失败、到达后续和链式启动提取调度策略与正式交接。
- [x] story-effect-handoff、story-effect-pump、story-arrival-follow-up 通过。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

组前基线 1ea99b26。覆盖 7 条：`story-effect-binding.ts` 保留精确 canonical 来源赢家+规则/可达文档绑定、原 byte 上限/queue limit 64；follow-up mount 保留 Area 匹配、active offer 与 optional passive 执行时点，使用 0940 独立资格谓词。

- `story-effect-request.ts` 接管正式 Effect rule-phase admission：world、目标、quarantine、嵌套与重读来源、请求 owner 与 Entry owner、Init、条件、重复、handoff limit、精确内容绑定均沿原顺序检查。只有全部通过才创建 requestId；completion tail 由 operationId+:tail 和 committed completionId/causal chain 建立请求，并复用同一 staging port。没有启动 player、提前消费或第二份队列。
- `story-effect-queue.ts` 真实替代 StoryService 的 wake/sweep/reentrancy/permit、retry gate、诊断与 detached bounded result ledger。正式队列仍由 PlayerState 等 CommandCommit 事务持有，enqueue/take/retry 各经窄 mutation port；只观察已提交通知唤醒。每轮扫描上限16、attempt上限8，按 owner+causal chain 的 live head，不阻独立项；一条显式输入至多授权一次 attempt；held source/condition、busy、known retry、indeterminate 保持原状态语义。旧 lease/world/timer fencing，失败持久化 gate 后封闭，诊断历史不授权重试；旧正式 completion/session identity 对账后才移除请求。dispose 清 timer/sweep，不丢 durable 队列。deferred transaction pendingStarts 与正式 effect 队列仍分离，前者已存进 cursor collection，两者仅共享 original bounded result ledger。
- `story-effect-handoff.ts` 真实执行一次 `story.effect.start` 命令：准备入口、检查 owner、必要时旅行、take exact request、历史 ID=request ID、同事务 stage 唯一执行 slot；已完成与 terminal 事实分别处理。CommandCommit 释放准备后才初始化表现；接受但表现失败不重新开播。StoryService 仅接会话所有者的 prepare/stage/initialize/close/observe 窄能力，无整个 service 转交。
- 测试中 spy 从被接管 StoryService.processCommittedStarts 调整到实际 Queue.prototype 同名过程，不改原断言：17 条 all-waiting 仍恰好 3 bounded slices；独立连接 cold boot 暂停一次泵后恢复 exact request，奖励/地图只一次。新旧生产入口均调用原公开命令，不另建假队列。

预检 `.test-artifacts/0940-0941-preflight.log` pump 12、handoff 4、arrival 2、relations 3、RNG2 等均通过，Entry Pool 超时另记。后测 `.test-artifacts/0940-0941-final-core2.log` 7 files/26 passed，exit 0、37.15s：8/16 上限、公平独立尾、explicit only、diagnostic eviction、已失效 lease 待新 wake、retry gate 记录失败不再执行、foreign winner/规则变更 held/回到原赢家后可恢复、IDB 重启地图只一次、optional arrival fault 不回滚到达且未兑现仍可后续启动。最终扩展后测 `.test-artifacts/0940-0941-final-all.log`：9 files，8 passed / 1 failed，36 passed / 1 timeout，148.74s；唯一失败仍为同一 Entry Pool 40s 超时（实际50.386s），其余 4 UI 断言通过；含最新正式请求、尾请求、handoff、completion 6 和 3 新资格测试，均通过。该超时不是断言失败，但不可算作全绿，已另起隔离重跑。

最终隔离重跑原超时项 `.test-artifacts/0940-entry-pool-isolated.log`：仅筛选原 `writes Entry activation, replay and identity commands to the owned declaration across files`，未改变 timeout 或断言，1 passed / 4 skipped（筛选），总67.57s，方法实际43.050s；此前同套其他4项均通过。整批仍记36/37+超时，但37项各自拥有实际通过证据。
