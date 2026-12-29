# Task 1117 · 统一共同条件、单项生效与来源撤出

状态：待验收

专题见 [[ai/initiatives/affector-foundation/README|Affector 基础统一与即时获得]]。以 4bd9bc9a 为调查基线，开工时复核工作树。

## 1. 任务目标与范围

让单项和组条件随状态变化立即生效或撤出，避免重挂整组造成旁支抖动。

## 2. 当前实现

src/engine/effect/affector-engine.ts 已维护 Latent、Active、activeEntryIndices、条件依赖及作用域。src/arona-clicker/runtime/owned-affector-sources.ts 以来源和宿主计算挂载，部分 grantKey 依赖数组下标。

## 3. 目标设计

有效项 = 来源有效且共同条件满足且单项条件满足。缺省条件为真，任一项有效时组 Active。已挂载但无有效项为 Latent。来源丢失移除相应挂载。记录组与单项依赖，组关时子条件变化不得漏算。

## 4. 施工方案

沿用依赖通知、局部重算、mountEpoch 与来源差异更新。区分普通与组合地址、宿主和世界范围；编辑重排重新核对声明，禁止借旧序号套用其他规则。组仍 Active 但有效项改变时通知实际消费者。持有数从 2 到 1 不重复挂载。

## 5. 依赖与施工边界

依赖 1116。保留限时 requiresOwner 与 independentOfOwner、到期、叠加策略。无新增存档事实，不在挂载和刷新中发新奖励。

## 6. 验收标准

扩充 tests/engineering-modularization/inline-affector-engine.test.ts。覆盖组关→开、单项独立变化、同帧多条件、最后来源移除、重复撤出、旧作用域回调与跨世界切换。至少一例走真实变更通知，不仅调用 recheckAll。

## 7. 施工记录

已施工：现有 AffectorEngine 的逐项 activeEntryIndices 负责普通项、组合共同条件和依赖重算，旧组权限仍按任一有效子项。来源分别保存普通/组合地址；2→1 不重挂，独立单项更改即通知消费者。真实事件驱动条件测试及正式 GameInstance 双来源样例通过。
