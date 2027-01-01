# Task 1365 · 绑定漫游物品与剧情临时授卡

状态：待验收

C01-04 · [[ai/initiatives/afterclass-card-capabilities/README|C01 卡牌基础能力与持有关系]] · 前置 1364。仅限 prototypes/afterclass。

## 交付

在 1364 的读取入口接受可选临时来源，复用 roaming-belongings.ts 的 Belonging。

物品按具体 ID、携带状态、持有者和明确字段条件授卡。老师持物，同行不自动借用。剧情只在指定角色和步骤有效。复核原绑定，不实施消耗、奖励或自动选牌。

## 验收

两件同名工具授同卡，绑定第二件后赠送它，旧绑定失败，第一件仍可重选。仍持有的工具不因 used 自动失效。剧情结束不撤教学来源。预览不改背包或学习记录。

按[[ai/initiatives/afterclass-card-capabilities/challenge|系列约定]]核验受影响的原型测试，记录实际差异、结果和未验项。

## 施工记录

TemporaryCards 显式接收持有实例、字段要求与剧情作用域。validItemSource 复核原 ID。测试使用真实生成的两件同名放大镜，转移其中一件不会改绑，used 不自动撤销能力。仅装配与复核，无自动扣物。

本机检查点 8dc7062d。验证范围限 Afterclass，未跑主仓全套。
