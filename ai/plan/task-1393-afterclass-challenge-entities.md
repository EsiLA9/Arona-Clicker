# Task 1393 · 在原场所抽取中加入可选修饰

状态：待验收

C03-02 · [[ai/initiatives/afterclass-challenge-entities/README|C03 对抗实体与数值模型]] · 承接 1392。产品与测试仅限 prototypes/afterclass。

## 交付

沿 selectStep 选中附着后、route 之前抽取一次。地点可声明局部加权候选，包括无修饰。仅拼名、追加去重背景词，复用 draw 和 choose，保存到本次 SiteSnapshot。

禁止建立新 Area、全局修饰注册表或第五层抽取。

## 接入与验收

roaming-catalog.ts 的 compile、Place、Site 与 roaming.ts 的 selectStep、SiteSnapshot。对照 roaming.test.ts、roaming-edges.test.ts。

同一仓库可生成普通或昏暗版本，路由读最终环境；同一现场多条 Entry 不重新抽取。没有修饰声明时旧种子轨迹不变，正式坐标始终不变。

按[[ai/initiatives/afterclass-card-capabilities/challenge|总设计与验证约定]]复核实际调用方，记录测试入口、正常及异常结果、未覆盖项和本机检查点。沿用现有存档、调查和普通漫游。

## 施工记录

selectStep 在 route 前只抽一次地点修饰。测试用昏暗仓库改变路由，连续两条 Entry 复用同一现场，驻留坐标不动。无修饰的强制路线不消耗随机数，非法权重被拒。

本机检查点 eaedadbc。原型 challenge.test.ts 及全套 30 文件 123 项通过，严格类型检查通过。Chrome card-proof.mjs 复验原培养与调查。未接入对抗演出，未跑主仓全套。
