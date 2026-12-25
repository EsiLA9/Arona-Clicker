# Task 0978 · 用背包打通第一条页面自治路径

状态：待验收

## 1. 任务目标与范围

让筛选、物品方格与详情由背包独立管理。

## 2. 当前实现

controller/controller-actions-inventory.ts、components/inventory/next-inventory-page.ts 和 workspace/game-page-renderers.ts 分别参与操作、展示与选择。

## 3. 目标设计

背包自行组装读模型、动作与局部焦点。对外只依赖物品查询、允许的命令、返回及刷新能力。

## 4. 施工方案

从 next-inventory-integration 追到调用点，接管筛选、物品消失后的选择、滚动和弹窗清理。临时添加一项筛选条件检验边界。

登记处允许知道背包需要哪些能力，不能枚举筛选选项或决定物品移除后的选区。分开背包专有代码与商店仍使用的 next-item-grid 等共用物品能力，为 0998 独立删除实验标明真实入口。

## 5. 依赖与施工边界

顺序接续 0977，以实际消费的成果为前置。遵循 [[ai/initiatives/game-page-ownership/README|本组设计]] 与 [[ai/initiatives/navigation-commit/runbook|连续施工总纲]]。先做背包和商店两种不同复杂度的切片，再决定真正共用的部分。每完成一页，删除 Controller 对其字段、控件、绑定器和刷新细节的了解。小页面可以单文件。不得引入可索取任意服务的上下文。

## 6. 验收标准

筛选和切换详情不重建外壳。使用最后一件物品后详情有效，返回恢复来源。筛选实验只改背包相关代码与测试。

## 7. 工作项

- [x] 从实际消费者核对上述入口、状态归属和对应测试。
- [x] 让筛选、物品方格与详情由背包独立管理，核查实际接线及旧路径去向。
- [x] 执行第六节对照，记录结果、差异和未验项。

## 8. 施工记录

InventoryPageOwner 独立管理浏览状态初始化、使用资格、Next/Legacy 输入安装。原 controller-actions-inventory.ts 退出 Controller 目录。背包筛选、详情、最后一件物品使用与返回既有入口通过；新增筛选独立实验留 0998。 组末补完整验证记录。
