# Task 1107 · 验收节点外观迁移与三端一致性

状态：待验收

[[ai/initiatives/map-node-art/README|节点造型与高程裁定]]

## 现状

既有 tests/ui/workspace/neo-area-map.test.ts、next-area-page-integration.test.ts、tests/ui/controller/lobby-selector-mount.test.ts 和 tests/data/area-map/area-map-pack.test.ts 是回归入口。

## 目标与施工

依赖前四项。从真实 NEO 编辑工作稿，保存并重新加载，比较普通地图、世界星图和作者预览。以相同外观输入排除业务遮蔽后对照核心几何。

## 边界与迁移

按测试约定运行 npm test 相关用例及 npm run check:schema。更新 docs/docs-830/05-domains/area-map-overview.md。对照截图和临时记录放 .test-artifacts/。

## 验收

覆盖无装饰图片、兜底圆、透明 SVG、底板与环、两种阴影共存、四种高程装饰、显式零与关闭。复核购买、移动、选择光效、星座视差及跨图返回。列出旧字段读取残留与未验项。

## 负责人补充裁定

对照：Base 显式迁移，第三方无隐含装饰；同倍率同参数三端主体几何一致；透明 PNG、合法缺失、加载失败与恢复（去重诊断）、独立系统交互、跨图演出中断均实际验证。

## 施工记录

定向回归 9 文件 76 项通过；追加发行、迁移/地图 3 文件 21 项通过。Schema、Base 内置与分发检查通过。真实 Chrome 场景 1085-neo-map-art 和 1082-map-art-motion-after-cycles 均通过，包括透明 PNG、缺图恢复、坏字节恢复、跨图反复演出/撤权。具体路径见专题 acceptance.md。
