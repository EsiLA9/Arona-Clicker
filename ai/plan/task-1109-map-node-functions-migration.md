# Task 1109 · 转换旧动作、条件、引用及 Base 数据

状态：待验收

[[ai/initiatives/map-node-functions/README|节点功能迁移裁定]]

## 当前入口

Base 的 base-datapack-source.ts、world/atlas-maps.ts、作者 reference-index.ts 和 registry/runtime-content-reference-rules.ts 都涉及单动作。

## 目标与约束

按专题迁移表在既有输入入口一次归一。导入、工作稿、历史版、Base 与开发样例共享规则。规范输出只写新结构，旧文件浏览无写入。原始诊断须能映射旧字段，多个功能的引用明确到具体项。

## 施工与依赖

依赖 1108。同步真实作者源、Base 分发包及受影响样例。按 schema-sync 执行 npm run gen:schema、npm run check:schema 和规定测试。确保同版本旧包在新 Schema 拒绝前先转换，禁止手改生成物。

## 验收标准

旧 ZIP→导入→导出→重读两次，核对目标、条件、ID、高程、图片、星座、边与引用位置。混写冲突不能静默吞掉，缺目标有精确诊断。

## 作者端联调要求

src/data-services/authoring/reference-index.ts 仍以正则匹配 nodes[i].action.areaId/mapId，须连同 runtime-content-reference-rules.ts 的目标、条件路径迁移。覆盖四种目标、第二项条件引用及重排后路径更新。物理路径用于诊断，写入用稳定键。历史只读归一不得弄脏源文件。

## 施工记录

已施工，详见 [[ai/initiatives/map-node-functions/acceptance|验收记录]]。已验证范围与尚未逐项验收的场景以该记录为准。
