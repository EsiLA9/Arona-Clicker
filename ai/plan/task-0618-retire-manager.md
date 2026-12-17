# Task 0618 · 完整撤出设施经理玩法

状态：待验收

## 1. 任务目标与范围

让生产、剧情与作者表单不再依赖未经定义的岗位概念。

归属 [角色全局统计与设施 Manager 退出](../initiatives/character-progress/README.md) · 首批可施工。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

spotManagers 跨状态、快照和视图，setManager 进入动作、效果、表达式和编辑器。岗位指向原型，与持有形态并不一致。

- [src/arona-clicker/types/state.ts](../../src/arona-clicker/types/state.ts)
- [src/arona-clicker/state/state-mutation-service.ts](../../src/arona-clicker/state/state-mutation-service.ts)
- [src/arona-clicker/services/story/story-node-action-host.ts](../../src/arona-clicker/services/story/story-node-action-host.ts)
- [src/data-services/contracts/story-node-actions.ts](../../src/data-services/contracts/story-node-actions.ts)
- [src/engine/expression/condition-system.ts](../../src/engine/expression/condition-system.ts)
- [src/ui/runtime-editor/dsl-editors.ts](../../src/ui/runtime-editor/dsl-editors.ts)

## 3. 目标设计

完整移除设施经理字段、查询、命令、贡献、文本、条件、作者选项、Schema 与 Base 依赖。清除仅供其使用的空对象。保留 PackageManager、普通管理服务、角色本身和设施等级。

移除应从定义到读取者整条完成，包含标签语法、存档白名单、状态工厂、剧情回执与工具提示。不得保留永远返回空值的岗位伪服务。

## 4. 施工方案

列出符号与 DSL 引用清单并按语义逐个处理。同步正式样本与测试，无兼容转发或静默 noop。遗留内容走现行未知动作诊断。不可用批量删 Manager 字样代替调查。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可先准备样本与失败用例。正式交付依赖 [[ai/plan/task-0616-spot-growth|0616 打通无角色的基础经营循环]]。直接供 [[ai/plan/task-0619-character-totals|0619 沿统一归属管理角色全局统计]]、[[ai/plan/task-0631-counter-proof|0631 雾室温室与潮汐邮路验证通用性]] 使用。

F、G。移除设施 Manager 玩法及其全部投影。保留招募、装备、培养、好感、对话和既有合法持有范围。新增角色统计只归 Global，沿用统一查询、命令、失效和存档方式。Character 与 Variant 是领域键，不是新账户。

## 6. 验收标准

检索生产路径无岗位残留；旧动作明确拒绝且不产生半次奖励。无角色经营、普通剧情、招募和存档回读通过。报告原本依赖经理数值的内容处置和差异。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/engineering-modularization/spot-tag-authority.test.ts tests/engineering-modularization/command-affector-integration.test.ts tests/engineering-modularization/r1-regressions-story-forms.test.ts
```

## 7. 工作项

- [x] 移除定义、执行与存档字段。
- [x] 移除作者和玩家入口并更新样包。
- [x] 记录「完整撤出设施经理玩法」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

在已完成 0610/0616 的 `f7b3c2b7` 上核对。删除设施经理的持久持有项（Global、活动及停放轮）、Effect 操作、条件和值源、事件失效、剧情回执、标签统计状态面、根 UI 投影和两套作者表单；Schema 从合同重新生成。旧 Story 状态操作在统一预检报未知操作，不能先发同批的合法奖励。旧通用 Effect 在统一批次预检报未知，无写入；当前存档严格拒绝旧字段。Base 的展开版、内置版和现行开发 ZIP 均没有设施经理声明或相关数值，生产数值无需补偿。包管理、图层管理、合法角色和其他含 Manager 的通用机制不动。

2 GiB 定向：八套既有测试全绿（35 条），包括正常设施路径、原 Story Forms、Gacha、正式存档回读；新增五条正式入口回归全绿（两次结果使用同一产品实现，第二次仅修正冷开测试实例）。Schema、架构、Task 与差异检查通过；原生 Chromium 和最终合并态复验记入批次，未声称人工/Windows 验收。
