# 0485 / P06 · 停用仍可编辑，应用只固定启用版本

状态：已接通真实作者存储的应用管线。

## 目标行为

停用 A 后照常保存 → 应用 B 时只结清 B 等启用包 → 只读事务固定已保存版本及其辅助项 → 构建完整 Registry → 恢复会话 → 持久化发布。再切回 A 时明示实际采纳版本；同 ModId B 与 A 交换。

## 当前实现

UIController 与 PackConfigurationSession 发起票据。Runtime.applyWorkspaceConfiguration 捕获并 flush 全部副本，再 buildWorkingPack 与 publishConfiguration。restoreAppliedWorkspace 重新装载 lastApplied。 文件路径和调用者见 [[ai/plan/0485-current-data-map|当前数据地图]]。

## 数据与施工

固定输入含 recordId、revision、manifest 与不可变字节；已应用记录带具体修订和自包含的产物。配置票据继续管启用及顺序。

runtime.ts 的候选、回退和 restoreAppliedWorkspace，package-library.ts 的 publishConfiguration，UIController 返回游戏保存失败交互及 pack-configuration-session.ts 票据。移除停用包继续确认分支。将 UI 的离开确认与配置票据区分，离开有未保存输入的 A 可报告重试或取消；配置应用 B 本身不会以 A 的文件状态作为前置条件。固定包和过渡期尚未接管包读取显式规则，不能让作者头回退至旧稿。

结构与统一约束见 [[ai/plan/0485-storage-and-lifecycle-design|文件存储与生命周期设计]]。

## 开工依赖与边界

P03、P04。完成首链的第二个包独立应用验收后，P09a–P09c 才扩大消费者。

## 失败与重试

启用包有 -、校验/安装/发布失败时留原运行内容、进度与上次应用记录。停用 A 保存失败只由 A 的编辑/离开处理。构建时的保存不换票上修订。

## 独立验收

同 ModId A 停用且保存失败仍独立应用 B；第三个不同 ModId 依赖包完成整组构建。延迟构建并写下一版 A，成功记录仍指固定版；测试发布失败、重启恢复旧产物、启用计划竞态和双包隔离。

## 工作项

- [x] 从启用组合的一致事务固定文件、辅助项与已保存修订。
- [x] Chromium 验证停用包不被写入、固定后继续编辑及应用记录重启恢复。

## 施工记录

真实 IndexedDB 路径只 flush 启用记录，再在同一个只读事务读出作者文件和辅助项。构建使用该次固定输入，复用全量候选与检查点回退。真实测试让停用包的 flush 必定失败，同时在固定启用包 r0 后保存 r1，验证应用及独立重启仍只使用 r0。使用测试替身的旧宿主保留旧协议以便回归旧入口。组合依赖与真实界面回退统一归 P11 补验。返回 [[ai/plan/task-0485-authoring-pack-owns-files|0485 总索引]]。
