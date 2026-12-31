# Task 1383 · 核对控制器的状态所有权

状态：待验收

## 1. 任务目标与范围

定位重复掌权和过宽的控制器依赖。

## 2. 当前实现

核对 UIController、StoryEditorController、EditorApplication、EditorWorkbench 与 PackWorkingCopies 的现行实现及实际对应符号。

## 3. 目标设计

对焦点、活动文档、待修正输入、修订、保存回执分别标注可写方和派生读者。

## 4. 施工方案

沿切页、关闭、同 Mod 换包和迟到回执追踪赋值与清理。对每个候选写出现实风险、最小改动和保留理由。

## 5. 依赖与施工边界

依赖 1381，可与 1382 协调调查。只交付候选，不按行数拆类。 遵循 [[ai/initiatives/editor-structure-closure/README|专题约定]]。

## 6. 验收标准

区分必要协调、只读投影、重复状态和无效转发，给出可验证的候选短表或明确无项。

## 7. 工作项

- [x] 定位重复掌权和过宽的控制器依赖。
- [x] 区分必要协调、只读投影、重复状态和无效转发，给出可验证的候选短表或明确无项。
- [x] 记录修订、验证依据和未覆盖项。

## 8. 施工记录

在 1381 的入口图上，追查 UIController、StoryEditorController 与其文档会话、EditorApplication、EditorWorkbench、PackWorkingCopies 的实际赋值/释放路径；逐项核对切页、关闭、同 Mod 换包、迟到回执。状态表和带风险/最小方案的候选见 [[ai/initiatives/editor-structure-closure/r02-first-audit|R02 第一批调查]]。未证实五方竞争同一文件所有权，不主张拆类；旧选择器的特殊来源可达性未做动态证明。仅文档，待负责人验收，在 1383 停止。
