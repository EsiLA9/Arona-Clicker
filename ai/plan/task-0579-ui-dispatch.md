# Task 0579 · 即时和排队刷新共用目标判定

状态：待处理

## 1. 任务目标与范围

任何过期响应都无法写入新页面或复用栏位。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0539|审查 0539]]。

## 2. 当前实现

UIUpdateDispatcher.applyNow 与 flushNow 各自校验 surface 和可选栏 token，已有同区十次合一能力。

- `src/ui/update/ui-update-dispatcher.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/update/ui-update-types.ts`

## 3. 目标设计

更新携带宿主、页面代次和有需要时的实例、栏位代次。无栏目标显式声明；有栏请求缺校验能力直接拒绝。同步与排队调用同一有效性函数，保留执行时机。

结构更新仅吸收同目标内已覆盖的局部请求。每次实际写入前复核，前一项触发导航时丢弃后续旧项。返回执行、合并和拒绝原因。

## 4. 施工方案

用同一输入表覆盖两条入口后移除重复判定。禁止业务层各自排微任务绕过调度，调度器不持有领域状态。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0578-ui-hosts|0578]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0584-ui-projection|0584]]、[[ai/plan/task-0592-ui-shop|0592]]、[[ai/plan/task-0593-ui-views|0593]]、[[ai/plan/task-0594-ui-sessions|0594]]、[[ai/plan/task-0596-ui-records|0596]]。

## 6. 验收标准

同栏十次合一，旧页面和旧栏各丢弃一次；双实例互不吞请求。同步返回时结果已可见，批内换页无残余写入。

定向回归从 `npm test -- tests/ui/controller/ui-update-dispatcher.test.ts` 开始。

## 7. 工作项

- [ ] 收敛目标验证与合并顺序。
- [ ] 复演批内导航和异步迟到。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
