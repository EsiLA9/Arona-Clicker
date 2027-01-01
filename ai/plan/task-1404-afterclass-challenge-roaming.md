# Task 1404 · 一次提交结局、消耗与历史

状态：待验收

C07-02 · [[ai/initiatives/afterclass-challenge-roaming/README|C07 Roaming 与 Story 接入]] · 承接 1403。产品与测试仅限 prototypes/afterclass。

## 交付

沿 playback 现有 next 副本、settleEvent、checkCommit、complete 提交。内部先记录并预留确切的消耗实例，立即从本场后续候选排除。终局一次复核并应用，未提交取消释放预留。

不另建事务服务。明确区分本场技力支付、正式持有变更和本机写入失败。

场所精力归零继续当前事件。老师精力耗尽结束对抗，仍播放结局。两者都在事件成功提交后立即离开当前场所，保留路线和队伍，无需额外点击。覆盖普通事件、最终一次点击归零、失败重试与非耗尽对照。

## 接入与验收

roaming-play.ts 的 playback、playbackToken、advanceRoamClick，roaming-events.ts 的 bind、valid、settleEvent，roaming.ts 的 complete、resumable，engine.ts 恢复。对照 roaming-play、roaming-recovery 和 roaming-journey 测试。

消耗型特殊解只消耗绑定的那份，首例用除尘巾。注入最后一步失败，奖励、历史、正式物品和外层序号均不变，重试沿用原结果。普通失败可以正常提交，过期目标不替换。

按[[ai/initiatives/afterclass-card-capabilities/challenge|总设计与验证约定]]复核实际调用方，记录测试入口、正常及异常结果、未覆盖项和本机检查点。沿用现有存档、调查和普通漫游。

## 施工记录

先复核再消耗，已修复提前消耗导致二次校验失败。最后一步故障注入、原地重试与防重复、末次点击归零和持有释放通过。

本机检查点 937c79f1。原型 32 文件 141 项及严格类型检查通过。Chrome 隔离现场固定路线与剩余精力 1，超时和双物品清洁均刷新续跑、自动离场再到下一处。特殊解额外指定技力和推荐率。Edge 启动退出。未做全仓回归、自然频率验收和本机写入故障注入。
