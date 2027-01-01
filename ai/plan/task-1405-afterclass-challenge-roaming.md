# Task 1405 · 恢复随机现场与被打断的行动

状态：待验收

C07-03 · [[ai/initiatives/afterclass-challenge-roaming/README|C07 Roaming 与 Story 接入]] · 承接 1404。产品与测试仅限 prototypes/afterclass。

## 交付

沿现有存储和恢复检查补可选快照。保存已确定对象、问题、关键局部数值、行动顺序、待提交意图及必要随机进度。重建派生查表，不用重开时的培养变化重掷旧队列。

不清档，不持久化函数和 Map，不复制完整世界或无限行动历史。

保存途中待离场条件与结局、已预留实例和行动游标，失效现场允许取消，不重抽或补发。

## 接入与验收

roaming-play.ts 的 playback、playbackToken、advanceRoamClick，roaming-events.ts 的 bind、valid、settleEvent，roaming.ts 的 complete、resumable，engine.ts 恢复。对照 roaming-play、roaming-recovery 和 roaming-journey 测试。

分别在首句、排队后、出牌后与提交失败时刷新，比对连续运行。旧档可读，失效配置局部停止；切线、暂停、失踪、活动失效、正式离场不串写或补发。

按[[ai/initiatives/afterclass-card-capabilities/challenge|总设计与验证约定]]复核实际调用方，记录测试入口、正常及异常结果、未覆盖项和本机检查点。沿用现有存档、调查和普通漫游。

## 施工记录

每次点击前后做 JSON 恢复对照。失效配置、队友离场、暂停、取消与失败后刷新已覆盖。

本机检查点 937c79f1。原型 32 文件 141 项及严格类型检查通过。Chrome 隔离现场固定路线与剩余精力 1，超时和双物品清洁均刷新续跑、自动离场再到下一处。特殊解额外指定技力和推荐率。Edge 启动退出。未做全仓回归、自然频率验收和本机写入故障注入。
