# Task 0926 · 世界、图鉴与实体编辑能力

状态：待验收

## 1. 任务目标与范围

在复用工作区与作者数据服务的同时隔离世界、图鉴和实体编辑行为。

## 2. 当前实现

bindRuntimeEditorCodexActions 约 169 行，world-browser-provider、world-authoring-source、codex、entity-workbench 和 entity-document 连接不同工具。

主责索引 0926 共 38 条。基准路径样本 `src/ui/components/shared/editor-entity-icon.ts`、`src/ui/runtime-editor/codex-details/field-tree.ts`、`src/ui/runtime-editor/codex-details/index.ts`。关联验证样本 `tests/engineering-modularization/author-world-entity-sources.test.ts`、`tests/engineering-modularization/entity-document.test.ts`。

## 3. 目标设计

实体浏览、文档、图鉴详情和世界编辑行为有各自入口，使用统一版本、选择和文档协议。编辑器无需持有整个玩家 Controller。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。按 Area、Spot、支付条件和实体详情各追一条真实路径，清理重复分发与历史直写。核查公开入口、证据不足保留项与跨版本来源。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/editor-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0925，只以本项实际消费的既有成果为前置。保留现有工程读写、三种版本、历史与工具跳转。测试使用隔离作者工程，不写真实工作稿。作者数据服务本身跨组交给 0933–0935。

## 6. 验收标准

世界工具和故事工具互跳后位置与文档正确。entity-document、entity-routes、world-forms 等相关回归通过，提交两个编辑器门面的职责差异。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 按 Area、Spot、支付条件和实体详情各追一条真实路径，清理重复分发与历史直写。
- [x] 世界工具和故事工具互跳后位置与文档正确。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

- 图鉴选择、查找文字、详情标签和历史归图鉴阅读会话；界面消失会释放事件，阅读位置仍保留。重复绑定或两宿主复用一个 DOM 只让当前所有者收到操作。原 actions.ts 里完整的图鉴绑定、DOM 补绘与 ID/原文复制已退出。一次有效输入从读取有效图鉴两遍变成一遍，把相同投影交给局部重绘；未跨操作缓存可能过期的数据。
- 实体列表/文档只用所属包、原始修订和当前有效声明来区分来源；不从页面组件取得 UIController。上层组装只读实体数据与打开具体文件/导航/更新当前文档的能力。历史实例仍显示历史值，写操作仍检查当前工作副本、修订与视图；相同 ID 不会让其它包的修改误写回来。已有 entity-document、entity-routes、working-spot-payments 的数据逻辑保留。
- Area 单向/双向连接规划归 working-area。只对同一 Init 合法目标建立边，在同一工作副本计算两端的修改；确认后检查来源、版本、DOM 存活再提交一次。Spot 的支付和升级沿既有工作文件及条件委派，保留拒绝值，不在图鉴翻动时写稿。
- 对照组前 533657ef：实体/世界表单/支付 5 文件 16/16 通过。候选 9 文件 28/28，通过实际打开图鉴、过滤、关闭并重开保持读态、旧实例不能再提交，以及跨文件区域双边、支付拒绝后保留输入、历史实体跨版本的用例。维护页曾被整合顺序打断，修正所属动作接口后纳入以上联合回归。没有把测试里的文档写入本机作者存档。
- 本片清点的 38 条来源路径中，运行时图鉴各子模板与 DOM 差异更新、世界视图的区域/设施专属字段、实体表单使用既有对象的渲染与校验已经有独立职责，未为迁移而增加转发器。已拆出的工具不共享一个全能 context。完整浏览器与剩余复杂性见本组交接。
