# Task 0945 · 重读隔离、快照与恢复

状态：待验收

## 1. 任务目标与范围

让中断恢复和真正重读分别保持正确的输入、随机与进度语义。

## 2. 当前实现

story-playback-snapshot、story-state 与运行时 session-restore-bindings 涉及恢复。replayId 也可能属于正式隔离演出。

主责索引 0945 共 4 条。基准路径样本 `src/arona-clicker/services/story/story-playback-snapshot.ts`、`src/arona-clicker/types/story-state.ts`。关联验证样本 `tests/engineering-modularization/story-press-resume.test.ts`、`tests/ui/workspace/story-replay-confirmation.test.ts`。

## 3. 目标设计

快照解析、合法性校验、会话重建与通道重新绑定按先后执行。重读不写正式进度，正式隔离演出按引擎现有规则恢复。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。在选择等待、按压中途和跨会话时捕获样本。将恢复准备与提交拆开，保留不支持恢复状态的处理及失败清理。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/story-domain-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0944，只以本项实际消费的既有成果为前置。保持剧情定义、正式与重读语义、回执、奖励、Flag 和存档格式。复用 0880 的事件身份校验，不能由 UI 决定领域资格。

## 6. 验收标准

暖运行与读档后下一步输出、游标、有效输入、奖励一致。过期或损坏快照不部分接管有效会话，重读退出恢复原来源。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 在选择等待、按压中途和跨会话时捕获样本。
- [ ] 暖运行与读档后下一步输出、游标、有效输入、奖励一致。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

- 原链路：GameInstance 当前存档/加载 -> StoryService.validateCursors（域预检） -> restoreCursors；StoryService 内联解析、owner 键、收据核对、输出/队列重绑，且逐个调用 restoreSession，候选 player 的重建在旧游标清退之后。实际新链路：StoryService -> StoryCursorRecovery.validateCursors / validateCursorSnapshot（shape、文档指纹、source、choice、press entropy、formal child/return receipt、queue/output/presentation） -> prepareSession 为每个 root/chat/child 克隆快照及重建 player/token -> 一次性清退旧 sessions -> StorySessionLifecycle.publishFormal/publishIsolated 和 publishPrepared 恢复原通道的 output/queue/presentation。保存使用同一 codec。唯一会话 map 仍由 lifecycle 维护；真重读从不进入正式快照，formal child 的 replayId 与历史/回执身份原样保留，新 runId 阻断旧 token。owner、childWaitKey/returnId 由相同函数生成与验证，未另造键。
- 无效 child/chat/press 等在任何旧 channel 被释放之前拒绝；真实 presentation 安装故障清理恢复中的 owner/queue/临时表现并终止，不伪造成功。Runtime candidate 原持久校验与单次安装仍负责整体隔离。Raw snapshot parser、types/story-state 和 session-restore-bindings 保持既有数据契约与 schema；不修改随机算法、重读收益资格或奖励。
- 黄金样本由施工前 da80fa60（当时第五组工作树、StoryService 未变更）真实 GameInstance 入口捕获，冻结于 baseline/0945-choice.json（choice wait、选择结果、奖励）、0945-press.json（按压中途、地址、后续随机数）、0945-nested.json（formal child running/returned receipt）。未在重构后再生成。story-recovery-golden 4/4：实际加载后分别推进选择/按压/子会话，核对 token、输出、随机、奖励与正式单次回执；新增损坏第二 owner 保留旧 root/child token，模拟真实 presentation 安装失败确认新会话及资源清退。
- 基准 6 文件 41/41（press/resume、completion、effect pump、handoff、presentation、真实 UI replay/目录）；施工阶段回归 44 tests 42 pass，2 项来自 0941 效果队列迁出后旧 spy 指向 service private method，已报主责施工者（保留原行为计数并改为真正 queue 入口，待其最终结果）。生命周期接线后独立 recovery/press/completion 3 文件 11/11（0944 同时新增完成测试）；新增失败清退测试后 golden 4/4。最终全组 tsc/架构与原生浏览器由汇合验收，不虚报已完结。
