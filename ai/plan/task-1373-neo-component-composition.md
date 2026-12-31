# Task 1373 · 对照四类页面的交互分叉与专业边界

状态：待验收

## 1. 任务目标与范围

解释相同操作为何表现不同，区分可合并与必须独立的部分。

## 2. 当前实现

选 StoryEntry、Enhancement、Init 和普通实体 NPC。核查 document-projection.ts 与 controller.ts 中 open-story-materials 的实际可达性及现行资料入口。

## 3. 目标设计

按同一种用户意图对比渲染、事件、命令受理与错误归属。StoryEntry 提供视觉参照，不能把 Story 业务依赖推广到所有页面。

## 4. 施工方案

选引用选择、集合增删、可选字段、保存失败四条路径，覆盖适用页面。查键盘、焦点、历史只读、切换实例、迟到回调、销毁重挂和样式冷开。

## 5. 依赖与施工边界

依赖 1372。保留演出、画布与资源处理的专业性。旧快捷入口是否恢复只提建议。 遵循 [[ai/initiatives/neo-component-composition/README|专题约定]]。

## 6. 验收标准

逐项给出直接复用、补公共能力、保留特化、可清理或缺证结论，说明影响、反证及最小验证。

## 7. 工作项

- [x] 解释相同操作为何表现不同，区分可合并与必须独立的部分
- [x] 回写证据、未验项及结论

## 8. 施工记录

对照真实 StoryEntry、Init、Enhancement、NPC 投影及事件/保存，核实 Story 关联资料旧快捷入口和工作文件替代；见 component-audit.md §3。 [[ai/initiatives/neo-component-composition/component-audit|审查报告]]。源码只读，既存测试为参考，并非本轮实机复验。
