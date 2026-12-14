# Task 0530 · 建立模块归属与文件依赖基线

状态：已完成

## 1. 任务目标与范围

负责全库的「建立模块归属与文件依赖基线」。产物放在 ai/initiatives/module-health/reports/，供全组复核。

## 2. 当前实现

scripts/check-architecture-boundaries.mjs 对引擎、数据服务、部分工作台文件与地图投影做路径检查。scripts/ui-callgraph.mjs 按语法追踪调用，两者都不能直接回答谁拥有状态。

## 3. 目标设计

先把 git ls-files 与未忽略的新文件对齐，建立 inventory.tsv 与 edges.tsv，另写 baseline.md 记录采集方法和盲区。

## 4. 施工方案

按 tsconfig 解析导入、再导出、动态入口，区分类型与运行值。沿 runtime-wiring.ts 补一组注入边，沿 EventBus 补一组订阅边。按模块建有向矩阵，列出运行值强连通分量、跨层深引、零入边及高扇入文件。

用一个类型环和一条真实值依赖验证分类。分别跑 npm run check:architecture 和 node scripts/ui-callgraph.mjs --summary，记录差异。

## 5. 依赖与施工边界

首项，无前置。给 0531–0543 划分主责，给 0544 保留可重算的基线。按 [[ai/initiatives/module-health/README|审查约定]] 记录证据。只交付调查结果，保留现有实现和工作树改动。

## 6. 验收标准

重复采集能解释文件与边数差异。未解析路径单列，入口、注册副作用与资源没有被直接判死。各任务均可取出自己的文件和反向消费者。

## 7. 工作项

- [x] 先把 git ls-files 与未忽略的新文件对齐，建立 inventory.tsv 与 edges.tsv，另写 baseline.md 记录采集方法和盲区。
- [x] 核对解析误差与两项既有检查的覆盖范围。
- [x] 分派文件主责，交付可重复执行的采集步骤。

## 8. 施工记录

2026-12-14 已交付 [[ai/initiatives/module-health/reports/baseline|基线报告]]、两份可重复运行的脚本和九张 TSV。1,355 条路径均已分派，7,769 条关系含未解析记录，连续两次采集结果一致。架构检查通过，UI 调用图已对照。Vite 隔离构建证实开发包路径当前匹配零文件，对照路径匹配 16 个资源。未做产品改造、整站行为验收或运行游戏测试。下一步可由 0531、0532 复核开发包发现与协调。

2026-12-14 经 0544 复核 [[ai/initiatives/module-health/reports/baseline|基线报告]]。按运行值与类型边分别复核依赖。
