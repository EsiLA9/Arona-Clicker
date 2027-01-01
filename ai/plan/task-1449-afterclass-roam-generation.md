# Task 1449 · 条件随机器与可恢复的局部对象

状态：待验收

P03 · [[ai/initiatives/afterclass-roam-generation/README|P01–P04 漫游抽取与局部故事生成]] · 前置 P02。仅限 prototypes/afterclass。

## 交付与迁移

复用现有对峙的对象与问题匹配经验，让普通事件生成名字、对象、状况和隐情。只给共享模板正式键，实例沿用 action.serial，局部槽按模板内短名引用。

## 算法与边界

按声明顺序只读已绑定槽，拒绝前向引用。按对象与局部 Tag 过滤状况，再生成隐情。必填槽先检查可完成性，剪去无解前缀，保留可行兄弟原权重，禁止按后续组合数放大对象概率。按影响后续的槽值记忆可行性，限制深度与展开量，超预算明确报告，提供手写安全版本或排除此模板。可选槽为空就跳过。绑定一次保存结果与局部 Tag，回复 RNG 单独使用。

## 施工入口

roaming-content.ts Episode、roaming-events.ts bind、roaming-challenge.ts、challenge.ts、roaming-replies.test.ts。

## 验收

打印机可卡纸，空调不可卡纸。一个对象有 10 个合法问题、另一个仅 1 个时等权对象仍各半。覆盖无解、缺省、局部标签不外泄、预览不变种、存读后名字与卡面一致。给出一份只增数据就可加入的新机器样例。

通过 npm test -- --config prototypes/afterclass/vitest.config.ts 验证相关回归。保留可复现输入、预期和实际结果。

## 负责人补充裁定

共享模板仅使用局部键；没有合法对象默认不得抽取，允许明确声明无目标结果的探索。

## 施工记录

44b035e7：条件局部抽取先过滤死前缀，再冻结本事件对象、名、Tag；对象权重不受续选项数量影响。真实 Edge 固定种子绑定校刊打印机/墨盒偏移/接头松动，续读保留。

固定产品修订 `0f04c655` 已全量复验；等待负责人手工验收。综合实机覆盖与未逐项验证范围见 [[ai/initiatives/afterclass-roam-world/delivery-review]]。
