# Task 0590 · 包选择、保存、采用与发行状态

状态：待处理

## 1. 任务目标与范围

从任一入口能判断实际玩的是哪一版。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0539|审查 0539]]。

## 2. 当前实现

顶栏和高级工作台共享启用草案有旧失败，describePackWorkState 与应用结果必须指向相同记录。

- `src/ui/workspace/datapack-actions.ts`，直接引用见 `src/ui/controller/controller-actions-datapack.ts`
- `src/ui/workspace/datapack-workspace-state.ts`，直接引用见 `src/ui/workspace/datapack-actions.ts`
- `src/ui/workspace/pack-work-state.ts`，直接引用见 `src/ui/workspace/datapack-actions.ts`

## 3. 目标设计

设置、顶栏、包管理共用一个选择模型。分别显示当前工作、最后成功保存、当前采用和失败来源，明确下次启动指针。用户选择发行已存或先保存，后者等待确定的目标动作。

采用时明确继续当前局或开始新测试。展示候选检查、提交和恢复结果。已提交后观察警告不得显示为整次失败；存储不可用不得承诺重启生效。

## 4. 施工方案

改接 0560 与 0588，删除局部复制启用清单、默认采用最新稿、用发行成功推断已采用的分支。开发包读取错误保留最后有效来源说明。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0547-engine-discovery|0547]]、[[ai/plan/task-0560-engine-adoption|0560]]、[[ai/plan/task-0588-ui-receipt|0588]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0599-ui-extension|0599]]、[[ai/plan/task-0600-ui-accept|0600]]。

## 6. 验收标准

r1 在用、r2 已存、r3 编辑中，两条发行路径内容可区分，失败后旧局可玩。切顶栏不丢选择，重启与实际指针一致。

定向回归从 `npm test -- tests/ui/workspace/topbar-settings-workspace.test.ts tests/ui/workspace/datapack-workspace-state.test.ts` 开始。

## 7. 工作项

- [ ] 统一版本与启用选择模型。
- [ ] 联验两种发行和采用失败。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
