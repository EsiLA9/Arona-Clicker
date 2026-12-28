# Task 1052 · NEO 条件 · 求值上下文与判断能力矩阵

状态：待处理

所属专题 [[ai/initiatives/neo-conditions/README|NEO 条件编辑器]]。开工先核对共同裁定与旧实现去留。以实际调用链和样册运行结果为准，禁止旧条件 UI 套皮或回退。引用搜索必须复用 NEO 搜索器 Navi，旧 UI 退出范围不包括它。

## 目标与入口

交付可执行的用途策略、覆盖矩阵和测试，供所有入口查询。先从真实按钮追踪到工作字段，再从该字段追踪到实际求值和作者校验。记录基线版本。不能从原型菜单或 TypeScript 联合类型推断运行时支持。

## 调查起点与必须闭合的差异

| 入口 | 现有线索 | 应给出的裁定 |
| --- | --- | --- |
| Choice 选项 showWhen | src/ui/story-editor/property-inspector.ts 的 editChoiceCondition | 真实节点执行时有哪些剧情链事实，是否存在额外拒绝规则 |
| Entry | 同目录 condition-fields.ts 的 entryConditionField、entry-actions.ts 的工作文件与草稿路径 | triggerCondition、block、conditionalRewards[].condition、revealTriggers[].condition、reactions[].condition 分行记录。区分注册时与事件实际触发时 |
| 抽取池 | entry-actions.ts 的池编辑路径 | 抽取时可见事实、可清除和未完成草稿行为 |
| World、Area、Spot | src/ui/runtime-editor/create-world-{common,area,spot}-edits.ts 及对应视图 | 进入、不同揭示、功能、支付、升级按实际字段分行。分别追踪地图收录与剧情链能力 |

现有工作文件 Entry 对多个槽位统一过滤 visitedStoryInChain，另一草稿路径为奖励保留，样册 rewardIf 也明确提供。World 多处向 Story 列表追加 hasAreaMap。逐项核对 src/engine/contracts/expression.ts、engine/expression/condition-system.ts、condition-deps.ts、arona-clicker/runtime/runtime-wiring.ts、services/story/story-node-action-host.ts 的 hasVisitedStoryCondition、实际结算和事件调用方，以及 src/data-services 下 authoring/story-projection-expression.ts、content-policy-dsl.ts、registry/world-reveal-validation.ts、runtime-content-reference-rules.ts。以上为定位线索，检查 AND / OR 嵌套与恒真短路。核实 tests/engineering-modularization 下 story-completion、r1-regressions-entry-pool、r1-regressions-story-forms 等现有覆盖。

## 策略契约与执行

- 每行记录稳定用途、字段和持有者、求值时点与可见事实、合法目标与依据、引用种类、根模式、缺省/清除/空组语义、只读来源、是否可存不完整稿、写回端口。矩阵落在共享策略和参数化测试中，机制说明链接实现，避免另抄长期失同步清单。
- 用途建议包含 story.choice、entry.trigger/reward/reaction/unblock/reveal/pool 及实际 world/area/spot 子用途。显式区分用途与当前记录身份。同一用途的工作文件和草稿共用判断规则，宿主写入能力可不同。未知用途、非法目标或缺少必要上下文返回可解释诊断，不回退全量菜单。
- 策略输出供菜单、工具创建、摘要、编译和提交复核共同消费。调用方可进一步限制，不能放宽。合法目标暂时无候选与不支持该判断分别提示。已有禁用目标保留原文、位置和原因，允许取消或显式修复。
- 以真实剧情链命中奖励为正例，以无链的触发与抽取为反例。查明是否在清链前求值。用已收录/未收录地图验证地图目标，禁止仅因某领域校验接受便跨域开放。若事实冲突，记录最小复现、影响和建议，隔离争议项并交负责人裁定，继续其余工作。不得改 Runtime、Schema 或内容规避差异。

## 验收与交接

