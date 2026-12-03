# 0485 / P08 · 可编辑归档与运行 ZIP

状态：可编辑归档与运行 ZIP 已接通。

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

- [x] 从固定作者修订独立导出两种 ZIP，并在导入时按格式分流。
- [x] Chromium 验证坏原文、基线、辅助项往返及运行 ZIP 校验。

## 施工记录

包库提供「导出可编辑归档」「导出运行 ZIP」。编辑归档记录当前文件、基线和待修正输入；导入使用新 recordId，按目标版本原子建立基线和当前文件。运行 ZIP 与复制为普通态共用候选解析及组合校验，只含正式包文件。Chromium 独立重开验证待修正输入，验证坏文本和基线的配对回读及拒绝生成坏运行 ZIP。格式目前保存所选版本和恢复基线，历史全量不打入。返回 [[ai/plan/task-0485-authoring-pack-owns-files|0485 总索引]]。
