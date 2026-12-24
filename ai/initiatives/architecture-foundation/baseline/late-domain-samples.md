# 在拆分剧情、地图和作战之前留下的实际结果

b1796308 的独立副本中运行原有的 story-press-resume、map-step 和 operation-step 三套真实领域测试（11/11）。下列是从执行结果里读取的数值，不是对新实现写的猜测。数据随检查点保留；后续分别在第六/七组把同一真实入口与这些记录逐值对照。

- 剧情按键：保留原用例 seed/world/history/waitSequence/drawOrdinal，导出五次不同寻址的值。与原覆盖的两次插入、存档后恢复和伪造次数被拒绝配套。结果在 story-domain-decomposition/baseline/story-press.json。
- 地图：沿原 map-step 的同一结算样本，唯一额外输入是让随机种子的外部来源 Math.random 恒为 0.3125。逐项记录 AG-1 和 E1-GROUPED-1 的队伍生命、资源、步号及完整回执，包括原始执行顺序、行动随机状态、效果记录与来源。独立跑两遍，每个随机 UUID 按首次出现替换成同一符号（保留相等关系），除此之外字节相同；两种规则的结算不要求彼此相同。结果在 map-operation-decomposition/baseline/map-rounds.json。
- 作战：原 operation-step 的固定 seed=123，正式提交一次后读取开始/结束随机状态、实际轨道、消耗、状态与存档格式；原用例继续核对相同请求重放、不同请求冲突、严格恢复后不多发奖励。结果在 map-operation-decomposition/baseline/operation-settle.json。

这些记录没有覆盖所有事件、所有剧情或所有组合。后续独立校验不能调用生产者重新生成期待值。
