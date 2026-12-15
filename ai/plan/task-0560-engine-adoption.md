# Task 0560 · 采用版本的持久化提交与崩溃恢复

状态：待处理

## 1. 任务目标与范围

确保界面宣告采用的版本与下次启动版本一致。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/task-0531|审查 0531]]。

## 2. 当前实现

applyWorkspaceConfiguration 会先 installPinnedPacks、恢复测试，再等待 publishConfiguration；失败分支尝试重装旧局。

- `src/arona-clicker/runtime/runtime.ts`，直接引用见 `src/app/runtime-bootstrap.ts`
- `src/data-services/datapack/pack-manager.ts`，直接引用见 `src/arona-clicker/runtime/runtime.ts`
- `src/data-services/datapack/pack-storage.ts`，直接引用见 `src/data-services/datapack/package-library.ts`

## 3. 目标设计

采用请求携带现行选择、保存版本向量、预期旧采用版本和继续或新局意图。先完成候选与恢复预检。进入短提交区时再次核对原局进度与包库版本，变更则重做预检或拒绝。

将包顺序、版本凭据、采用指针和恢复所需材料作为同一持久化提交。提交前失败释放候选；提交后只执行预备好的切换。若激活异常，停止旧局写入并从提交记录恢复，返回已提交且待恢复的状态。进程中断按已提交指针重建，不可只改内存假装撤销。切换后通知异常归 0563。

## 4. 施工方案

合并启用、应用、恢复的版本选择。移除按最新工作稿补缺、先对外暴露新局再写盘及旧局整包重装式补救。无持久化能力明确返回未采用。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0559-engine-install|0559]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0576-engine-accept|0576]]、[[ai/plan/task-0590-ui-adoption|0590]]。

## 6. 验收标准

r1 在用、r2 已存、r3 编辑中，分别在写前、写失败、写后未切换和切换后中断重开。前两者回 r1，后两者回 r2，r3 不丢。两个窗口争用同一旧版本只允许一个提交。

定向回归从 `npm test -- tests/data/datapack/pack-storage.test.ts tests/engineering-modularization/r1-regressions.test.ts tests/tooling/engine-repairs.test.ts` 开始。

## 7. 工作项

- [ ] 建立唯一持久化提交点与并发检查。
- [ ] 逐断点重启核对当前局和实际采用指针。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
