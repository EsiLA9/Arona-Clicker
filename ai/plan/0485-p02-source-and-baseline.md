# 0485 / P02 · 包导入与首次编辑基线

状态：P02 基础管线已实现，等待 P03 首链判定。

## 目标行为

用户确认 ZIP → 校验原路径、manifest、槽位与字节 → 原子发布固定包的原件／清单及目录 → 从该来源建编辑记录时发布独立 r0。已有编辑记录可先按生成的文件预览，第一次真实编辑时原子落初始和编辑。创建空包时建立最小文件清单。

## 当前实现

施工前，ImportExportService.importDatapack 将解析结果交给 Runtime.registerParsedPack。openPackWorkingCopy 接收另选 ZIP；PackWorkingCopies.create 能从解析对象生成聚合文件。文件路径和调用者见 [[ai/plan/0485-current-data-map|当前数据地图]]。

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

- [x] 接通 ZIP 确认导入、独立编辑态创建、预览与首次提交。
- [x] 用真实 IndexedDB 验证成功、失败、独立重开及首次保存冲突。

## 施工记录

1. **ZIP 导入。** `ImportExportService.importDatapack → preparePackImport → Runtime.registerZipSource → PackageLibrary.importZipSource → IndexedDbPackSnapshotStore.save`。准备阶段校验路径、重复条目、CRC 与包内容并提取字节。用户确认后一次发布目录、只读来源 r0、全文件和原 ZIP。取消预览没有目录写入。相同 ZIP 重导复用记录，不同来源字节或占用槽位报冲突。普通态源包仍可按既有启用限制移除，副本保有自己的字节。
2. **编辑态创建。** 包库「复制为新编辑态」「新建空编辑态」经 Runtime 对应作者命令进入 `PackageLibrary.createFileEditingPack` 或 `createEmptyFileEditing`。正式创建分配一次性 `editing:<UUID>`，与目录一起提交 r0。复制保留分片路径及未变文件的原字节，只重写需要表达目标版本的 JSON 身份字段。生成基线有明确来源标记。
3. **首次保存。** 数据包「编辑文件」进入 `Runtime.previewAuthorFilePack`。尚未接管的编辑态记录在打开预览时只从包记录生成文件，不写存储。明确保存时经 `saveAuthorFilePack` 在同一事务创建 r0、提交 r1 并发布目录；已有作者根的普通文件写入只推进作者修订。两个窗口不得为同一记录分别初始化。已有旧工作副本的记录继续从原入口处理。
4. **真实数据库验证。** [Chromium 验证](../../tests/engineering-modularization/author-pack-indexeddb.test.ts) 使用真实导入确认回调、Runtime、持久化和全新 Runtime／连接。覆盖取消、重复路径、非法路径、同槽来源冲突、导入和首写的配额故障、两连接竞争和独立重开。重开能读出原 ZIP、编辑态分片和二进制资产，以及既有记录的生成 r0 与首存 r1。旧 `work:`、Story Draft 和 Runtime Draft 的哨兵值保留。

### 一次真实运行的记录

| 操作 | 实际 recordId | 作者修订 |
| --- | --- | --- |
| 确认导入固定 ZIP | `p02-sample@1` | 只读 r0 |
| 复制为编辑版本 `1-dev` | `editing:a2a86a4c-5b7d-4d10-a056-fc068d46840e` | r0 |
| 同 ModId 复制为 `1-review` | `editing:dcb2f0d0-5bb1-4bab-8ff1-0d3e3ded5c89` | 独立 r0 |
| 新建空编辑态 | `editing:9252088f-ce11-46b2-96e2-d9449bd73391` | r0 |
| 既有记录预览后首次保存 | `editing:p02-legacy@1` | 预览无作者根，成功时原子写入 r0 和 r1 |

最后一项的失败尝试将目录和作者存储留在原状；重试成功后目录从 r6 到 r7，独立重开读到生成基线和 r1 原始文本，另一窗口的过期首写被拒绝。普通态源包随后移除，编辑副本仍能从自己的 r0 读取。74 项关联回归通过，最终修改后另复跑真实 IndexedDB 与旧写入口 3 项。

P02 接入范围是包库和普通 JSON 文件入口的显式保存。Spot、共享表单自动保存与其关闭重开验收仍归 P03；作者修订的运行应用归 P06，已有保存修订时会阻止当前入口使用旧内容。编辑态文件记录的删除仍归 P07。返回 [[ai/plan/task-0485-authoring-pack-owns-files|0485 总索引]]。
