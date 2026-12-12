# Task 0519 · 左栏操作基线与入口清单

状态：已完成

## 1. 任务目标与范围

用作者找资源的实际路径确定哪些控件值得常驻。交付本组 README 的基线附表及可复跑样例。 见 [[ai/initiatives/workbench-navigation/README|Rail 与左栏导航裁定]]。

## 2. 当前实现

controller/controller.ts 的 UIController 装配 editor-workbench.ts 的注册项。entity-routes.ts 有八个分区，entityExplorers 还按 documentFields 判断可见性。表数不能代表按钮数。

## 3. 目标设计

逐个记录入口、触发结果、视图、筛选、滚动宿主、实际打开目标和返回现场。选定同一工作包、窗口、栏宽、主题和字体，记录首屏完整行数、顶部占高、点击次数和需滚动寻找的入口。

## 4. 施工方案

1. 核对注册与运行按钮，区分目录、命令、仅文档工具。
2. 在 /game 复演剧情查角色、物资换表、IAS 查地点、管理后返回，记录切换前后的草稿与滚动锚点。
3. 列出重复入口和未覆盖分支，附复测步骤。

## 5. 依赖与施工边界

首先执行。只做测量与样例，不改变产品。

## 6. 验收标准

用 entity-panel.test.ts 和 workbench-registration.test.ts 校验注册路径。两主题各测默认与最窄支持栏宽。无样本标记未测，不能用空目录推断密度。

## 7. 工作项

- [x] 对照 /game 高级工作台实测并补齐场景样例。
- [x] 在 /game 复演剧情查角色、物资换表、IAS 查地点、管理后返回，记录切换前后的草稿与滚动锚点。
- [x] 列出重复入口和未覆盖分支，附复测步骤。
- [x] 记录验证结果、未覆盖分支及交接位置。

## 8. 施工记录

2026-12-12 已将实测附表、复跑入口、未覆盖分支和交接判断写入所属 Initiative README。Edge 现场核对八目录，独立样例记录 44 组读数。npm test -- entity-panel.test.ts workbench-registration.test.ts --maxWorkers=1 两文件四项通过。未保存输入用控制器路径验证，剧情 Rail 点击夹具未通过的差异见附表。只交付调查和测试，不含产品整改或负责人体验验收。
