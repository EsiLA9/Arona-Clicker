# Task 0682 · 从 Entry 关联剧情提炼引用选择、身份展示与往返

状态：待验收

## 1. 任务目标与范围

归属 [实体正文与检查器统一设计](../initiatives/entity-ui-design/README.md)。仅调查和设计中、右栏内容区。禁止修改产品、左栏和各栏顶部，禁止启动实体施工。

从 Entry 的关联剧情提炼查找、确认、查看来源、跳转和返回规则。交付 references.md，含现行调用图、复用判定、状态转换表、目标身份样式和两组跨实体分镜。

## 2. 当前实现

从 src/ui/story-editor/controller.ts 追 linked-story-combobox.ts、linked-story-navi.ts、linked-story-attachment.ts 与 workspace/author-navi.ts。prepareLinkedStoryAttachment 使用已解析字段值；openLinkedStoryNavi 复用目录投影。对照 reference-navi.ts、components/shared/condition-reference-picker.ts、entity-workbench.ts 的 jumps 与索引。tests/engineering-modularization/author-linked-story-navi.test.ts 已保护浏览、取消和过期确认。

## 3. 目标设计

区分当前写入值、搜索词、高亮候选和打开查阅的对象。短列表就地选，长列表可从快速搜索带词进入完整选择窗。行内名称优先，类型、来源与 ID 辅助辨认。查阅不回填，确认前复核来源、版本、草稿身份与行是否存在。多来源冲突可查阅可辨认的具体来源，无法唯一表达时禁填。返回恢复原行、展开、滚动和未提交输入。历史态按有效版本查阅，禁止写入。

## 4. 调查与设计步骤

对照 Entry→Story、商品→物品、变体→原型、商品→店内分区、招募池→多名变体。列出候选范围、依赖、筛选、分页或长列表、去重、取消、清空、反查及引用方定位。逐项核对 empty、missing、ambiguous、outside、pending、invalid、ready 与迟到回执。评估 target-view.ts、components/story/story-identity.ts、editor-entity-icon.ts 的复用，区分剧情渐变、紧凑关系行和文本提示。说明标题、类型图标、辅助 ID、对比与缺失态，颜色不能单独传意。

## 5. 依赖与边界

可与 0681 并行。对照 0648、0655、0671 的实际落地状态。允许在中右栏字段唤起的选择窗内借用树投影，绝不调整工作台左树、筛选、顶部或全局导航。业务候选范围、身份解析和回填命令由原有权威持有。

## 6. 验收标准

分镜演示两个同名来源、旧候选失效、只读跳转、移除后返回、重复多选、搜索未确认即关闭。每一步能判断是否写入、写到哪一行、锚点失效如何处理。提出抽取的每项能力都有第二个真实消费者和不适用反例。

## 7. 工作项

- [x] Entry 管线与第二消费者对照
- [x] 选择、往返和失效状态表
- [x] 身份展示及长列表分镜

## 8. 工作记录

基线 189b2a5e。[交付资料](../initiatives/entity-ui-design/references.md)。复核关联剧情快捷搜索、完整选择、附件与来源校验，区分跨表、局部与多选。浏览器实测搜索后取消，字段与工作副本修订不变。其余跨实体行为为设计推演。 本轮止于设计审阅。
