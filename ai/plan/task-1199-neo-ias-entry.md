# Task 1199 · 重建区域主栏与地点、导航编辑

状态：待处理

## 1. 任务目标与范围

基本信息含封面、主题和所属世界线。默认地点编辑 defaultSpots。导航与相邻编辑 navigationMapId 和单向相邻。进入与揭示呈现原有条件、进入效果与发现规则。

## 2. 当前实现与调查入口

runtime-editor/neo-world-area.ts、neo-world-defaults.ts、create-world-area-edits.ts 与 AreaDef。 以 src/ui 下的实际调用链和工作树为准。

## 3. 目标设计与施工方案

复用世界线集合与 Entry 引用控件，候选按当前作者来源限定。导航图可跳往已有地图编辑器。地点反查留在右侧。变更归属时沿用原校验与冲突反馈。

## 4. 依赖与施工边界

前置任务为1198 试点合格。执行 [[ai/initiatives/neo-ias-entry/README|IAS 重建设计]]，旧版分栏裁定已撤销。遵循 [[ai/initiatives/editor-capabilities/layers|现行分层裁定]]，允许从零重建，无旧 UI 与旧格式兼容要求。

## 5. 验收标准

改导航图、取消改归属、移出默认地点并返回，检查旧新反查和保存差异。不得写地点文件或自动添加反向边。地图不可用时仍可查看并修正现有引用。

## 6. 工作项

- [ ] 重建区域主栏与地点、导航编辑，标明 Entry 对应实现及 IAS 接入位置
- [ ] 按验收标准逐项记录证据与偏差

## 7. 施工记录

待施工。
