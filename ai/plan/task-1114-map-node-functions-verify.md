# Task 1114 · 联合验收旧包转换、独立节点与多功能执行

状态：待验收

[[ai/initiatives/map-node-functions/README|节点功能迁移裁定]]

## 当前入口

现有测试以单动作地图为主。必须覆盖旧入口与新组合，避免只验证结构能加载。

## 目标与约束

使用纯信息图、两个独立条件的区域移动加开图、两项全局强化加世界线三组夹具，另保留 Base 世界根图、全能基建与扩展包。

## 施工与依赖

依赖 1112、1113。通过 npm test 覆盖 area-map-pack、atlas-layout、area-travel-commit、next-area-page-integration、lobby-selector-mount、neo-area-map 及 Schema 回归。浏览器验证 NEO→保存→导出重载→游戏，证据放 .test-artifacts/。同步 Wiki。

## 验收标准

检索生产端旧 action、actionCondition、atlasEntity 单值依赖，逐项说明兼容入口及无关同名字段。运行和编辑不得双读。验收身份稳定、条件隔离、空图与空功能区别、无信息泄露、无重复消费、旧包授权与导航不退化。

## 作者端联调要求

以 e95f583d 的实际 NEO 为对照，浏览器覆盖首次进入、功能插入与节点新建事件隔离、第二项条件和 Navi、快速切版、失败重试及保存重载。保留显式零高程与关闭的区别、裸图命中、缺图恢复、星座进退。确认普通区域图与星图均能从作者声明追踪到实际执行的功能键。

## 施工记录

已施工，详见 [[ai/initiatives/map-node-functions/acceptance|验收记录]]。已验证范围与尚未逐项验收的场景以该记录为准。
