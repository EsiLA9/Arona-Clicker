# Task 0600 · 从作者源到玩家重启的联合验收

状态：待处理

## 1. 任务目标与范围

用同一份内容证明编辑、发行、采用与玩家实际体验一致。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/summary|审查 0544]]。

## 2. 当前实现

分段测试覆盖部分工作台与运行行为，仍缺跨存储重启、实际画面和旧失败逐条销账的同场证据。

- `src/ui/workspace/editor-workbench.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/workspace/datapack-actions.ts`，直接引用见 `src/ui/controller/controller-actions-datapack.ts`
- `src/ui/controller/controller-events.ts`，直接引用见 `src/ui/controller/controller.ts`

## 3. 目标设计

通过 /game 高级入口打开主包与覆盖包。检索、双视图编辑、跨文件移动、撤销和保存，构造 r1 在用、r2 已存、r3 未存。分别发行 r2 和保存后的 r3，重读实际产物并核对来源。

采用后从玩家画面核对设施产量、购买扣款、剧情首次奖励与会话恢复。重启后禁用覆盖并核对主包。每步记录工作、保存、采用、实例和存档身份，串联 0576 的预期结果。

## 4. 施工方案

逐次注入坏引用、写入失败、切换中断、过期回调和通知异常。按 0577 原清单逐项映射现行回归。分别提交受控测试、双主题真实浏览器证据和未覆盖的人工体验。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0576-engine-accept|0576]]、[[ai/plan/task-0577-ui-fixtures|0577]]、[[ai/plan/task-0585-ui-search|0585]]、[[ai/plan/task-0586-ui-navigation|0586]]、[[ai/plan/task-0589-ui-history|0589]]、[[ai/plan/task-0590-ui-adoption|0590]]、[[ai/plan/task-0592-ui-shop|0592]]、[[ai/plan/task-0593-ui-views|0593]]、[[ai/plan/task-0594-ui-sessions|0594]]、[[ai/plan/task-0595-ui-theme|0595]]、[[ai/plan/task-0597-ui-inspect|0597]]、[[ai/plan/task-0598-ui-profile|0598]]、[[ai/plan/task-0599-ui-extension|0599]]。各子场景随对应实现交付，最终复演使用同一工程。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

## 6. 验收标准

提交前失败旧局可继续且编辑可恢复，提交后观察失败只补表现。重启指向最后成功采用版本，无重复发奖或旧页面回写。任何未解释差异均记录责任任务与复演步骤，不计为通过。

定向回归从 `npm test -- tests/engineering-modularization/r1-regressions.test.ts tests/ui/runtime-editor/runtime-editor-world-browser.test.ts tests/ui/commerce/shop-modal.test.ts` 开始。

## 7. 工作项

- [ ] 交付版本时间线、实际产物和玩家可见证据。
- [ ] 核销历史失败并汇总长会话成本与未决缺陷。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
