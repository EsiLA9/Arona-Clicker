# Task 1056 · NEO 条件 · 全入口迁移与旧条件 UI 退出

状态：待处理

所属专题 [[ai/initiatives/neo-conditions/README|NEO 条件编辑器]]。开工先核对共同裁定与旧实现去留。以实际调用链和样册运行结果为准，禁止旧条件 UI 套皮或回退。引用搜索必须复用 NEO 搜索器 Navi，旧 UI 退出范围不包括它。

## 目标与依赖

1055 的 Entry 触发入口完成联调后，按 1052 矩阵逐个替换所有 NEO 条件消费者。每个入口同时迁移读取展示、点击绑定、引用子层、确认写回与清除。共享层统一 UI 和会话，适配层只提供上下文、字段身份、权限及宿主事务。禁止传入页面专属 HTML、列表过滤回调或自建确认弹窗。

## 迁移清单

以下路径相对 src/ui。逐项记录“可见操作 → 旧视图和事件 → 新用途及展示密度 → 字段及写入端口 → 重开证据”。从 editor-application/application.ts 和真实工作区路由反向检查有无漏项。不可达旧同名函数不能充当迁移证据。

| 消费者 | 定位与要求 |
| --- | --- |
| Entry 触发 | story-editor/authoring-view.ts、entry-actions.ts。复查 1055 完整预览。保留 triggerCondition 的 pending、工作副本和原值复核 |
| 奖励、反应、揭示、解除阻塞 | working-entry-outcomes.ts、entryConditionField、entry-actions.ts 的 workingEntryCondition 与 editEntryCondition。按 entry-layout.js 分别核对命中条件、生效条件、满足条件、解除阻塞条件的紧凑入口。核对 conditionalRewards、reactions、revealTriggers 和 block 各自缺省与移除，不能全部显示为“未设置” |
| 抽取池 | entry-actions.ts 的池 condition、clear-condition 和 commitIncomplete。保留显式暂存与移除的不同语义，正常确认仍须校验 |
| Story Choice | property-inspector.ts 的 editChoiceCondition 和对应 showWhen 入口。紧凑摘要，保留节点与选项行身份校验、工作文件和实际仍可达草稿路径。不得改 requiresFlag 或选项顺序 |
| World / Area | runtime-editor/world-browser.ts、working-area.ts、working-world-reveal.ts、create-world-common-edits.ts、create-world-area-edits.ts。分别迁移进入和各层揭示。按实际宿主提供 Init 与地图候选 |
| Spot | working-spot-functions.ts、working-spot-payments.ts、create-world-spot-edits.ts。分开实测功能、支付与升级，定位到正确设施、行和层级。内嵌字段用紧凑入口 |
| 宿主端口 | runtime-editor/world-edit-ports.ts、editor-application/application.ts 和 ChoiceConditionHost。移除对 typeof openConditionTreeDialog、旧目录参数与 Story 目标集合的依赖。明确共享请求类型，检查关闭后的引用释放 |

## 事务与退役步骤

1. 打开时捕获工作副本、来源、记录、字段路径、列表行身份、版本和原值。提交时从当前宿主重新解析，不能凭旧数组下标写入。行移动仅在现有契约可安全重定位且复核通过时继续；无法唯一定位、目标消失、切包、权限变化、存储阻塞、pending 或版本冲突均拒绝。不得在错误后自动改写最新版本。
2. 只把编译结果交给实际业务端口。工作文件继续走 changeWorkingDefinitions 等现行写入，草稿走既有属性/结构化写入，World 走自身编辑命令。保留脏标记、校验、保存和刷新边界。移除可选字段恢复业务缺省，不写替代恒真。确认一次只变一个目标，取消不触发保存或 Runtime。
3. 每批接线后删除该入口旧事件、DOM、样式和回调。检查 openConditionTreeDialog、renderWorkingConditionField、STORY_CONDITION_TARGETS、createConditionReferencePicker、旧 data 属性、modal class、测试夹具及间接转发。对剩余命中逐项解释，追踪到真实使用者。清除仅为旧窗存在的选择器分支和 Story 依赖。禁止保留隐藏回退或删通用 Navi。
4. 对照开工时 1034、1043、1046 的现行字段与测试。在 [[ai/guide/conventions/architecture-discipline]] 下核对依赖和状态归属，更新共享组件与使用机制说明。若新专题已迁走字段，移至真实落点，禁止恢复旧模型。

