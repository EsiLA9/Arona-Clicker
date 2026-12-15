# Task 0546 · 世界解锁与商店费用合计

状态：已完成

## 1. 任务目标与范围

杜绝同账户同币种分行超支。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/task-0536|审查 0536]]。

## 2. 当前实现

purchaseInit 按行比较再扣费，checkout 已对购物车合计。下列路径按立项时的导入关系定位，注入与事件回调另按上述行为追踪。

- `src/arona-clicker/services/world/init-service.ts`，直接引用见 `src/arona-clicker/runtime/runtime-wiring.ts` 第 47 行
- `src/arona-clicker/services/economy/shop-service.ts`，直接引用见 `src/arona-clicker/runtime/runtime-wiring.ts` 第 56 行

## 3. 目标设计

从当前世界解析每行的真实扣款账户，按账户与资源合计后一次授权。保留商店限购、解锁资格和已解锁重入规则。

## 4. 施工方案

先在世界解锁复现，再对照商店精度与全局资源。只复用相同的纯合计算法，移除逐行授权。

## 5. 依赖与施工边界

可独立启动。保留领域服务现有直调入口和独立校验，跨层通过现有装配及只读合同接线。

直接后续为 [[ai/plan/task-0564-engine-settle|0564]]。

## 6. 验收标准

两笔各10，余额15与19拒绝且无解锁或扣费事件，20成功剩0。已解锁重试不收费，跨账户同名不合并。

定向回归从 `npm test -- tests/engine/def-factory/init.test.ts tests/engine/runtime-content/shop-service.test.ts` 开始。补上未覆盖的上述场景，记录迁移前后差异与未验范围。

## 7. 工作项

- [x] 先在世界解锁复现，再对照商店精度与全局资源。
- [x] 杜绝同账户同币种分行超支，完成调用方迁移与旧职责核对。
- [x] 两笔各10，余额15与19拒绝且无解锁或扣费事件，20成功剩0，复核其余验收场景。

## 8. 施工记录

2026-12-15　purchaseInit 按真实资源账户合计后一次授权。余额 15、19 拒绝，20 只扣一次，同步回调重入时已解锁。getResourceAmount 与实际写桶一致。更新四份原来直接写入局部青辉石的测试夹具。商店继续按数量、库存及净变化处理，未强行合并两种算法。 见 [[ai/initiatives/engine-pipeline/repairs|首批验证记录]]。
