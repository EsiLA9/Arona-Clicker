# Task 0512 · 行动事件地点与策略资料

状态：待处理

## 交付与依赖

[高级编辑器实体分区与逐类编辑](../initiatives/workbench-entities/README.md) · 0504 后建六表夹具。复用 0503 的分区描述和 0504 的文档生命周期。

行动 / 事件与地点；动作与卡池；学生与策略。负责 `operationEvents`、`operationLocations`、`operationActions`、`studentOperationProfiles`、`operationStrategyProfiles`、`operationCardPools`。

## 建设路径

按 contracts/operation.ts 六表接入。事件中栏编辑 initId、resumeVersion、locationIds、initialLocationId、目标和轨道，地点区分 scene 与 combat。动作编辑参与者和能力条件，卡池编辑 selector 及有序加权条目，学生档案编辑 characterId 与候选、优先动作，策略编辑 biases。

右栏从事件列首地点、关联地点和卡池，从卡池到动作，从学生到角色；共享地点只做链接。局部 track、fact 在所属事件内选取。复用 operation-definition-validation.ts 与 operation-tactical-definition-validation.ts 所在的现行校验路径，禁止 UI 推算阶段或自动提升恢复版本。

## 接入与失败处理

在 /game 通过 EditorWorkbench 的 Explorer 提供左树，沿 Controller 的实例切换进入中栏。以 0493 成功装载范围为通用入口。普通包只读，编辑态按来源记录与修订写入工作副本。新建先明确可写包与类型，按表校验键和路径，提交成功后定位新项。列表筛选与折叠不修改数据。保留未展示字段，失效引用显示原键，0500 回填前复查类型和范围。切换时保存选中子项与输入现场，迟到结果不得更新新实例；冲突保留草稿并给出来源路径。硬保存与运行状态沿用 0494。

## 验收

基础包无六表，先建可通过现行装载的最小六表夹具。故意移除首地点、填错动作各定位一处，修正后保存重载，确认权重和版本未被重写。空包可显式新建。

通过 npm test 运行相关行为回归，以实际来源重读结果核对写入边界。在 /game 记录可重放的操作、实际结果与未验项，负责人体验另记。
