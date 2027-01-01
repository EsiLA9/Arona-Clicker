# Task 1368 · 区分语境命中、视觉覆盖与文案回退

状态：待验收

C02-02 · [[ai/initiatives/afterclass-card-semantics/README|C02 Skin 与场景语义]] · 前置 1367。仅限 prototypes/afterclass。

## 交付

把 skins.ts 的 tripThemeCopy 拆清语境判定与文案选择，保留原调用兼容。

按原卡身份匹配。活动与目标分开满足，具体度按两组去重后要求总数，平局按声明顺序。保留命中依据与显示来源。阶段保留实际效果、速度和代价，显式皮肤只覆盖显示。

## 验收

挥击在运动组显示挥击练习，棒球皮肤显示挥棒，资格相同。未知词回显不算命中。敏锐观察、仓促反击按原卡判资格，保留真实阶段。覆盖同级、重复词和零要求通用项。

按[[ai/initiatives/afterclass-card-capabilities/challenge|系列约定]]核验受影响的原型测试，记录实际差异、结果和未验项。

## 施工记录

matchVariant 按去重后的要求数比较，平局保留先声明者。resolveCardContext 分开返回规则、表现来源与语义。测试覆盖倒序、重复词、同级冲突及升级与低速阶段。

本机检查点 2175cd30。验证范围限 Afterclass，未跑主仓全套。
