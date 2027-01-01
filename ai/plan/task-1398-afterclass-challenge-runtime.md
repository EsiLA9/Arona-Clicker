# Task 1398 · 从当前合法候选抽牌并绑定目标

状态：待验收

C05-02 · [[ai/initiatives/afterclass-challenge-runtime/README|C05 自动卡牌运行]] · 承接 1397。产品与测试仅限 prototypes/afterclass。

## 交付

准备时过滤适用性、来源、技力、正权重、有效目标与纯无效恢复。默认按局部基础权重结合重复衰减和情境调整抽取，可切回原权重，不另起隐藏手牌。绑定行动者、卡本体、阶段、目标和必要实例。执行前复核，不合法则跳过。

先跑通普通抽取，1401 在同一入口增加独立倾向。不得改动 Trip 的牌序或手牌消耗。

## 接入与验收

round.ts 的 behaviorOf、planRound，resolve.ts 的 resolveAction，roaming.ts 的 draw。先看 round.test.ts、resolve.test.ts 与 speed-play.test.ts，核对能否复用单动作执行。

技力不足和无目标卡不入候选。丢失来源不换同名物品；单方待机不堵住对方。相同种子和输入复现同序列，恢复不重抽已排定卡。

按[[ai/initiatives/afterclass-card-capabilities/challenge|总设计与验证约定]]复核实际调用方，记录测试入口、正常及异常结果、未覆盖项和本机检查点。沿用现有存档、调查和普通漫游。

## 施工记录

速度三模式、单卡抢先要求、权重与次数可调。出手时复核来源，物品丢失不换同名实例。待机解除重复衰减。

本机产品检查点 c33db6d2。challenge-runtime.test.ts 11 项、原型全套 31 文件 134 项及严格类型检查通过。未跑主仓全套，实际漫游、正式提交与界面留给 C07–C08。
