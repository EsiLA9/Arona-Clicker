# Task 1362 · 锁定持有来源与出发基线

状态：待验收

C01-01 · [[ai/initiatives/afterclass-card-capabilities/README|C01 卡牌基础能力与持有关系]] · 系列起点。仅限 prototypes/afterclass。

## 交付

对照 training.ts 的 mountTraining、travelBuild 和 trip.ts 队伍构造，锁定改造前行为。

用隔离培养档记录三名学生默认出发卡。选首位学生的弱点狙击，比较无远射装备与装备满足时的培养提示、持有和出发结果。另测教学与装备授同卡。

## 验收

分别指出未持有、缺装备和后续场景排除。已持有但不能出发属于合法状态。保存可重复运行的回归样本，记录原型基线与已有失败。本项不改玩法。

按[[ai/initiatives/afterclass-card-capabilities/challenge|系列约定]]核验受影响的原型测试，记录实际差异、结果和未验项。

## 施工记录

改造前全套 26 文件、104 项通过。b774e245 新增 card-capabilities.test.ts，单测 1/1 通过。学生 0 默认出发五张基础卡，另两人分别多深度调查、引导话题。弱点狙击缺远射时仍在培养页，装备满足后加入出发卡组。

本机检查点 b774e245。验证范围限 Afterclass，未跑主仓全套。
