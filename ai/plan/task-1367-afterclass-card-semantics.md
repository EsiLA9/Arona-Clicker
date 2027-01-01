# Task 1367 · 分离环境、场景与行为关键词

状态：待验收

C02-01 · [[ai/initiatives/afterclass-card-semantics/README|C02 Skin 与场景语义]] · 前置 1366，需另获 C02 授权。仅限 prototypes/afterclass。

## 交付

对照 card-rules.ts、skins.ts 与培养、Trip 调用，明确输入来自哪里。

保留 sceneKeywords 的组展开、allowsCardGroup 的任一命中、matchesKeywords 的全部命中。新语境只需活动词与可选目标词。背景供漫游路由，行为词来自真实卡，视觉皮肤单列。

## 验收

体育仓库修打印机时，运动背景不开放运动专属卡。机械目标不授予维修能力。词序和重复词不改变匹配。只满足组合中的一项不能命中。使用固定夹具，不建生成器。

按[[ai/initiatives/afterclass-card-capabilities/challenge|系列约定]]核验受影响的原型测试，记录实际差异、结果和未验项。

## 施工记录

card-rules.ts 的 CardContext 只接收活动与可选目标。保留 Trip 组资格任一命中。card-context.test.ts 验证背景不放行、要求不能跨来源补齐。

本机检查点 2175cd30。验证范围限 Afterclass，未跑主仓全套。
