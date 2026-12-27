# Task 1031 · NEO 剧情 · 剧情引用与双向定位

状态：待验收

## 1. 目标与现状

story-editor/relations-model.ts 的 buildStoryRelations、storyRelationKey 处理剧情关系和来源身份。data-services/authoring/reference-index.ts、authoring-project-index.ts 已有候选、入出向与解析状态。样册 entry-navi.js 提供快速选择与上下文排序。 源码相对 src/ui，data-services 相对 src。

## 2. 目标设计

在 Story 角色或剧情引用字段复现名称加弱化 ID、快速搜索、当前上下文优先、高级选择、清空和定位。选择才写值，浏览只导航。右栏分潜在调用集和被引用，分清直接、间接以及实际引用位置。沿用已有索引和工作稿覆盖，按记录、表和实体消歧，缺失或多候选不猜目标。

## 3. 施工与边界

依赖 1030。遵循 [[ai/initiatives/neo-story/README|样册与共用管线裁定]]。NEO 仅切换视图，保留原版与现有工作稿。所有可滚动面板用浏览树同款自定义滑条。

- [x] 接通现有实例打开与返回，关联行直达节点、选项和字段。用同一查询与行组件供 Entry 消费，按需遍历去环，禁止每次正文输入全包扫描。
- [x] 按下述场景验证，记录证据与未覆盖项。

## 4. 验收标准

用 A→B→A、两处调用同一目标和跨包同名数据验证终止、位置不丢及歧义提示。修改调用后两端同步，返回恢复原行。历史引用按选定来源解释，无法确认时标明未知。

## 5. 施工记录

- 施工：NEO Story 引用使用现有作者项目精确解析，查询输入不直接写声明。复用关联剧情 quick combobox、通用高级选择弹层、自定义滑条；选中、清空才经过现有工作文件写入。定位进入工作台真实导航历史，不改引用。发言者、Story 转移、Entry 卡及区域等已接入字段按当前源解析；名称与弱化 ID 分开展示。Entry 保留原关联 Story 的真实选择与写入，复用一致视觉。
- 潜在调用集保留直接与间接位置，即使同一目标由多节点调用也分别呈现。遍历按记录/表/实体身份去环。被引用行进入实际调用节点，定位按钮可回到调用字段；选项以稳定 ID 重算数组位置。
- 历史使用各声明真实选定版本，不是历史全包快照。本篇历史值与分析无法确认一致时明确显示未知，不回退当前内容。未打开文档仍参与有效声明分析。
- 性能：原有数据服务的 ReferenceIndex 延迟至诊断/引用明细真正访问时构造；关系提取复用冻结声明的结果，正文修改只重新提取变动声明，不额外重复通用全包扫描。保留现有按修订文件读缓存。
- 测试：npm test -- tests/engineering-modularization/author-story-effective-relations.test.ts tests/engineering-modularization/author-story-effective-relations-ui.test.ts tests/engineering-modularization/working-content-query.test.ts tests/ui/workspace/neo-story-relations.test.ts tests/ui/workspace/neo-story.test.ts，5 文件 17 项通过。真实 UI 挂载的隔离作者项目中，两次调用 B 的位置均存在，跳转 B 后 Ribbon 返回 A，精确选择第二调用，查询输入不改 revision，选 C 后读取实际工作文件确认只有第二调用改变。模型覆盖环路、歧义和历史选择及无变动冻结文档复用。tsc --noEmit 通过。
- 实际浏览器：1030 的隔离 Edge 初次目视发现窄栏重叠，已调整单列引用容器与按钮自然换行。未另开用户浏览器重复验证；详细宽度/视觉和完整 Entry 关联路径纳入 1035 联验。当前为施工自测通过、待负责人验收。
