# Task 1372 · 逆向盘点生产控件与实际消费者

状态：待验收

## 1. 任务目标与范围

从用户操作反查实际生产组件，补齐 1337、1338 后的变化。

## 2. 当前实现

从 components/shared 的 neo-controls、switch-tabs、navi、neo-document-identity、neo-relation-card 及 story-editor/neo-collection 入手。再反查页面局部模板、事件和样式，避免漏掉未使用公共导出的控件。

## 3. 目标设计

按基础控件、作者语义组件、专业工具分类。记录生产符号、样式入口、挂载与释放、输入数据、消费者及测试。

## 4. 施工方案

覆盖字段、可选值、菜单、Tabs、引用、身份、集合、资源预览、滚动、失败与重试。区分行为共享、仅共享样式、独立实现、不可达残留。

## 5. 依赖与施工边界

无前置。复用既有调查，不按文件名或 CSS 命中次数判定复用。 遵循 [[ai/initiatives/neo-component-composition/README|专题约定]]。

## 6. 验收标准

形成控件与消费者对照表。重复候选给出双方的实际调用点和差异，缺乏证据单列。

## 7. 工作项

- [x] 从用户操作反查实际生产组件，补齐 1337、1338 后的变化
- [x] 回写证据、未验项及结论

## 8. 施工记录

核对真实生产控件导出、消费者、绑定、CSS、候选/只读、历史与释放；见 component-audit.md §2，区分 R/S/D/T/H。 [[ai/initiatives/neo-component-composition/component-audit|审查报告]]。源码只读，既存测试为参考，并非本轮实机复验。
