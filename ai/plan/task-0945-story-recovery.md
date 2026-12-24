# Task 0945 · 重读隔离、快照与恢复

状态：待处理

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

待施工。
