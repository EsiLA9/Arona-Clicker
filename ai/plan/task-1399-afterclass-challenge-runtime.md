# Task 1399 · 统一结算并输出单条行动记录

状态：待验收

C05-03 · [[ai/initiatives/afterclass-challenge-runtime/README|C05 自动卡牌运行]] · 承接 1398。产品与测试仅限 prototypes/afterclass。

## 交付

复用已有单卡操作语义，将目标推进、恢复、控制等样例操作映射到局部状态，未支持操作明确诊断。一次支付，记录双方前后值、实际阶段、显示名及状态。常规耗尽优先于最后一步超时。

不启动 Trip 页面、奖励或独立计时器。若原执行器强依赖调查状态，仅提取必要纯逻辑。

## 接入与验收

round.ts 的 behaviorOf、planRound，resolve.ts 的 resolveAction，roaming.ts 的 draw。先看 round.test.ts、resolve.test.ts 与 speed-play.test.ts，核对能否复用单动作执行。

固定样例覆盖正常成功、老师耗尽、跳过、超时与中止。中途结束立即取消后序行动。输出记录可重复读取，无额外支付。对照原调查的低速、代价和目标行为。

按[[ai/initiatives/afterclass-card-capabilities/challenge|总设计与验证约定]]复核实际调用方，记录测试入口、正常及异常结果、未覆盖项和本机检查点。沿用现有存档、调查和普通漫游。

## 施工记录

复用 resolveAction，保留独立技力与单次打断。成功、失败、超时、双方无牌、单方待机与末位耗尽已覆盖。

本机产品检查点 c33db6d2。challenge-runtime.test.ts 11 项、原型全套 31 文件 134 项及严格类型检查通过。未跑主仓全套，实际漫游、正式提交与界面留给 C07–C08。
