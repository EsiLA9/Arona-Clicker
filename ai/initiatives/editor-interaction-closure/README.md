# R01 · NEO 现行交互收尾

让同一位作者在正式页面中选取引用、修正输入、辨认来源和恢复失败时得到一致结果。

## 施工关系

1375 → 1376。1377、1378、1379 可独立核对，共同进入 1380。

- [[ai/plan/task-1375-editor-interaction-closure|1375 核对 Navi 共享管线与旧入口]]
- [[ai/plan/task-1376-editor-interaction-closure|1376 统一 Navi 选择行为并迁移独立入口]]
- [[ai/plan/task-1377-editor-interaction-closure|1377 核对待修正输入与保存失败反馈]]
- [[ai/plan/task-1378-editor-interaction-closure|1378 收束来源、版本与文件诊断展示]]
- [[ai/plan/task-1379-editor-interaction-closure|1379 清理已不可达的 Story 资料快捷路径]]
- [[ai/plan/task-1380-editor-interaction-closure|1380 生产页面联合验收]]

## Navi 的复用边界

同一字段的快速下拉和高级弹窗共用候选、搜索、身份校验与提交逻辑。以 StoryEntry 关联剧情和适用 Init 分别验证单选、集合多选。定位文件组与诊断修复预览只消费选择结果，业务副作用由各自入口控制。现行行为已满足时保留实现。

## 约定与交付

沿用生产 Navi、StoryEntry 交互及现行身份展示。搁置 Gallery、样册与新组件服务。保留专业工具的领域行为。调查起点为历史修订 38cc12e6 的 component-audit.md，各结论须以现行消费者复核。

仅限现行编辑器。保持精确采用包范围、工作稿与玩家实例隔离、历史只读及原包保存回执。Afterclass 独立推进。各任务在施工记录中写明真实入口、证据与未验项，组末汇总。登记计划不构成开工或人工验收。
