# Task 0565 · 剧情完成事实、首次奖励与表现重试

状态：进行中

当前进度：结算入口已替换，恢复联合验收未完。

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

首轮将 Story 点击的业务结算接入 0563。实际 Entry 决定规则和读状态，结算故事决定世界内首次，historyId 与 worldProgressId 构成完成身份；完成回执记录匹配条件、实际授予、事实及 operationId。事务内计算和写入，同一奖励失败全退；事务外才出表现。正式推进 token 区分同输入回放和替换输入冲突；没有 token 不冒领最新游标。源于同一完成事件的镜像展示不再生成第二份收益。

已以真实 GameCommands 验证两个 Entry 共享结算故事、通知失败继续业务、同 token 回执、重播、第二奖强制规则失败和仅重试终局。测试见 tests/engineering-modularization/story-completion.test.ts。父子续接专项、被动池原始字游标、尾推及 0570 的稳定 reaction 票、0576 Chromium 合测仍在进行。

补测：模拟第二个表现动作连续失败两次，第一动作不重复；保存结算回执及表现下标，重新打开后只再执行故障表现，两个资源、回执和完成事件不重播。父子接续固定接受时允许透传的旗标，父游标更新前不关闭子表现。当前 v4 持久化、真实嵌套夹具仍待联合验证。

正式采用恢复回归：暂停的世界时钟与已发布实例的剧情播放器分别恢复。验收使用实际采用存储和 GameCommands，重开后正常完成两个新 Entry，奖励各一次且两次之间回到空闲；世界帧数仍原值、未启动 Tick。未采用候选继续保持演出暂停；进入作者工作台或丢失实例权限时关闭自动剧情推进。

Entry 反应使用真实 Entry 与声明 reaction ID 的注册票，当前完成事件先取旧票，不能触发由自己刚建立的反应；下一次真实完成会消费符合条件的票。角色尾推在父剧情事实提交内登记，等原演出释放才开下一 Entry，不通过重复奖励重聚合。组合测试九项通过，涵盖同一 Story 两个 Entry 的反应边界与真实尾推异步接棒。

被动池的实际选择移除环境随机默认。世界内独立游标仅在成功打开所选 Entry 时前进；无候选、已有播放、旧世界参数均不前进。当前 v4 锁定种子、算法和游标，重开后下一真实选择与不中断的对照一致。新验收 tests/engineering-modularization/passive-story-rng.test.ts 已通过。
