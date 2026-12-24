# Task 0908 · 调度、更新计划与实际提交

状态：待处理

## 1. 任务目标与范围

让一次局部事实更新不必穿过控制器中与它无关的业务判断。

## 2. 当前实现

applyUIUpdate、ui-update-dispatcher、ui-surface 与 content-columns 共同决定哪些区域更新。

主责索引 0908 共 12 条。基准路径样本 `src/ui/columns/content-columns.ts`、`src/ui/columns/semantic-column.ts`、`src/ui/components/shared/content-columns.ts`。关联验证样本 `tests/engineering-modularization/records-update-wave.test.ts`、`tests/ui/workspace/content-columns.test.ts`。

## 3. 目标设计

从事件到变更范围、合并、宿主提交有唯一入口。各业务处理器可选择局部范围，提交前复核目标身份。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。拆出更新计划和实际执行。合并同轮通知，保留直接交互的及时性、顺序与真正需要全刷的情况。不要增加第二个调度队列。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/ui-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0907，只以本项实际消费的既有成果为前置。保留 0879–0887 的挂载、资源、滚动与刷新行为。外层负责安排时机，内层拥有具体操作。不能通过传回整份 Controller 完成拆分。

## 6. 验收标准

同轮多条通知、无关事实、切页中更新与提交异常均可复测。对照 records-update-wave 和 ui-update-dispatcher，局部更新不扩大。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 拆出更新计划和实际执行。
- [ ] 同轮多条通知、无关事实、切页中更新与提交异常均可复测。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
