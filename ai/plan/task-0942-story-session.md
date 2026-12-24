# Task 0942 · 运行身份、会话与状态转移

状态：待验收

## 1. 任务目标与范围

让播放、替换、终止和重读的归属以唯一会话事实为准。

## 2. 当前实现

story-service.ts 与 story-node-session、story-playback-coordinator 共同涉及启动、替换、归属和释放。

主责索引 0942 共 3 条。基准路径样本 `src/arona-clicker/services/story/story-node-session.ts`、`src/arona-clicker/services/story/story-playback-coordinator.ts`、`src/arona-clicker/services/story/story-service.ts`。

## 3. 目标设计

每个会话仅有一个权威状态。协调者负责接纳、替换、终止和释放，播放器推进节点，门面只接收请求与返回正式结果。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。列出现行状态和允许转移，沿 startStory、startCardStory、通道激活与清理迁出生命周期。分清演出地点和正式 owner，避免控制端与播放器互调大对象。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/story-domain-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0941，只以本项实际消费的既有成果为前置。保持剧情定义、正式与重读语义、回执、奖励、Flag 和存档格式。复用 0880 的事件身份校验，不能由 UI 决定领域资格。

## 6. 验收标准

同学生相邻运行、同通道换 run、跨场景、取消与结束有对照。旧输入无效、订阅只释放一次，不产生幽灵会话。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 列出现行状态和允许转移，沿 startStory、startCardStory、通道激活与清理迁出生命周期。
- [x] 同学生相邻运行、同通道换 run、跨场景、取消与结束有对照。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

### 第六组实施（基线 1ea99b26）

- 唯一会话事实：`StorySessionLifecycle` 持有正式 owner slot、独立 replay channel 和已结束 replay identity 三份原有索引；同一正式隔离会话可以被两个索引引用，以对象身份判定当前会话（不复制播放器或会话）。StoryService 仅持只读索引视图；事务 install、恢复及结算分别经发布/移除/完成入口，未将提交权限移出原 CommandPreparation。
- 迁出 `installSession`、失败标记、`endSession`、完成关闭、通道激活、取消重读、全量退休、owner/通道/current 查询。正式运行先撤屏障再发布新 slot，旧 session 清理不能移除新 slot；独立通道先发布新身份再退旧屏障，续接子项取消时核对 parent/history。同一对象 closed 保证关闭一次，通知失败保留失败状态。scene 独立于正式 owner；原正式/重读移动的 owner 转移经 lifecycle 迁移索引，原出入区事务、实际移动和事件仍在领域组合点。
- 真实入口：startStory/startCardStory/replayStory/startReplayEntry、CommandPreparation.stageOwner（效果启动/被动启动）、clearCurrentStory/cancelReplayStory、activateOwner、存档发布及结算均接入同一索引。生命周期端口仅接收屏障结束、表现关闭/激活、通知、已提交启动唤醒、续接或已提交结束的窄能力；没有 StoryService 实例参数。
- 验证：变更前直接 Vitest 7 文件 37/37（story-presentation-session、story-source-session、story-press-resume、story-effect-handoff、story-completion、next-story-input-ownership、story-replay-confirmation）。新增真实 GameInstance + commands 的 `story-lifecycle-identity.test.ts` 2/2：同学生正式相邻运行，旧 token 不影响下一 run，分别只发布一次 ended；真实重读复用同 channel 后拒绝旧 token，重复 cancel 不再关闭旧运行，未产生正式完成记录。既有 UI workspace 测试覆盖新旧 run 同通道、不同 Area 的独立重读及不改变物理区域。中间集成运行 37/38，唯一失败来自并行 0941 pump 内部 spy 目标变更，已通知负责者并在整组重跑；不是会话断言放行。
- 保留理由：node player cursor、run/source、历史身份、场景、状态发布顺序及存档结构保持现状；未迁走 0941 启动队列、0944 奖励、0945 恢复验证。待用户手工验收及组级完整回归。
- 最新整合定向复跑：直接 `node node_modules/vitest/vitest.mjs run tests/engineering-modularization/story-{lifecycle-identity,presentation-session,source-session,press-resume,effect-handoff,completion,arrival-follow-up,recovery-golden}.test.ts tests/ui/workspace/{next-story-input-ownership,story-replay-confirmation}.test.ts --maxWorkers=1 --silent --reporter=dot`，10 文件 46/46 全通过；此前 0941 spy 已经随整合修复。
