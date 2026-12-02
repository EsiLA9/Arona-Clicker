# 0485 / P07 · 编辑态包复制与删除

状态：施工规格草案，未分配正式 Task 编号。

## 目标行为

用户选 A 指定新 Version → 固定 A 的所选保存版 → 复制到 A2 → 改 A2 时读 A2 文件。停用 A2 并确认删除 → 检查在途依赖及未决内容 → 按 owner 删除。

## 当前实现

Runtime.removePack 检查使用和脏态，再交 PackageLibrary.removePack；PackManager.cloneAsEditing 复制解析对象，删除目录不清工作副本。 文件路径和调用者见 [[ai/plan/0485-current-data-map|当前数据地图]]。

## 数据与施工

按根的 recordId 独占，复制固定的文件清单与 Blob 并建新 r0；来源可追踪。删除同事务清目录、历史、字节、附件和辅助项。

package-library.ts、pack-manager.ts、pack-storage.ts、runtime.ts 及 datapack-actions.ts 的复制和删除入口；P06 的在途输入在读取成独立快照前具备明确占用检查。

结构与统一约束见 [[ai/plan/0485-storage-and-lifecycle-design|文件存储与生命周期设计]]。

## 开工依赖与边界

P02、P06。可与 P08 并行。

## 失败与重试

同槽冲突报告并不建立目标。失败后 A2 仍可重开。迟到旧保存只遇到已删除根，不能复活记录。上次应用的自包含产物随既有生命周期保留。

## 独立验收

重开后 A/A2 文件独立；冲突及注入失败后留原版；删除后枚举仅 A2 记录消失；在同槽创建 A3，A2 的迟到写不影响 A3。已应用快照存在时仍从其独立产物重启。

## 工作项

- [ ] 接通所列入口和数据变化。
- [ ] 跑本切片的正常、失败、重开、隔离与冲突检查，记录实际结果。

## 施工记录

待施工。返回 [[ai/plan/task-0485-authoring-pack-owns-files|0485 总索引]]。
