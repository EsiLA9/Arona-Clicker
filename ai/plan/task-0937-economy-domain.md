# Task 0937 · 生产、支付、交易与离线收益

状态：待验收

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

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 选整篮、抽取、设施产出和离线窗口四条链追到正式账本。
- [x] payment-authorization、gacha-settlement、shop-init-settlement、offline-settlement、spot-growth 等对照余额、结果顺序及失败语义。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

完成报价、逐笔筹划与正式写入真实拆解，待负责人验收。

- ShopService 238 → 65 行。读模型、商品资格/单价、整篮规范化、价格与库存条件重新计算进入 shop-quote.ts；同一 QuoteService 用于报价和 commit 的最新状态核对。planShopSettlement 是已核对协议的纯计划，构成准确购买数量 key、before/after/remaining、逐行 shopPurchased event 和授权 payment，无直接写。ShopService 持有 ShopMutationPort 的 authorizePayment/commandCommit/commitShopSettlement 和真实 CommerceDecisionWindow，单个篮子仍一次提交，按行 grant 与 onPurchase 只发生一次；ShopSettlementCommit 与公开 ShopCheckout 数据类型进入契约层，旧导入路径兼容导出。
- GachaService 228 → 190 行；每次 gacha.unit 内重算 route/quote/reprice 后，planGachaUnit 根据正式之前的 counter、指定 poolId、规则 binding、已知候选、随机 seed/cursor、真实是否已持有生成一次选择、after、精确价格/碎片/资源行。未写入 RNG 或余额，commitGachaSettlement 才应用实际 cursor、pity、pulls、资源与收据；原有每单位 command、首次全部价格核对和后续静态条款核对、committed prefix、indeterminate/failed stop、receipt/replay 防重以及最终 gachaResolved 观察均保留。GachaCatalogPort 实际由 runtime-wiring 显式 getters/钱包、scope 查询注入，GachaCommitPort 仅需 execute/composite record，EventBus 只要 publishObservation。
- SpotService 手动产出经 planSpotClick 读准入、地理与所属 Init、可见性、唯一 clickYield functionality、有效资源钱包和数量后，仍在原 spot.collect 提交中由 creditClickedResource 结算。SpotGrowthPreview 已与支付方案和 effectiveMaxLevel 共用真实事实，现有 prepareUpgrade/Unlock 保留同一扣费+等级提交及之后的声明效果；payment-service/payment-authorization/payment-accounts 是独立计算而非直接写，保留并与 StateMutationService 正式账本配合。offline-production 与 production-credit 已共用钱包容量、执行 tick/压缩计划、wallet owner 和扣账边界，不为削减行数重写成熟数值路径。
- 隔离旧基准 533657ef（与 da80fa60 同一世界和经济领域源码）20 文件 93/93；施工后独立样本 21 文件 95/95。包括 shop-init-settlement 10、gacha-settlement 4（负责人新增逐笔 b179 黄金 ledger/cursor 确认）、payment-authorization 3、resource-wallet-settlement 7、spot-growth 5、spot-growth-preview 7、spot-payment-intent 6、offline-settlement 4、offline-compression 3、init-run-offline-window 2、offline-feedback、commerce-receipt-feedback 6 等。新增 economy-unit-planners 2/2：纯单抽三次 RNG、保底零 RNG、duplicate 逐行账顺序/不改 before；模糊或失效手动领取拒绝。
- 未验项：后续 0938 与 0953–0956 的具体业务写口仍有变化。全组 TSC/架构 guard 统一收口；独立运行的领域行为实证不替代所有界面/浏览器验证。

最终细化指定 poolId 与 RNG 读取回调绑定后，同一独立快照重跑 gacha-settlement / economy-unit-planners / area-travel-commit / formal-init-transaction，4 文件 21/21 通过；95 项完整证据另保留独立 summary。
