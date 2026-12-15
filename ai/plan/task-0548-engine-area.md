# Task 0548 · Area 覆盖与双向索引一致性

状态：已完成

## 1. 任务目标与范围

让批量装载与热编辑得到相同的父子关系。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/task-0532|审查 0532]]。

## 2. 当前实现

tableSteps.areas.merge 覆盖主表时追加父索引，areasOfInit 出现重复。下列路径按立项时的导入关系定位，注入与事件回调另按上述行为追踪。

- `src/data-services/registry/registry.ts`，直接引用见 `src/arona-clicker/runtime/runtime-game-instance.ts` 第 64 行
- `src/data-services/registry/registry-world-mutation.ts`

## 3. 目标设计

以有效定义和旧父位置计算索引变更。同父原位替换，跨父按世界归属约束迁移或在写前拒绝。来源和顺序随主表一起提交。

## 4. 施工方案

先修装载，再让热改走相同的索引维护规则。逐条核对 spotsOfInit，禁止由消费端 Set 去重。

## 5. 依赖与施工边界

可独立启动。保留领域服务现有直调入口和独立校验，跨层通过现有装配及只读合同接线。

直接后续为 [[ai/plan/task-0559-engine-install|0559]]。

## 6. 验收标准

三次同 ID 覆盖仅一个位置，邻居顺序不跳。跨父成功旧父无残留，拒绝时主表与两侧索引均不变。

定向回归从 `npm test -- tests/engine/runtime-content/registry.test.ts tests/engine/runtime-content/runtime-world-hot-crud.test.ts` 开始。补上未覆盖的上述场景，记录迁移前后差异与未验范围。

## 7. 工作项

- [x] 先修装载，再让热改走相同的索引维护规则。
- [x] 让批量装载与热编辑得到相同的父子关系，完成调用方迁移与旧职责核对。
- [x] 三次同 ID 覆盖仅一个位置，邻居顺序不跳，复核其余验收场景。

## 8. 施工记录

2026-12-15　批量 Area 合并复用已有索引增删方法。同父覆盖仅换定义与来源，跨父先撤旧位置。三轮覆盖、邻居顺序及跨父反查通过。热编辑继续按既有 replace 限制跨父，未放宽其约束。 见 [[ai/initiatives/engine-pipeline/repairs|首批验证记录]]。
