# 0485 / P02 · 包导入与首次编辑基线

状态：施工规格草案，未分配正式 Task 编号。

## 目标行为

用户确认 ZIP → 校验原路径、manifest、槽位与字节 → 原子发布固定包的原件／清单及目录 → 从该来源建编辑记录时发布独立 r0。已有编辑记录可先按生成的文件预览，第一次真实编辑时原子落初始和编辑。创建空包时建立最小文件清单。

## 当前实现

ImportExportService.importDatapack 将解析结果交给 Runtime.registerParsedPack。openPackWorkingCopy 接收另选 ZIP；PackWorkingCopies.create 能从解析对象生成聚合文件。 文件路径和调用者见 [[ai/plan/0485-current-data-map|当前数据地图]]。

## 数据与施工

固定 ZIP 导入时也保留源文件与归档，可在目录记录持有原件 Blob／只读的源码清单；编辑态 r0 中写目标 manifest 和自己拥有的文件。仅有解析记录时标 generated 日后按现态建根。源包可有只读 r0。返回实际 recordId，新编辑记录不重用槽位上的旧 ID。

import-export.ts、runtime.ts 的注册／初始编辑命令、package-library.ts 的创建和 pack-storage.ts 的初次发布；复用 source.ts、project-source.ts 和归档路径校验。现有 fixed 槽照旧，选择同槽替换须有明确冲突行为。

结构与统一约束见 [[ai/plan/0485-storage-and-lifecycle-design|文件存储与生命周期设计]]。

## 开工依赖与边界

P01。可与 P03 的视图接线并行，实际联调须能创建 r0。

## 失败与重试

取消不建根。坏路径、重复路径、解包失败、槽位变化或配额失败不产生可见半包。旧实例升级受阻按 P01 处理；不从 work 键拿内容。

## 独立验收

真实 IDB 重开保留分片、二进制资产、原 ZIP，以及 generated 标记；A、B 同 ModId 不同版本各有 r0。重复导入和中途中断保持现版。打开预览并关闭不创建作者记录；首写冲突不得覆盖另一窗口先建好的根。

## 工作项

- [ ] 接通所列入口和数据变化。
- [ ] 跑本切片的正常、失败、重开、隔离与冲突检查，记录实际结果。

## 施工记录

待施工。返回 [[ai/plan/task-0485-authoring-pack-owns-files|0485 总索引]]。