- [ ] 每个实际入口都有策略行和测试，所有 ConditionTarget 有支持或拒绝依据，新增未知值会暴露缺口。
- [ ] 同一目标在允许和禁止场景分别验证菜单能力与绕过菜单的提交。合法存量数据可读取，禁止项不会因展开或取消被删除。
- [ ] 交付给 1053、1054 的输入输出有具体样例和测试定位。记录与 1043、1046 当前事实的差异。

## 施工记录

基线：本机 main 7c073035（剧情结构方案已保存；1041 仍暂缓，1043/1046/1049 未改动实施状态）。

实际入口与策略由 `src/ui/components/shared/conditions/policy.ts` 管理，每个目标的定义/名称/引用族来自 `tools.ts`，不由页面拼接目标列表。

| 用途（当前字段） | 求值时机和作者边界 | 缺省及空组 |
| --- | --- | --- |
| story.choice / showWhen | story-node-player.ts:397 将当前 run.visited 传给 story-node-session.ts:86，支持本次链；requiresFlag 另属局部规则 | 可缺省；AND / OR 保持引擎恒真与恒假 |
| entry.trigger | story-node-action-host.ts:96、116 在建立演出前拒绝有效链判断；story-entry-selection.ts:73、113 同样用于投放 | 必需，空 AND 合法，不自动补 |
| entry.reward | story-completion.ts:114 先取结算计划；story-rewards.ts:64 使用完成会话的 visitedStoryIds 快照 | 必需；支持链判断，与草稿同策略 |
| entry.reaction | story-entry-reaction-mount.ts:81 给完结反应注册事件/条件；实际事件触发不保证本次链 | 缺省匹配事件即执行 |
| entry.unblock / block | runtime-reset.ts:83–92 重新检查学生阻塞，非原演出会话 | 可缺省 |
| entry.reveal | information-reveal-adapter.ts:247、276–281 按揭示规则/触发时点读取 | 缺省无条件揭示 |
| entry.pool | passive-pool-system.ts:42、72 注册及抽取前复查，非当前演出链 | 可移除；宿主可明确暂存 |
| area.enter | area-travel-service.ts:119–120、registry-validate.ts:159、world-reveal-validation.ts | 可移除，非空合法组 |
| area.reveal | information-reveal-adapter.ts:108、validateWorldReveal | 内层规则的 condition 必需，非空合法组 |
| world.reveal / spot.reveal | information-reveal-adapter.ts:247、276；working-world-reveal.ts:validWorkingReveals | 可移除；顶层空组保持当前作者规则，子组仍按 World 校验 |
| spot.function | spot-functionality.ts:38、实际 create-world-spot-edits.ts 写回 | 可移除，工作字段可暂存 |
| spot.purchase / spot.upgrade | payment-service.ts:52、spot-service.ts:121；working-spot-payments.ts:invalidSpotPayment | 可移除，工作字段可暂存 |

共用的运行时 `condition-system.ts` 可读取 16 种目标，其中世界侧地图由 collectedAreaMapIds 求值；Story 侧作者声明 `story-projection-expression.ts` / `content-policy-dsl.ts` 不接受 hasAreaMap，因此菜单不得扩展它。旧 World 通用列表曾允许 visitedStoryInChain，但全局 reader 只读当前 global owner 的链（runtime-wiring.ts:410、story-service.ts:597），对进入/揭示/购买等不保证有属于记录自己的链，禁止新建；旧数据无修改确认保留，修复后再提交。非 NEO 的旧 content-policy-dsl.ts 与实际工作文件 World 校验有地图和恒真比较的差异，本专项不扩大到旧校验器。

正反例：`tests/ui/workspace/neo-condition-session.test.ts` 直接用 ConditionSystem 与 rewardConditionSystem 证明无链返回 false、有快照返回 true，并验证菜单与绕过菜单的提交拒绝；地图有/无收录对照及跨 Story/World 授权由同一策略读取。引用硬范围与候选存在性由共享会话的校验口、Navi 及宿主结合来源复查；软默认不改变授权。

