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

待施工。
