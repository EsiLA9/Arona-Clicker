# Task 0937 · 生产、支付、交易与离线收益

状态：待处理

## 1. 任务目标与范围

将交易与产出拆成可复用计算和边界明确的正式结算。

## 2. 当前实现

payment-service、payment-authorization、shop-service、gacha-service、spot-service、production-credit 和 offline-production 共享余额与结算边界。

主责索引 0937 共 42 条。基准路径样本 `src/arona-clicker/content/economy/drop-tables.ts`、`src/arona-clicker/content/economy/gacha-pools.ts`、`src/arona-clicker/content/economy/items.ts`。关联验证样本 `tests/engine/effects/spot-timed-command.test.ts`、`tests/engineering-modularization/commerce-receipt-feedback.test.ts`。

## 3. 目标设计

报价、承诺、实扣、到账和回执有清晰关系。生产、手动点击与离线收益复用既有数值及正式写入，不互相持有整实例。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。选整篮、抽取、设施产出和离线窗口四条链追到正式账本。提取纯计算与必要接口，保留随机、已知前缀、舍入和计费时点。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/runtime-composition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0936，只以本项实际消费的既有成果为前置。保持序列化格式、已采用内容身份、交易顺序、正式写入与可恢复语义。隔离测试存储。禁止为降低扇出改用万能依赖容器。

## 6. 验收标准

payment-authorization、gacha-settlement、shop-init-settlement、offline-settlement、spot-growth 等对照余额、结果顺序及失败语义。无二次扣款或发奖。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 选整篮、抽取、设施产出和离线窗口四条链追到正式账本。
- [ ] payment-authorization、gacha-settlement、shop-init-settlement、offline-settlement、spot-growth 等对照余额、结果顺序及失败语义。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
