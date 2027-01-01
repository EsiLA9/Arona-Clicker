# Task 1448 · 组合地域、发展与 Tag 内容池

状态：待验收

P02 · [[ai/initiatives/afterclass-roam-generation/README|P01–P04 漫游抽取与局部故事生成]] · 前置 P01。仅限 prototypes/afterclass。

## 交付与迁移

当前 modifier.pool 覆盖 site.pool。未配置组合的场所保持旧根、容量、锚点与大小。为办公室配置可替换的来源槽，地域、发展、环境、通用、偶遇示例为 30/15/25/20/10。发展先用条件样本，P09 接真实状态。

## 算法与边界

编译 Tag 到规则的倒排表，组合条件取一个必需标签索引后复核全集，无必需标签单列。访问时合并命中规则，按稳定声明序去重。同槽同一池默认只引入一次，显式叠加才累加，跨槽保留独立路径。硬排除先行，偏好倍率有上限，换皮不增加候选。动态事实与目标留给 P01。空槽移除后局部归一，根访问上限只计一次。

## 施工入口

roaming-catalog.ts 的 ordinary / festival、roaming.ts 场所创建、roaming-scale.test.ts、roaming-navigation.test.ts。

## 验收

室内与办公同时命中同池无双份权重，雨天与室外缺一不触发组合。五槽都合法时新增 20 个环境池仍只占 25%，发展槽空时地域占 30/85。打乱标签顺序结果一致，追加 5000 条无关规则不增加本次匹配扫描。

通过 npm test -- --config prototypes/afterclass/vitest.config.ts 验证相关回归。保留可复现输入、预期和实际结果。

## 施工记录

44b035e7：场所组合槽、标签索引与去重，局部扩展不改变来源槽概率。20k 五槽计数 4905/3992/6074/2065/2964（环境、通用、地域、机会、发展）；加入 20 环境池；复合 Tag 与无关候选扫描有直接测试。

固定产品修订 `0f04c655` 已全量复验；等待负责人手工验收。综合实机覆盖与未逐项验证范围见 [[ai/initiatives/afterclass-roam-world/delivery-review]]。
