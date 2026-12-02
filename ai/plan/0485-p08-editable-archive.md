# 0485 / P08 · 可编辑归档与运行 ZIP

状态：施工规格草案，未分配正式 Task 编号。

## 目标行为

下载可编辑包 → 固定输入打包 → 重新导入创建新记录及基线／当前修订。另选运行 ZIP → 校验组合 → 下载目标包标准 ZIP → 可作为固定包导入。普通态转换共用已验证构建。

## 当前实现

Runtime.exportPackRecord 从 PackManager.exportPack 取解析快照，Runtime 编辑器另有 downloadRuntimeEditorPack。普通态转换走 PackManager.convertEditingPackToNormal。 文件路径和调用者见 [[ai/plan/0485-current-data-map|当前数据地图]]。

## 数据与施工

编辑归档固定 [recordId, revision, auxiliaryVersion]，携带实际 bytes、基线和恢复数据。运行导出固定目标版本及依赖组合，从构建有效产物产出普通 ZIP。

import-export.ts、datapack-actions.ts、runtime.ts 的文件导出／转换与 archive-writer.ts。落地设计页中的结构和版本识别，重绑恢复地址并核对源基础版本。

结构与统一约束见 [[ai/plan/0485-storage-and-lifecycle-design|文件存储与生命周期设计]]。

## 开工依赖与边界

P02、P04、P06；与 P07 并行。

## 失败与重试

非法归档不先发布目录；配额或槽冲突不覆盖现包。编辑导出可带坏 JSON；运行 ZIP 明确返回路径级错误。导出过程中源头推进不污染成品。

## 独立验收

重导入后独立重启，字节、资产、恢复基线、坏 JSON、待修正输入可回读；A′ 新 recordId。A/B 同 ModId 不互串。另校验运行 ZIP 标准往返、旧导出直读作者 datapack 入口切换与版本冲突。

## 工作项

- [ ] 接通所列入口和数据变化。
- [ ] 跑本切片的正常、失败、重开、隔离与冲突检查，记录实际结果。

## 施工记录

待施工。返回 [[ai/plan/task-0485-authoring-pack-owns-files|0485 总索引]]。
