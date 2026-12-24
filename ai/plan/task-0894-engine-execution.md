# Task 0894 · 效果、事件、可见性与 Tick 边界

状态：待验收

## 1. 任务目标与范围

让产品替换一个触发反应时不必改动 Engine 的主循环。

## 2. 当前实现

effect、visibility、core/event-bus、system/tick-system 与 runtime/session-service 协同推进。

主责索引 0894 共 23 条。基准路径样本 `src/engine/core/event-bus.ts`、`src/engine/effect/affector-engine.ts`、`src/engine/effect/affector-text.ts`。关联验证样本 `tests/engine/effects/engine-witness.test.ts`、`tests/engine/effects/frames-runtime.test.ts`。

## 3. 目标设计

事件、触发、效果、可见性索引与时钟各自拥有唯一执行入口。Engine 只依赖明确环境与最小写端口，产品反应留在装配侧。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。沿一次 Tick 到触发、效果和通知追踪同步顺序。剥离跨域便利导入和重复订阅。审查随机源、计时器与注销，保留需要返回值的同步链。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/architecture-foundation/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0893，只以本项实际消费的既有成果为前置。沿用 scripts/check-architecture-boundaries.mjs 的已有保护，基础层不依赖产品实现。不得通过忽略内部引用或清空既有基线使检查通过。

## 6. 验收标准

用 tests/engine/effects 与 command-affector-integration 对照即时、定时、重复订阅和退出。相同输入不多发通知、不改变触发和随机顺序。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 沿一次 Tick 到触发、效果和通知追踪同步顺序。
- [x] 用 tests/engine/effects 与 command-affector-integration 对照即时、定时、重复订阅和退出。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

- 实际顺序（正式 GameInstance.tick）：CommandCommit 进入帧 → 开启定时效果 → 按声明的资源顺序读取该资源当刻产率、进账、立即发送 spotProduced → tick → 活跃效果 → 学生状态复核 → 统计 → frameSettled。同步规则和提交后观察者没有改成异步广播。EventBus 中先固定触发资格、执行维护、按票执行规则，再通知通配监听的次序未变。
- TickSystem 以前需要 GameNumSystem 类型；现在只读资源顺序和单项产率，只有单笔入账及发送产出事实的入口。宿主装配绑定具体服务，不转交整个数值和写入服务。TriggerSystem 不依赖 ConditionSystem / EffectEngine 类，仅能对本条规则求条件并执行其效果批次。产品专属反应仍归装配，回执与随机数不动。
- SessionService、离线窗口及升级预估共用 contracts/tick 的帧时长，不再为了一个常数载入生产结算器。可见性索引与底层事件订阅改读实际事件/条件声明。其余主责路径（规则票据、防重、定时授予、撤销、见证、文本与对应测试）已携带真实领域职责，保留原位。
- 迁移前在 Node 的效果、命令效果、主题与 progression 共 20 套 98 项通过。迁移后相同 20 套 98 项仍通过；独立新增 frame-yields 1/1，校验帧错不写、零产跳过、实际进账后下一项才读取。实际命令：node node_modules/vitest/vitest.mjs run --silent --maxWorkers=1 tests/engine/effects tests/engineering-modularization/command-affector-integration.test.ts tests/engine/theme tests/engine/theme-next tests/engine/progression。没有把这些测试当作真浏览器验收。
