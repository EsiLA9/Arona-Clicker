# Task 0527 · Story、World 与数据包导航接入

状态：待处理

## 1. 任务目标与范围

让已有专用目录和新分区共享切换、筛选及定位，保留专用业务动作。 见 [[ai/initiatives/workbench-navigation/README|Rail 与左栏导航裁定]]。

## 2. 当前实现

story-editor/view.ts 描述故事和发出方 pane，后者拼按钮。runtime-editor/world-browser.ts 与 workspace/datapack-explorer.ts 提供 positions。UIController.explorerProviders 装配三者。

## 3. 目标设计

故事与 Entry 复用章节位置，发出方用平面节点执行选择。IAS 保留 Init、Area、Spot 层级，数据包保留来源。区分打开文档、定位树、选择回填和查看聚合。

## 4. 施工方案

1. 按迁移时现行搜索实现核对共用查询、仅命中与全部故事。
2. 迁移发出方头像和禁用态，不创建文档。
3. 接入 World、数据包与恢复节点，验证从外部打开和显式定位的差异。

## 5. 依赖与施工边界

依赖 0525，吸收 0526 的组件反馈。0484、0489、0500 及同期搜索工作保留业务归属，不重写搜索引擎。

## 6. 验收标准

复跑 tests/ui/story/story-editor-workspace.test.ts、tests/ui/runtime-editor/runtime-editor-world-browser.test.ts 与 r1-regressions.test.ts。已打开故事再次点主体按现有命中顺序循环，绕回只提示一次。切发出方不丢草稿，跨包同 ID 精确打开，停用包旧目标拒绝。

## 7. 工作项

- [ ] 对照 /game 高级工作台实测并补齐场景样例。
- [ ] 迁移发出方头像和禁用态，不创建文档。
- [ ] 接入 World、数据包与恢复节点，验证从外部打开和显式定位的差异。
- [ ] 记录验证结果、未覆盖分支及交接位置。

## 8. 施工记录

待施工。
