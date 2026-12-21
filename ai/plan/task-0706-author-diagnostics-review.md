# Task 0706 · 工作台诊断清单、筛选与精确定位

状态：待处理

## 1. 任务目标与范围

归属 [高级编辑器统一诊断与问题定位](../initiatives/author-diagnostics/README.md)。在现有内容检查入口让作者一眼看出哪项工作受阻，点击后到真正需要修改的对象。

## 2. 当前实现

controller-actions-datapack.ts 调 openAuthorDiagnosticReview。workspace/author-diagnostic-review.ts 已有 authorDiagnosticSummary、分页、“打开这一处”、修复及移动。tests/ui/workspace/author-diagnostic-review.test.ts 已保护坏原文与转义指针定位。

## 3. 目标设计

扩展现有检查界面。先给影响范围与检查完整度，按当前包、相关包、当前对象及阻断状态缩小结果。问题行显示作者语言的原因、位置、影响、下一步；技术细节按需展开。优先定位确切字段，其次声明、文件、包。保留来源区分与关联方，不猜同 ID 目标。

## 4. 施工方案

复用已有入口、ModalManager 与工作台导航。定位前核对报告、recordEpoch、fileToken 和指针，失效时允许重新检查。返回保持筛选、滚动、选中与原稿。空列表、未完成、失败和过期各有独立画面。保留原有移动、预览与撤销。

## 5. 依赖与施工边界

接 0704、0705。使用 frontend-design 和 Authoring 现行规范。可参考 0694 原型，不依赖它已落地，不改全局栏头、左栏与工作台布局。

按[五组交接约定](../initiatives/author-support.md)核实前置成果。只执行本编号，不改变其他任务和 Focus。源码简称按所属模块定位，施工前核实现行调用方与测试。涉及重要行为时先建立回归证据，再迁移真实消费者。

## 6. 验收标准

真实 /game 复查缺失剧情、同 ID 多来源、坏 JSON、转义指针、已移动文件、只读历史及长列表。能从问题到目标再返回；无精确证据时只开可信层级并说明，绝不选错兄弟。

提交时记录实际命令、样本、前后差异及未验项。测试统一走 npm test，临时证据归 .test-artifacts/。区分自动化、浏览器实测与人工验收。

## 7. 工作项

- [ ] 清单与筛选
- [ ] 定位与返回
- [ ] 浏览器及原能力回归

## 8. 施工记录

待施工。
