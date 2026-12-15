# Task 0598 · 从首次点击到可交互的浏览器成本

状态：待处理

## 1. 任务目标与范围

量出作者与玩家实际等待，以及反复切换后保留的资源。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0541|审查 0541]]。

## 2. 当前实现

树补丁和刷新次数只能描述局部工作量，无法证明点击能立即进入、滚动连续或关闭后资源已释放。

- `src/ui/workspace/workspace-renderer.ts`，直接引用见 `src/ui/components/shared/app-shell.ts`
- `src/ui/workspace/editor-explorer-column.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/update/ui-update-dispatcher.ts`，直接引用见 `src/ui/controller/controller.ts`

## 3. 目标设计

施工前用固定包、机器、浏览器、视口和操作序列留基线。分别测冷开、热开、首个可操作栏位、首屏数据、连续输入到可见结果、滚动与记录页更新。标明缓存状态、样本量和分布。

在相同操作编号下关联请求、投影、节点创建、布局绘制与长任务。独立记录等待和主线程占用。重复挂载、切换、关闭后统计存活宿主、监听、定时器与脱离文档的节点。

## 4. 施工方案

先采当前版本，再按 0584、0596 分别复测。受控测试锁定工作量，真实浏览器留时间线。用基线波动约定预算，列出异常样本，不以一次最快值验收。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0584-ui-projection|0584]]、[[ai/plan/task-0596-ui-records|0596]]。前测立即执行，后测等待两项接线。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0600-ui-accept|0600]]。

## 6. 验收标准

慢源时一次点击出现可操作外壳，迟到响应零误写。连续筛选保留焦点和滚动，重复退出后资源不随轮次增长。超预算定位具体阶段并修复或撤回对应优化。

定向回归从 `npm test -- tests/ui/workspace/editor-workbench.test.ts tests/ui/controller/ui-update-dispatcher.test.ts` 开始。

## 7. 工作项

- [ ] 冻结数据规模、操作脚本和前测证据。
- [ ] 复测两侧热点并说明收益和代价。
- [ ] 记录测量环境、分布与复测命令。

## 8. 施工记录

待施工。
