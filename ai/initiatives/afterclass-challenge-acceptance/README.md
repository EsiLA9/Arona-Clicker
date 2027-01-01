# C09 内容与综合验收

[[ai/initiatives/afterclass-card-capabilities/challenge|共同裁定、概率与成本约定]] · 1407–1409 · 待施工

用真实内容证明默认事件能独立成立，局部扩充可产生有趣解法，并量化为此增加的成本。

## 施工顺序

| Task | 原型编号 | 交付 |
| --- | --- | --- |
| [[ai/plan/task-1407-afterclass-challenge-acceptance|1407]] | C09-01 | 交付三个可自然抽到的事件 |
| [[ai/plan/task-1408-afterclass-challenge-acceptance|1408]] | C09-02 | 核验概率、局部查询与有限结束 |
| [[ai/plan/task-1409-afterclass-challenge-acceptance|1409]] | C09-03 | 实机联验并停止交付 |

## 接入点

参考 roaming-acceptance.test.ts、roaming-edges.test.ts、card-proof.mjs 和 roaming-proof.mjs，先确认现有脚本覆盖范围。

## 交付证据

- 不改执行器仅加一条内联问题，证明未抽到时绝无附加卡或出口。列明物品合法取得与技能来源。新学生可用基础能力参与，普通解不依赖银弹。
- 按总设计报告理论值、实测和误差。展示推荐解因技力、时序或行动失效未打出的情形。无关数据扩大后固定场景结果一致、热路径访问量不随全库增长。纯治疗、空候选和重复控制有界。
- 固定种子重放、强制测试与无干预漫游分列。保留普通、银弹、意外、超时或失败、恢复及中断证据。报告失败、跳过、未覆盖及调参建议。不得把自动测试当成人工体验签收。