## 验收

- [ ] 每行完成实际打开、改值、确认、重开、取消与只读检查。可选项验证清除，池验证暂存。至少一组同值跨域描述一致，一组因上下文不同而工具不同。
- [ ] 自动化覆盖列表重排/删除、跨副本或版本冲突、禁写、重复确认。对比写前写后差异及刷新次数。父表单其他行、滚动与选择保持。
- [ ] 交出迁移表、旧路径残留解释、共享依赖检查和测试结果给 1057。不能只证明新组件可单独渲染。

## 施工记录

已接线，等待负责人验收（本机单工作树）。实际迁移如下：

- Entry：`entry-actions.editWorkingEntryTrigger` 与 gates 的完整树预览；各 `workingEntryCondition` 路径按 `entryConditionPurpose` 取得 reward/reveal/reaction/unblock；抽取池条件沿 `locateWorkingPool` 与 `planWorkingPoolFields`，支持显式保留未完成稿和移除字段。旧草稿路径保留原根模式。
- Choice：经典属性检查器与 NEO 右栏同走 `editChoiceCondition`，只处理 `showWhen`，未改变 `requiresFlag`、中流、选项顺序或运行逻辑。按选项 ID 与工作副本身份/修订/原值校验；删字段走 removeProperty。NEO 查看与写入分开。
- World（Init 揭示）、Area（进入、揭示）、Spot（揭示、功能、购买、升级）由 create-world-{common,area,spot}-edits 交字段值与用途到 openConditionDialog，写回仍走 world-browser-bindings 的授权检查和 editWorkingDefinitions，不再由调用方拼 targets。Spot 的 Init 优先解析作者来源下所属 Area；标记建议来自当前声明来源的全局标记使用，缺信息只影响建议，不自动扩权。
- 历史 NEO Entry/Choice 及 World 只读条件以原值调用 openReadonlyCondition；不安装历史写入监听。提交重检来源、修订、字段与列表指纹；当前来源重新查询引用。无改动、取消及子层返回不写宿主。
- 废弃 NEO 条件窗和专用条件目标集合后，普通 Story/Entry 引用适配仍由 reference-navi-rows 提供共享 Navi 候选。独立 RuntimeDatapackEditor 的 collection-actions -> openConditionItemDialog -> dsl-editors/condition-target-editors 属于旧工具自身入口，UIController 仍有 runtimeEditor host 和 bindRuntimeDatapackEditorActions；本项不联动移除旧工具本身。保留 condition-fields 中纯 Entry 字段标签映射。
- 2026-12-28 本机定向回归：`npm test -- tests/ui/workspace/neo-entry.test.ts tests/ui/workspace/neo-story.test.ts tests/engineering-modularization/r1-regressions-entry-pool.test.ts tests/engineering-modularization/r1-regressions-story-forms.test.ts tests/engineering-modularization/r1-regressions-world-forms.test.ts`，5 文件/20 用例通过。包含实际工作稿 Area/Entry 同树、作者独有引用、池提交、Choice 半成品再打开、World 揭示切换与清除。后续补充 NEO Choice 直接打开/取消、World 来源建议及历史查看接线；再次运行 `npm test -- tests/ui/workspace/neo-entry.test.ts`，1 文件/4 用例通过。World 来源及历史查看仍须 1057 独立实操复核。真实浏览器与视觉对照由 1057 负责；未代填人工验收。
