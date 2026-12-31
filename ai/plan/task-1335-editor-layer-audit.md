# Task 1335 · 调查作者文件、修订及持久化边界

状态：待验收

## 1. 任务目标与范围

定位作者文件的唯一事实来源与重复持久化逻辑。

## 2. 当前实现

working-copy.ts、working-source.ts、working-definitions.ts、pack-storage.ts 及 authoring-project-index.ts 分别参与文件读取、写入、缓存与索引。

## 3. 目标设计

界定原始字节、可解析项目、工作修订、已保存 head、历史快照与运行内容。明确失败输入由哪一层持有。

## 4. 施工方案

沿单字段修改、多文件改 ID、删除引用检查和图片字节恢复追踪。核对未声明、空值、0、false、清除、未知字段，检查并发冲突、回执乱序、索引过期及导出版本。

## 5. 依赖与施工边界

依赖 1333，与 1334 可并行。调查 loadWorkingCopies/saveWorkingCopy 的真实宿主，禁止触发旧库升级或清理。 遵循 [[ai/initiatives/editor-layer-audit/README|专题约定]]。

## 6. 验收标准

列出逐路径事务范围和失败后可恢复状态。识别页面手写 JSON、二次缓存或分散冲突判断，注明必要的格式差异。

## 7. 工作项

- [x] 绘制修订与回执关系
- [x] 定位绕过统一文件服务的路径

## 8. 施工记录

核对原文字节、解析项目、copy revision、已保存 head、历史及玩家内容，追踪成员写、多文件改 ID、删除引用、Pic 字节恢复、回执与导出。正式文件事务与队列已统一，标记 ResourceDefinition 写粒度、普通字段与专业输入分支、原文换行等差异及最小建议。

证据：[[ai/initiatives/editor-layer-audit/evidence-1335|1335 调查交付]]。本专题只读产品源码与已有测试，未修改产品或用户数据，等待负责人验收。
