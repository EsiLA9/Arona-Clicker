# Task 1370 · 统一培养预览与调查卡面调用

状态：待验收

C02-04 · [[ai/initiatives/afterclass-card-semantics/README|C02 Skin 与场景语义]] · 前置 1369。仅限 prototypes/afterclass。

## 交付

统一 training.ts 的培养预览与 trip.ts 的卡面语境读取，保留各自的显示入口。

复用同一匹配结论。Trip 继续按原组、目标和行动规则过滤。保留缺装备提示、升级与低速阶段、展开和鼠标交互。切皮肤只更新显示，不重抽、不改队伍。

## 验收

同卡同阶段同输入在两处文案一致。切皮肤前后手牌身份、数量、数值、目标和可用性一致。换阶段保留原数值差异，无低速版不凭空补牌。新目标条件仅用夹具验证。

按[[ai/initiatives/afterclass-card-capabilities/challenge|系列约定]]核验受影响的原型测试，记录实际差异、结果和未验项。

## 施工记录

培养和 Trip 都将原卡名与实际阶段传入 tripThemeCopy。card-context、training、speed-play 等回归通过，Chrome 验证训练页挥棒、调查皮肤往返、目标位置标识与正常出牌。具体数值及低速行为由自动化核对。

本机检查点 2175cd30。验证范围限 Afterclass，未跑主仓全套。
