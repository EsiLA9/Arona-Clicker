# 0485 / P05 · 多文件原子操作与分层恢复

状态：施工规格草案，未分配正式 Task 编号。

## 目标行为

选中两个同包文件执行一次结构命令 → 准备完整批次 → 事务完成后刷新引用 → Undo 恢复两个路径 → Redo 再应用。打开 Spot 的「更多」可从基线只恢复所选声明。

## 当前实现

working-entry-commands.ts、working-definitions.ts 及 Story/World 控制器产生同包变更；PackWorkingCopies.write 可批写，撤销内存最多 30 项。 文件路径和调用者见 [[ai/plan/0485-current-data-map|当前数据地图]]。

## 数据与施工

操作批次携带同一 recordId 下所有路径和期望文件版本。保存一个 r；历史通过不可变清单读取。Undo / Redo 记标签内操作，历史恢复和基线恢复走新提交。

working-definitions.ts、working-entry-commands.ts、Story Controller、world-browser.ts 的批次命令及 JSON/表单撤回入口。支持历史文件、初始基线和可定位的上次应用版本；应用修订标记和运行回退由 P06 供给。

结构与统一约束见 [[ai/plan/0485-storage-and-lifecycle-design|文件存储与生命周期设计]]。

## 开工依赖与边界

P03、P04。可与 P06 并行。

## 失败与重试

任一文件写失败则两文件均不变；过期路径或声明冲突不做部分撤销。索引状态与保存版一致。

## 独立验收

完成、撤销、重做各观察一个新头，重开能读取全部历史但会话栈消失。故障后回读原清单。相邻 B 或同文件未涉及声明保持原值。

## 工作项

- [ ] 接通所列入口和数据变化。
- [ ] 跑本切片的正常、失败、重开、隔离与冲突检查，记录实际结果。

## 施工记录

待施工。返回 [[ai/plan/task-0485-authoring-pack-owns-files|0485 总索引]]。
