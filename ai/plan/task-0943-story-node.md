# Task 0943 · 节点执行、输入与表现输出

状态：待验收

## 1. 任务目标与范围

让一种节点行为可以独立调整而不需要理解完整 StoryService。

## 2. 当前实现

story-node-player、story-node-action-host、story-node-presentation-host、chat-flow-service 与 story-press-random 对接运行时。

主责索引 0943 共 7 条。基准路径样本 `src/arona-clicker/contracts/runtime/story-node-playback.ts`、`b1796308:src/arona-clicker/runtime/story-node-playback.ts`（基准旧工厂，已退出）、`src/arona-clicker/services/story/chat-flow-service.ts`。

## 3. 目标设计

播放器仅依赖节点指令、当前会话与最小端口。表现输出、命令执行和随机读取分开，保留原输入令牌与事件顺序。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。按发送、选择、按压、移动和卡片分片接管。封闭类型穷举，独立动作可显式注册。检查自动推进与等待输入边界、失败后能否继续。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/story-domain-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0942，只以本项实际消费的既有成果为前置。保持剧情定义、正式与重读语义、回执、奖励、Flag 和存档格式。复用 0880 的事件身份校验，不能由 UI 决定领域资格。

## 6. 验收标准

story-press-resume 与真实选择、快速连点、旧 token、空 owner 样本验证一次输入对应一次推进，随机游标与输出序列一致。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 按发送、选择、按压、移动和卡片分片接管。
- [x] story-press-resume 与真实选择、快速连点、旧 token、空 owner 样本验证一次输入对应一次推进，随机游标与输出序列一致。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

### 第六组实施（基线 1ea99b26）

- `story-input-receipts.ts` 接管实际 submit/continue（正式与重读）的 busy、phase、token、world/run/channel/input 签名校验与 128 条回执保留。事务仍由 StoryService 执行；拒绝结算的末端重试不产生成功回执，已提交重读回执 detached + replayed；旧 token 不能落到新的 idle 请求。
- `story-node-input.ts` 接管真正的 advanceNode（调用者含用户提交和协调器自动释放）。保留 ack delivery/operation/result vs explicit input 的门控、index/id 选项有效性与条件校验、选择表现/option order、已读标记、lastChoice、因果链、sync 与结果顺序。函数只接收当前会话及明确的表现/续接/读标记/结果窄端口；播放器仍为唯一 cursor 权威，按压计数、随机读取、卡片/move 通过已有 StoryNodePlayer / ActionHost 的能力与动作分派，避免重复推进器。卡片续接仍经实际领域资格和生命周期租约，自动释放仍经当前 run 校验。
- 同组 action host 协作者移除了直接 StoryService 类型与对象传递，仅接 currentEntryOf/hasCompletedStory/requestEntry；纯表现延后判定迁到 story-presentation-effect-policy.ts 供真正消费者使用。删未使用的旧 `runtime/story-node-playback.ts`（无跟踪消费者、不作备用解释器）；正式 player、contract 保留。
- 基线直接 Vitest 7 文件 37/37（详见 0942 同组命令）。既有 press-resume 2/2：固定地址与五个 bit-exact 随机值、两次插入、冷开相同随机总数、拒绝篡改、旧 token 失败；真实 Next input ownership 5/5 包含旧 DOM/跨 channel 拒绝与真实选择只推进一次、旧选项不再写；story-replay-confirmation 10/10 含空 owner。新增正式与重读替换身份 2/2（0942）。中间并行运行 37/38，唯一尚未完成的断言为 0941 pump spy（已通知该负责人）；等整组验证。
- 不修改 DSL、随机算法、Flag、节点定义、存档格式及命令提交顺序；恢复/结算/队列由相应任务负责。待用户手工验收、整组完整回归。
- 最新整合定向复跑：直接 `node node_modules/vitest/vitest.mjs run tests/engineering-modularization/story-{lifecycle-identity,presentation-session,source-session,press-resume,effect-handoff,completion,arrival-follow-up,recovery-golden}.test.ts tests/ui/workspace/{next-story-input-ownership,story-replay-confirmation}.test.ts --maxWorkers=1 --silent --reporter=dot`，10 文件 46/46 全通过；此前 0941 spy 已经随整合修复。
