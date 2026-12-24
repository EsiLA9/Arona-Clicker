# Task 0908 · 调度、更新计划与实际提交

状态：待验收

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

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 拆出更新计划和实际执行。
- [x] 同轮多条通知、无关事实、切页中更新与提交异常均可复测。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

完成真实接线及定向回归，待负责人验收。

- 旧 applyUIUpdate 的完整分支 → UIUpdateExecutor（src/ui/update/ui-update-executor.ts）：静态注册每种 element/region 目的地，按命中执行，收到 outcome / reason / metric 后统一记录。域端保留原宿主操作；地图准备与交战失败恢复移入 src/ui/update/map-region-updates.ts，明示有效 run、pending run 清理、来源撤销、局部 miss 后 render 的差别。Area map recovery 仍返回 not-found，Map fallback 成功仍返回 applied，原诊断理由与统计保留。
- UIUpdateDispatcher 继续独占同轮合并、优先级、SurfaceToken 和 ColumnToken 验证：覆盖只有高层 update 实际 applied 才成立；拒绝/过期不写 DOM。没有平行新队列。原 ui-surface、ui-update-types、workspace-columns 仍承担身份/范围/资源边界。更新观测单独由 UIUpdateObservations 持有，200 条滚动缓存、复制快照；drop 只记观察，不修改 root 的 diagnostic 属性。
- ui-behaviors 不再导入 UIController；只消费 resourceValues、resourceGain、spotYields、spotClickEnabled 四个只读查询，组合处投影真实 game 数据。DOM 写入仍在行为 registry。Controller 仅装配 callback、域内 owner 调用和已有指标回接，后续故事/地图/工作台迁移应将对应目的地注册转交模块 owner。
- npm test -- tests/ui/controller/ui-update-dispatcher.test.ts --maxWorkers=1 实际 11/11 通过；新增失败高层写入不覆盖底层、地图失效与 encounter 恢复、观测限量和快照独立。全组定向联合：records-update-wave（3/3）、content-columns（20/20）、dev-navigation-routing（7/7）、lobby-selector-mount（5/5）、dispatcher（首次 10/10，随后 11/11）。另 next-settings-page 11/12 通过（含真实窄查询 DOM 用例）；失败仅为并行 0910/0912 的 detail pack projection 次数 1（期望 0），已通知对应施工者，不宣称全组通过。联合运行结果 56 passed / 1 failed。
- 未验项：并行 tsc 曾报告其他生命周期/主题模块尚在接线的错误，当前任务模块及新增测试未报类型错误；组末须统一复检。全量浏览器事件与其他组源码迁移不由该片完成。
