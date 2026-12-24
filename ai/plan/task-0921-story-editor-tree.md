# Task 0921 · 故事目录、关系与引用导航

状态：待验收

## 1. 任务目标与范围

让不同目录中的相同条目既保留导航来源，也共享正确的引用事实。

## 2. 当前实现

bindDirectoryInstance、directory-management、relations-model、linked-story-navi 等涉及多层目录与引用。

主责索引 0921 共 18 条。基准路径样本 `src/ui/story-editor/condition-reference-navi.ts`、`src/ui/story-editor/directory-instance.ts`、`src/ui/story-editor/directory-management-state.ts`。关联验证样本 `tests/engineering-modularization/author-linked-story-navi.test.ts`、`tests/ui/workspace/historical-entry-identity.test.ts`。

## 3. 目标设计

目录实例处理展开与选择，关系投影统一提供调用者、被调用者、归属与导航信息。引用跳转不修改文档内容。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。迁出目录事件、关系索引消费与路径恢复，复用工作台来源和版本。核查同 Entry 多归属、嵌套池和失效引用。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/editor-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0920，只以本项实际消费的既有成果为前置。保留现有工程读写、三种版本、历史与工具跳转。测试使用隔离作者工程，不写真实工作稿。作者数据服务本身跨组交给 0933–0935。

## 6. 验收标准

通过 author-story-effective-relations 与 linked-story-navi，验证同对象不同目录定位、历史版本关系更新、空引用回退和返回滚动。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 迁出目录事件、关系索引消费与路径恢复，复用工作台来源和版本。
- [x] 通过 author-story-effective-relations 与 linked-story-navi，验证同对象不同目录定位、历史版本关系更新、空引用回退和返回滚动。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

### 真实目录实例与关系分析接线

- 新 `story-editor/directory-mount.ts` 接管真实 StoryDirectory 工作区 mount 的 click/input/change、AbortController、预览工作文件订阅和释放。树行以 placementKey 查找同层物理位置而不是 Entry id；展开/选择保持原 editorDirectoryClick 和 directoryManagement 导航状态，引用点击沿实际 sourceKey、initId、owner 与逻辑目录键的已有跳转。历史投影保留只读 tab/candidate/view-design 导航，不允许写。写入口统一检查实例仍活跃、作者文件 generation、运行包 revision、来源仍合法；异步选包/创建文件回调再次验证当前 scope。目录 dirty/preview/save 仍由已有 DirectoryManagement 与 working copy 负责，原 focus/selection、预览小区域 patch 和弹层失效不另造实现。
- StoryEditorController.bindDirectoryInstance 真实入口改调用窄 DirectoryMountPort，宿主仅映射版本、工作文件准备、modal、导航、渲染、精确订阅及目标实例 identity；未把 Controller 或全 runtime 传入新 binder。保留目录版本 provider 和历史状态 owner，不在 binder 写整个工作台。
- 新 `directory-reference-projection.ts` 将引用的 source-aware 去重统一为 kind/id/source，不丢同一 Entry 在其他文件、Mod/草稿来源的记录。现有目录查询从已装载包、实际工作文件、草稿和运行 Registry 沿原有优先规则提供输入；目录引用跳转不修改声明。
- 新 `author-story-analysis-session.ts` 持有关系分析的实际跨源 scope（本工程、依赖、其他编辑态来源的 reverse refs、Base）、版本选择、发布态数据适配、未恢复/加载状态、稳定缓存和订阅/合并刷新。Controller.authorRelations、refreshAuthorAnalysis、releaseAuthorAnalysis 都实际转接；原 analysis core 的 occurrence identity 与 legal resolution 保持。失效只针对实际观察来源，不用目录位置推断定义身份。

### 18 条主责路径对账

| 路径组 | 处置 |
| --- | --- |
| directory-instance、directory-management-state、directory-management、directory-status、sidebar-tree | 原资料/操作/目录模型、有效性与位置树保留。实际 mount 事件和引用去重已迁出大控制器；不重复实现目录实体写入。 |
| relations-model、relations-view | 保留统一引用投影；实际作者来源/修订分析 session 接入现有 core（author-story-analysis）。 |
| condition-reference-picker、condition-reference-navi、linked-story-attachment、linked-story-combobox、linked-story-navi、local-flag-navi、reference-navi、identity | 已各自承担局部选择、引用解析或身份规划；本次不重复抽象，沿既有 call/return，版本/来源继续由实际 owner 决定。 |
| author-linked-story-navi、historical-entry-identity、story-search-behavior 三回归 | 原断言全部保留并通过；新增 standalone mount 验证真实守卫。 |

### 验收证据

- 直接 Vitest 隔离日志：首次组内 8 文件中 7 文件得到 25 个通过；关系有效投影/实际 UI、linked Story、historical identity、search、history、Entry/Pool 均正式执行通过。仅并发的 Story forms worker 出现 unexpected exit，单独复跑不得误报原运行通过。
- 最终 AuthorStoryAnalysisSession 接线后，author-linked-story-navi、author-story-effective-relations / -ui、story-directory-mount、story-editor-command-plans 5 文件/8 测试全通过（40.62s）。Linked Story 浏览/取消/旧确认不产生写入；未打开文件的接受态会更新潜在调用、逆向关系与 Flag 表；当前选择不因其他目录/同 ID 来源被串写。
- 新 standalone `tests/engineering-modularization/story-directory-mount.test.ts` 实测独立 mount 的 file generation/revision/active instance 失效阻止旧按钮及旧输入；释放后监听不再触发，工作文件订阅精确解绑。
- 真实 `r1-regressions-file-persistence.test.ts -t 'Directory sibling order'` 在跨两个来源文件的排序、取消/旧预览、一次 revision 与一次 undo 的原断言通过（最终文件 generation guard 加强后再次 1/1 通过，12.52s）。
- 前置 0896 相关 authoring core 回归已有通过，第四组前保留源码/测试断言做特征对照；未另跑所有历史全量。暂无本片单独浏览器。
