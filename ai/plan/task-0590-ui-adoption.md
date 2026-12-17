# Task 0590 · 包选择、保存、采用与发行状态

状态：待验收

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

- [x] 统一版本与启用选择模型。
- [x] 联验两种发行和采用失败。
- [x] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

架构：普通包管理、设置入口与高级工作台沿原选择会话分派。包管理实际采用按钮明示续接或开始新测试，运行版发行只消费确切保存票据，不冒充采用。实际采用修订从当前实例读取；下次启动从单一 IDB 正式采用头、进度与匹配提交凭据读取，不通过已选择或最近成功结果推测。源暂不可用显示不可核定；无正式存储不承诺重启。保留现行失败后的旧局操作，仅当采用确实未提交且可继续；已提交但接管未完成、或结果待核查不标为普通失败，不引导再应用。历史采用回执可以查看；旧申请不能改更新一代选择的反馈。

验证：在正式采用夹具比较真实工作稿、持久作者文件、运行修订、未提交时重启指针和成功后冷开；已有失效/保存失败/采用失败、原生 Chromium 发行两路继续保留。增加真实新测试确认和旧申请完成反例；使用冻结证据区分测试能力和实际平台。
