# Task 1364 · 合并教学与装备来源并区分前置

状态：待验收

C01-03 · [[ai/initiatives/afterclass-card-capabilities/README|C01 卡牌基础能力与持有关系]] · 前置 1363。仅限 prototypes/afterclass。

## 交付

统一 mountTraining 的 fixed、sourceFor、missingFor 与 travelBuild 的 owned、needs 判断。

按角色和基础卡引用汇集固有、教学与装备来源。grants 授卡，tags 满足前置。培养保留缺项，出发只带满足前置者。换装后重新派生，不另存持有表。

## 验收

同卡双来源仍为一个候选。逐件卸下只撤相应来源，缺工具仍显示已学。仅有标签不授卡。不同角色、世界线独立。同名但代价或消耗不同的动作按不同卡身份保留。

按[[ai/initiatives/afterclass-card-capabilities/challenge|系列约定]]核验受影响的原型测试，记录实际差异、结果和未验项。

## 施工记录

培养页和 travelBuild 共用 holdings，按基础卡保留来源和缺少标签。双装备加教学保留三条来源，卸装不撤销教学。无标签授权时只授卡不满足前置。原组资格仍由 Trip 判断。

本机检查点 8dc7062d。验证范围限 Afterclass，未跑主仓全套。
