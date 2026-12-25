# Task 0985 · 隔离地图与 Gameplay B 的页面生命周期

状态：待处理

## 1. 任务目标与范围

让输入和挂载独立于长期 run 与作战状态。

## 2. 当前实现

controller/controller-actions-map.ts、controller/controller-actions-operation.ts 和 controller/controller.ts 的 createGameplayBActionHost、disposeMapFlow 连接玩法与 UI。

## 3. 目标设计

页面只管理手势、视口、临时展示及其销毁。正式 run、介入、回合与恢复依旧由已有玩法服务裁定。

## 4. 施工方案

追踪 Map 入口、运行、作战、结算、背包离开及恢复。迁出 Host 和区域绑定，区分临时挂起与真正丢弃。保持现有地图和星图绘制。

区分页面退出、业务 run 结束、临时暂停和旧页面回调。页面销毁不等于结束玩法，也不能让已经失效的手势通过新页面继续提交。依现有显式离开约定清理临时流。

## 5. 依赖与施工边界

顺序接续 0984，以实际消费的成果为前置。遵循 [[ai/initiatives/game-page-ownership/README|本组设计]] 与 [[ai/initiatives/navigation-commit/runbook|连续施工总纲]]。先做背包和商店两种不同复杂度的切片，再决定真正共用的部分。每完成一页，删除 Controller 对其字段、控件、绑定器和刷新细节的了解。小页面可以单文件。不得引入可索取任意服务的上下文。

## 6. 验收标准

按相同种子与命令序列核对回执及恢复。退出后旧 pointer 事件不结算，重进不重复应用效果，原有显式离开策略生效。

## 7. 工作项

- [ ] 从实际消费者核对上述入口、状态归属和对应测试。
- [ ] 让输入和挂载独立于长期 run 与作战状态，核查实际接线及旧路径去向。
- [ ] 执行第六节对照，记录结果、差异和未验项。

## 8. 施工记录

待施工。
