# Task 1403 · 从真实 Entry 进入一次持续互动

状态：待验收

C07-01 · [[ai/initiatives/afterclass-challenge-roaming/README|C07 Roaming 与 Story 接入]] · 承接 1402。产品与测试仅限 prototypes/afterclass。

## 交付

新增可达样例，沿现有 selectStep → bind 在首次台词前确定目标。RoamAction 可选保存局部对抗进度，普通事件保持原路径。让 playbackToken 包含行动游标，沿原点击节奏逐步播放，终局返回原故事。

保留原 repair 及普通判定样例，不用事件 ID 大串分支实现新内容。

沿用 Click 蓄积，每次填满执行一个行动位。前文、行动和结局节奏独立，支持事件配置。首版每个事件一次互动，不嵌套。保留旧 repair，仓库门廊增加打印机事件。

## 接入与验收

roaming-play.ts 的 playback、playbackToken、advanceRoamClick，roaming-events.ts 的 bind、valid、settleEvent，roaming.ts 的 complete、resumable，engine.ts 恢复。对照 roaming-play、roaming-recovery 和 roaming-journey 测试。

首句名字与参与对象一致。旧按钮和重复回调不能跳两步。多轮后外层 completed、冷却和场所消费只在原 complete 时前进一次。未耗尽时可继续当前池，耗尽时完成事件再立即离场。

按[[ai/initiatives/afterclass-card-capabilities/challenge|总设计与验证约定]]复核实际调用方，记录测试入口、正常及异常结果、未覆盖项和本机检查点。沿用现有存档、调查和普通漫游。

## 施工记录

仓库门廊新增 service。固定 1–100 种子仅指定事件，默认老师单人普通完成 49、精力耗尽 20、超时 31。首轮旧测试假定尚未接入和额外离场点击，已修订。

本机检查点 937c79f1。原型 32 文件 141 项及严格类型检查通过。Chrome 隔离现场固定路线与剩余精力 1，超时和双物品清洁均刷新续跑、自动离场再到下一处。特殊解额外指定技力和推荐率。Edge 启动退出。未做全仓回归、自然频率验收和本机写入故障注入。
