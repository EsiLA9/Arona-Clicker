# Task 0943 · 节点执行、输入与表现输出

状态：待处理

## 1. 任务目标与范围

让一种节点行为可以独立调整而不需要理解完整 StoryService。

## 2. 当前实现

story-node-player、story-node-action-host、story-node-presentation-host、chat-flow-service 与 story-press-random 对接运行时。

主责索引 0943 共 7 条。基准路径样本 `src/arona-clicker/contracts/runtime/story-node-playback.ts`、`src/arona-clicker/runtime/story-node-playback.ts`、`src/arona-clicker/services/story/chat-flow-service.ts`。

## 3. 目标设计

播放器仅依赖节点指令、当前会话与最小端口。表现输出、命令执行和随机读取分开，保留原输入令牌与事件顺序。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。按发送、选择、按压、移动和卡片分片接管。封闭类型穷举，独立动作可显式注册。检查自动推进与等待输入边界、失败后能否继续。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/story-domain-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0942，只以本项实际消费的既有成果为前置。保持剧情定义、正式与重读语义、回执、奖励、Flag 和存档格式。复用 0880 的事件身份校验，不能由 UI 决定领域资格。

## 6. 验收标准

story-press-resume 与真实选择、快速连点、旧 token、空 owner 样本验证一次输入对应一次推进，随机游标与输出序列一致。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 按发送、选择、按压、移动和卡片分片接管。
- [ ] story-press-resume 与真实选择、快速连点、旧 token、空 owner 样本验证一次输入对应一次推进，随机游标与输出序列一致。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
