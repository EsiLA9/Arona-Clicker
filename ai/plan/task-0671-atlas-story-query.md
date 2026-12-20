# Task 0671 · Story 有效来源查询与关联分析迁移

状态：待处理

## 1. 任务目标与范围

归属 [GALHCG 审阅整改](../initiatives/atlas-review/README.md)。作者改动尚未打开的 Story 文件，或切换 Entry 的历史选择后，潜在调用、反向引用、Flag 提示和跳转应解释同一份有效内容。将来源判断及失效条件移出页面，优先交付这一条完整链路。

## 2. 当前实现

`src/ui/story-editor/controller.ts` 的 `authorRelations` 订阅会话，遍历运行包、可编辑工程及依赖，给无工作文件的包合成声明，还按 generation、project、revision、issue 和 selections 缓存结果。`refreshAuthorAnalysis` 合并通知并触发工作台刷新。`author-story-analysis.ts` 的 `buildAuthorStoryAnalysis` 已用 `createAuthoringProjectIndex`，同时引用 UI 的 `relations-model` 和 `StoryEditorTarget`。`src/data-services/authoring/author-content-session.ts` 以 owner 与 ContentId 选择版本。`author-content-session.test.ts` 明确断言多个视图共享同一选择。审阅中“只让一个视图切换”指操作发起点，不能据此引入标签私有版本。

## 3. 目标设计

在 src/data-services/authoring 下建立随作者会话释放的 Story 来源查询。由宿主注入运行包快照、目录编辑资格、已接纳工程及会话读取端口。输入根 recordId，输出只读快照及可验证的代次，包含各来源的 recordId、mod、依赖、修订、工程或加载问题和选择集合。根不可用时区分装入中、无效和过期，局部失败只影响依赖该来源的查询。恢复未定不得偷读 current，过期结果不得发布。

反查观察所有可编辑工程及其依赖，正向解析限定在声明自身、合法依赖和 base。保留只读包的三张 Story 表、声明次序与定位。选择按包身份、纪元和声明隔离。相同输入复用分析，工程接纳、身份替换、依赖或编辑资格变化、版本恢复和选择变化都能失效。UI 仅投影目标、文案和导航，缺失与歧义可辨，保留原 ID。领域层不得反向导入 UI。

## 4. 施工方案

先给双视图、未打开文件和运行包切换补特征测试。抽出来源枚举与只读适配，再迁移缓存、选择和订阅释放。沿 `authorRelations` 的消费者逐个接入，对照 `linked-story-navi.ts` 区分目录展示与目标解析。必要时拆出关系计算的纯数据部分。删除控制器中的第二套来源推断与失效比较，保留调度刷新和展示。

## 5. 依赖与施工边界

复核 0638、0639、0648、0655、0656 的现行行为。先交付快照和失效约定给 0672、0673。0674 可独立准备夹具。禁止把未接纳的输入框草稿当成正式工程。

## 6. 验收标准

通过 npm test 复跑 author-content-session、author-story-effective-relations 及其 UI 用例。记录索引构造次数，重复读取、仅移动选区不重建。/game 两个浏览实例查看同一 Entry，从一处改版本，另一处复用选择且选区独立，另一个声明不变。跳转再返回，核对缺失目标禁跳、反查和 Flag 同步变化。让旧包晚于新包返回，验证无旧结果覆盖，关闭会话后无订阅回调。

## 7. 工作项

- [ ] 领域查询及失效测试
- [ ] 关联消费者迁移并移除页面重复判断
- [ ] 双视图与构造次数证据

## 8. 施工记录

待施工。
