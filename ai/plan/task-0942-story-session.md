# Task 0942 · 运行身份、会话与状态转移

状态：待处理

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

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 列出现行状态和允许转移，沿 startStory、startCardStory、通道激活与清理迁出生命周期。
- [ ] 同学生相邻运行、同通道换 run、跨场景、取消与结束有对照。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
