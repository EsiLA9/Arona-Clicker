# Task 1375 · 核对 Navi 共享管线与旧入口

状态：待验收

## 1. 任务目标与范围

以 Entry「关联剧情」单选和「适用 Init」集合多选为基准，交付入口对照表。分别追踪字段、独立选择与历史分支的实际可达性。

## 2. 当前实现

以下路径相对 src/ui，按调用顺序核对。

- story-editor/authoring-view.ts → working-entry-fields.ts 的 renderWorkingEntrySelect。核对 storyId 和 availableInits 如何传入 neo.navi，以及未提供 neo.navi 时谁能进入回退分支。
- story-editor/document-projection.ts 装配 storyNaviProvider、目录、异步分组筛选和 save。核对 neo-navi.ts 的 referenceField、neo-reference.ts 的候选身份及 view.ts 的 bindNavi 与释放。
- components/shared/navi.ts 的 renderNavi、bindNavi、session、picker、renderNaviChooser、bindNaviChooser。追踪 rows、matches、valid、commit、unique、naviWitness 与最近记录。区分从快速框转入和直接打开高级弹窗。
- workspace/author-navi.ts 的 openAuthorNavi 有两个独立消费者，分别见 author-organization-controls.ts、author-diagnostic-review.ts。
- story-editor/controller.ts 的 openContentNavi、captureLinkedStoryNavi、updateLinkedStoryInput、openWorkingEntryStoryNavi，追到 linked-story-combobox.ts 的 openLinkedStoryCombobox 和 linked-story-navi.ts 的 openLinkedStoryNavi。核对 binding-document.ts、binding-node-interactions.ts、entry-actions.ts 和非 Entry 引用场景。

## 3. 目标设计

同字段两种展示共用业务候选、匹配规则、身份与提交。允许快速框截断结果，高级弹窗叠加目录、最近与筛选。单选替换，多选追加或整批确认。独立选择的确认含义由消费者决定。

## 4. 施工方案

对每个入口列出触发控件、可达条件、选中键、初值、搜索及排序、来源和修订、失效判断、确认副作用与释放位置。对照 tests/ui/workspace/neo-navi.test.ts、tests/engineering-modularization 下的 author-navi、author-linked-story-navi、neo-navi-witness 测试，区分直接调用和生产可达。

特别核对 NaviChooserState.commit 返回给调用方的参数是字符串数组，而旧回调收到整行。检查同值异来源、同名文件组、阶段为空、重复目录位置和重新读取后候选变化能否无歧义还原。单独列出 storyNaviRows、naviResults、linkedStoryNaviResults 仍存的消费者。

## 5. 依赖与施工边界

只调查。不要由旧文件名、测试能打开弹窗或字段缺省分支推断生产可达性。 参见 [[ai/initiatives/editor-interaction-closure/README|专题约定]]。

## 6. 验收标准

对两个字段、两个独立入口及 Story 专用快选和弹窗逐项判定已共享、可等价迁移、保留或证实不可达。记录证据和缺口，给出 1376 的最小改动清单。

## 7. 工作项

- [ ] 画出 Entry 快选与高级弹窗的实际调用链。
- [ ] 核对独立入口及 Story 专用路径的生产可达性。
- [ ] 回写身份映射、交互差异和迁移条件。

## 8. 施工记录

调查并绘制真实调用链，详见 [[ai/initiatives/editor-interaction-closure/r01-delivery|R01 交付记录]]。确认两个字段已共享 session 和 commit；两独立入口只消费原行定位/预览，旧 Story 专用路径/query 保留并记录可达证据缺口。
