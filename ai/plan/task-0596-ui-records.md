# Task 0596 · 记录页高频更新与可见行成本

状态：待处理

## 1. 任务目标与范围

一个事实变化只更新真正受影响的区域。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0539|审查 0539]]。

## 2. 当前实现

refreshLight 与 bindEvents 均可能进入 refreshAchievementRows。两个同步 Tick 已可合成一次调用，不能据此认定行查询也最少。

- `src/ui/controller/controller-core.ts`，直接引用见 `src/ui/controller/controller-events.ts`
- `src/ui/controller/controller-events.ts`，直接引用见 `src/ui/controller/controller.ts`

## 3. 目标设计

按宿主、栏目和事实版本统计调度、模型重建、行查询、节点修改。只在相同输入和同一可见目标下合并，结构变化先于行补丁。

离页停止投影，返回按最新状态补一次。若影响集合明确按键更新；全量计算更廉价时保留简单算法。同步命令要求即时可见时不能等待下一帧。

## 4. 施工方案

测量确认重复后迁入 0579，撤掉重复排队与重复刷新；未发现重复则保留现状并提交可复现反例。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0579-ui-dispatch|0579]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0598-ui-profile|0598]]。

## 6. 验收标准

同帧连续事件、同步提交插队、离页微任务、再次进入分别核对执行与写入次数。未变行节点稳定，最新状态不丢。

定向回归从 `npm test -- tests/ui/controller/controller-events.test.ts tests/ui/controller/ui-update-dispatcher.test.ts` 开始。

## 7. 工作项

- [ ] 定位实际重复成本。
- [ ] 验证合并边界和可见行身份。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
