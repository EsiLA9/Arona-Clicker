# C01 卡牌基础能力与持有关系

[[ai/initiatives/afterclass-card-capabilities/challenge|系列总览与验证约定]]

## 一个问题：这个角色拥有哪些卡？

沿用 training.ts 的五张基础卡和既有专属、教学及装备。让培养页和 travelBuild 共用一处计算，输入当前角色与现有资料，输出每张基础卡的来源、缺少的前置和能否带出。结果随输入派生，不另存一份卡表。

- 老师和学生共享挥击、观察周围、搜索物资、保护队友、询问情况。分别授予，始终持有，不能人为关闭。老师固定视角，独立六维，学生允许没有专属卡。
- 按角色和基础卡引用合并等价来源。双来源保留两项依据、一个候选，不改概率。代价或消耗语义不同的行为使用不同身份。
- 装备授卡和提供前置标签分开。弱点狙击可以已持有却缺少远射装备。培养提示缺项，出发排除，不能因此删掉学习记录。
- 谁持有物品谁获得对应能力。当前只有老师持有，学生不借用。临时来源保留实例或剧情步骤，失效只撤此来源。C01 只验证读取与复核，正式扣除留待 C07。

场景匹配交给 C02，行动条件交给 C05。不建 Traits、逐场景学生卡组或能力池。

## 施工顺序

- [[ai/plan/task-1362-afterclass-card-capabilities|1362 · 锁定持有来源与出发基线]]
- [[ai/plan/task-1363-afterclass-card-capabilities|1363 · 统一角色默认卡与可选专属卡]]
- [[ai/plan/task-1364-afterclass-card-capabilities|1364 · 合并教学与装备来源并区分前置]]
- [[ai/plan/task-1365-afterclass-card-capabilities|1365 · 绑定漫游物品与剧情临时授卡]]
- [[ai/plan/task-1366-afterclass-card-capabilities|1366 · 验收培养、出发与临时来源一致性]]
