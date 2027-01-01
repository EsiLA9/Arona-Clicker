# Task 1363 · 统一角色默认卡与可选专属卡

状态：待验收

C01-02 · [[ai/initiatives/afterclass-card-capabilities/README|C01 卡牌基础能力与持有关系]] · 前置 1362。仅限 prototypes/afterclass。

## 交付

沿用 training.ts 的 innate、unique 和 roaming-check.ts 的 viewpoint。

让培养固定来源和出发装配共用基础卡读取。老师与学生均获五张基础卡，来源独立、不可禁用，仍受前置约束。保持三名学生原专属，允许新学生无专属。

## 验收

空专属夹具恰有五张基础卡，不产生空引用。显式错引能定位。改学生 0 的培养、属性或同行状态不影响老师六维与基础卡。无需新增正式学生。

按[[ai/initiatives/afterclass-card-capabilities/challenge|系列约定]]核验受影响的原型测试，记录实际差异、结果和未验项。

## 施工记录

training.ts 的 holdings 统一默认与可选专属，actorCards 为老师读取 viewpoint.stats。card-capabilities.test.ts 验证老师独立、无专属学生及未知引用。新学生只用夹具，未改正式名册。

本机检查点 8dc7062d。验证范围限 Afterclass，未跑主仓全套。
