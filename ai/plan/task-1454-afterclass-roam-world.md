# Task 1454 · 统一无图、软邻接与固定路线

状态：待处理

P08 · [[ai/initiatives/afterclass-roam-world/README|P08–P10 场所路线、发展与长程验证]] · 前置 P02、P07。仅限 prototypes/afterclass。

## 交付与迁移

兼容现有活动节点转移，新增无图直接选场所、软邻接调整权重和固定边限制。道中保留独立大小、精力、标签、事件池和回收资格。固定日常锚点不受自由漫游影响。

## 算法与边界

预览和执行共享候选函数。先按模式确定域，再过滤事实、禁入与玩家排除，最后应用软偏好和导演倍率并设上限。硬零始终为零。无图按实际场所关系抽一次，避免虚拟节点重复贡献。固定死路显示返回或离开，不越界随机跳转。仅执行时采样，沿原入口生成快照。

## 施工入口

roaming.ts routeEdges / routeSites / selectStep、roaming-catalog.ts Profile、roaming-navigation.test.ts 和 roaming-scale.test.ts。

## 验收

无边配置仍能漫游。软图等权两地加 2 倍偏好得到 2/3，固定图锁门时即使有钥匙预期也不可穿越。演示校园至走廊至储物间，走廊可独立完成事件。预览不耗 RNG，旧 Profile 与锚点回归。

通过 npm test -- --config prototypes/afterclass/vitest.config.ts 验证相关回归。保留可复现输入、预期和实际结果。

## 负责人补充裁定

固定路线与硬零永远优先于导演偏好；道中仍是场所。

## 施工记录

待施工。交付时记录修订、测试、偏差及未覆盖项。
