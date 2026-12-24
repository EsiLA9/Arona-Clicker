# 第五组：从真实运行中留下的两份对照

来源是本轮本机存下的 b1796308（与 d645bce8 相同的产品源码）。在其隔离副本中，运行原有用例，在正常入口结束时读取实际结果，保存为两个 JSON。没有从改后实现生成期待值。

- **旅行中途失败再重试**：到达规则故意失败，返回 rejected/rule-fault；故障解除，正式提交一次到 B，首访成立、生成一次请求、观察者只看到一次 B。此刻微任务尚未启动剧情，随后原用例继续检查它才开始。见 travel-fault.json。
- **付费连续抽三次，第三次失败**：前两次已经实际提交，交易报告停在第 3 次。检查 5 次取样位置、每次已提交游标、剩余余额/重复角色碎片，以及每个实际入账账户、量和反应的顺序。只有自动生成的操作 UUID 改为符号，同一位置仍需满足既定格式和末尾步号；数值、排序、角色/钱包归属没有忽略。见 gacha-prefix.json。

复跑：node node_modules/vitest/vitest.mjs run tests/engineering-modularization/area-travel-commit.test.ts tests/engineering-modularization/gacha-settlement.test.ts --minWorkers=1 --maxWorkers=1 。迁移前这两个文件 9 项全过；加入比对后、动相关业务算法前，仍 9/9。组末再运行并记在总检查点。它们不覆盖所有支付、恢复与平台故障。

原版游戏入口在本次云端 Chromium 上能从星图进入夏莱、推进两帧、存档并冷启恢复同一进度、离线实收 36、停放/撤销轮次再开新局；未触碰个人浏览器记录。组末用相同命令、隔离 Profile 重新对照。
