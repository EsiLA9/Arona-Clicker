# Task 1103 · 统一单张主图、固定装饰与高程声明

状态：待验收

[[ai/initiatives/map-node-art/README|节点造型与高程裁定]]

## 现状

src/data-services/contracts/area-map.ts 的 kind、iconPicId、symbol 存在优先级，plate、footprint、pillar 与样式对象并列。

## 目标与施工

按专题裁定定义互斥 art、固定可选装饰与有效高程读取。沿用现有 appearance 层级。统一选项、缺省及检查入口，更新 area-map-validation.ts、引用规则、作者临时校验和运行投影。区分缺失、显式 0、false 和非法数。

## 边界与迁移

旧声明由 1104 入口归一，两项配套交付。按 schema-sync 生成并检查 Schema，不手改生成物。

## 验收

覆盖两种主图、非法混填、缺图引用、无高程却有高程装饰、非法枚举、非有限数及零值往返。图片引用反查指向新字段。

## 负责人补充裁定

合同：size 永远指主图自身边长；底板扩展、环间距、线宽独立；未声明底板、环、阴影不画。合法但缺失的节点主图 Pic 引用允许降级，保留原引用并去重诊断，非法 ID 仍拒绝，其他引用规则不改。

## 施工记录

已统一 MapNodeAppearance、MapNodeArt、ElevationDecoration 与有限数/零值校验。节点主图合法缺失在正式 buildContent 允许；其他 Pic 使用保持严格。引用路径和 Schema 已生成校验。
