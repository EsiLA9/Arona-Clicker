# Task 0968 · 盘点跳转写点并固定行为矩阵

状态：待验收

## 1. 任务目标与范围

给全部 WorkspaceRoute 分支和外部入口确定当前与期望语义。

## 2. 当前实现

workspace/app-route.ts 将 workspace 转成旧页面引用，workspace/workspace-router.ts 的 resolveCurrentWorkspaceRoute 再结合 service 与 navigation.current 判定。

## 3. 目标设计

逐种目标登记进入者、替换条件、身份键、会话、返回来源、失效去向与实际写点。每个冲突都有负责迁移的编号。

## 4. 施工方案

从类型联合、switch、HUD、快捷入口、恢复和直接赋值反查。输出本组 routes.md，并以参数化测试锁定有意义的差异，标明已替代分支及证据。

为每行补充事件是否被接管、谁做离开检查、谁确认挂载、何时消费返回来源。标记直接赋值分支，特别是带 origin 的剧情入口和 selector。区分现在的合法例外、待修缺陷及确认无调用者的旧分支。

## 5. 依赖与施工边界

顺序接续 0967，以实际消费的成果为前置。遵循 [[ai/initiatives/route-authority/README|本组设计]] 与 [[ai/initiatives/navigation-commit/runbook|连续施工总纲]]。只在真实跨页边界记录返回。enter 保留来源，replace 替换当前目标，suspend 保留可恢复业务，resume 校验后恢复，reset 重建实例根。focus 和 overlay 默认留在本页。名称可按现有 API 调整。

## 6. 验收标准

覆盖 selector、编辑器、游戏、系统服务及专用玩法。对不一致输入列出决定依据，不能把已知拒绝漏洞固化为期望。

## 7. 工作项

- [x] 从实际消费者核对上述入口、状态归属和对应测试。
- [x] 给全部 WorkspaceRoute 分支和外部入口确定当前与期望语义，核查实际接线及旧路径去向。
- [x] 执行第六节对照，记录结果、差异和未验项。

## 8. 施工记录

routes.md 记录实际跳转入口、身份及返回归属；回归保留全部原有生产路径，区分测试夹具和正式入口。 见 [[ai/initiatives/route-authority/verification]]；跨应用宿主的最终浏览器验收留 0999。
