# C07 Roaming 与 Story 接入

[[ai/initiatives/afterclass-card-capabilities/challenge|共同裁定、概率与成本约定]] · 1403–1405 · 待验收

一次对抗占用原 Story 的一个步骤，玩家可以继续点击，不开第二条剧情循环。

## 事件节奏与离场

- 普通事件沿用原节奏。带 challenge 的事件先绑定本次对象与问题，再显示首句。前文完成后，interaction.taps 每填满一次执行一个行动位，finishTaps 控制最后确认，两者范围 1–8。结局文案随最后行动显示，确认后统一结算，不额外点击离场。
- 场所精力归零只停止续抽，允许当前事件完整执行。老师精力归零结束本场对抗，保留后文。任一耗尽均在成功提交后立即清空 scene，保留 node、同行与夏莱坐标。失败时停留供重试。未耗尽按原池继续。
- 入口位于仓库门廊 workshop 的 service。roaming-content.ts 设置真实事件预算 20，challenge-sample.ts 设置行动点击数 2、结局点击数 1、能力来源、卡权重和分支成长。除尘巾可从 workshopFind 获取。未消耗的预留不改持有。当前仅有一个互动步骤，不嵌套。
- 现场快照跟随 RoamAction 保存。每步按本场卡组恢复执行器，不复制整个世界。外层沿用现有本机存储失败提示，页面内成功提交与浏览器成功落盘分开处理。

## 施工顺序

| Task | 原型编号 | 交付 |
| --- | --- | --- |
| [[ai/plan/task-1403-afterclass-challenge-roaming|1403]] | C07-01 | 从真实 Entry 进入一次持续互动 |
| [[ai/plan/task-1404-afterclass-challenge-roaming|1404]] | C07-02 | 一次提交结局、消耗与历史 |
| [[ai/plan/task-1405-afterclass-challenge-roaming|1405]] | C07-03 | 恢复随机现场与被打断的行动 |

## 接入点

roaming-play.ts 的 playback、playbackToken、advanceRoamClick，roaming-events.ts 的 bind、valid、settleEvent，roaming.ts 的 complete、resumable，engine.ts 恢复。对照 roaming-play、roaming-recovery 和 roaming-journey 测试。

## 交付证据

- 首句名字与参与对象一致。旧按钮和重复回调不能跳两步。多轮后外层 completed、冷却和场所消费只在原 complete 时前进一次。未耗尽时可继续当前池，耗尽时按上文离场。
- 消耗型特殊解只消耗绑定的那份，首例用除尘巾。注入最后一步失败，奖励、历史、正式物品和外层序号均不变，重试沿用原结果。普通失败可以正常提交，过期目标不替换。
- 分别在首句、排队后、出牌后与提交失败时刷新，比对连续运行。旧档可读，失效配置局部停止；切线、暂停、失踪、活动失效、正式离场不串写或补发。
