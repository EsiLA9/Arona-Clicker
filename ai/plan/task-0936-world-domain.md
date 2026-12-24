# Task 0936 · 世界线、区域与信息揭示

状态：待验收

## 1. 任务目标与范围

让世界切换、区域移动和内容揭示可以独立验证且共享正确进度。

## 2. 当前实现

init-service、area-travel-routes、information-reveal-domain、watch-registrations 及普通 area-map-query 管理世界进度。

主责索引 0936 共 24 条。基准路径样本 `src/arona-clicker/content/world/areas.ts`、`src/arona-clicker/content/world/inits.ts`、`src/arona-clicker/content/world/spots.ts`。关联验证样本 `tests/data/area-map/area-map-pack.test.ts`、`tests/engine/world/init-global-lifecycle.test.ts`。

## 3. 目标设计

世界生命周期、旅行与可见性分别提供查询或命令。跨域到达效果通过正式提交与反应处理，事实不依赖 UI 预览。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。检查进入、停放、重启、旅行拒绝和重复到达，分离规则计算、写入及订阅。核对发现、里程碑、区域地图和 Spot 功能的归属。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/runtime-composition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0935，只以本项实际消费的既有成果为前置。保持序列化格式、已采用内容身份、交易顺序、正式写入与可恢复语义。隔离测试存储。禁止为降低扇出改用万能依赖容器。

## 6. 验收标准

formal-init-transaction、area-travel-commit、review-area-arrival 等通过。预览不旅行，条件失败不部分推进，合法到达通知一次。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 检查进入、停放、重启、旅行拒绝和重复到达，分离规则计算、写入及订阅。
- [x] formal-init-transaction、area-travel-commit、review-area-arrival 等通过。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

完成实际世界旅行、购买与写入口分治，待负责人验收。

- InitService 841 → 742 行（并行施工样本）。原 getAreaTravelStatus / reachableAreaIds / createAreaTravelQuery / travelToArea / travelToStoryArea / prepareTravel 成为稳定门面；新 area-travel-service.ts 负责只读准入、新鲜路由批次、玩家移动与 Story 父命令准备。注入的是 area lookup、条件表达式、owner-scoped CommandCommit、明确写入与反应回调，没有 GameInstance 或 InitService 整体回传。area-travel-routes.ts 保有图和纯路径计算（查询能力收窄为 evaluateExpr）。
- 以前 travel preparation 直接改 state.currentAreaId / visitedAreas，现在经 InitMutationPort.recordAreaArrival(context, areaId) 和 StateMutationService 同步工作稿写入口，严格核对当前准备令牌和 workState。首次到达判断与写入仍处于 prepareStoryTransition 之后、reveal/defaultSpots 之前；areaEntered → ordered entry effects → recheck affector → reconcile milestone/student block → visibility → afterCommit log 与 Story request ids 原序保留。entry-effects.ts 共享 Init/Area 的进入条目，逐个评估上一步效果之后的当前条件，不并行或预计算条件。拒绝、失败与重复到达仍由原 CommandCommit 边界锁定。
- 原 quotePurchase/purchaseInit 迁至独立 InitPurchaseService（services/economy），InitPurchase 公开数据契约位于 contracts/world/init-purchase.ts，runtime 契约直接读该定义。沿旧公开门面执行同一确认、fresh quote / compare、单次扣款与解锁、receipt/history 记载，不触发开始/停放等世界生命周期。
- startNewGame/parkActive/enterSelectedWorld/retire 留于 InitService：其 owner transfer、候选 session prepare/restore、offline window 和 savepoint 的切换是一个拥有权事务，不为拆文件割断。InformationRevealDomain/Adapter、MilestoneDomain/Adapter、AreaMapQuery/Commands、spot functionality 和 watch registration 已有独立规则与订阅；继续由其真实 owner 处理，不再制造平行可见性或图。
- 隔离基准采用 533657ef（da80fa60 前一组只改编辑器；已确认世界/economy/state 与两条核心测试的 Git diff 为空），20 个已有回归文件 93/93 通过。施工后独立源码快照同一覆盖 + economy-unit-planners 共 21 文件、95/95 通过。包含 formal-init-transaction 10、init-global-lifecycle 9、area-travel-commit 5（含负责人新增实际事件黄金断言）、review-area-arrival 2、area-map-pack 2；未修改负责人自己的黄金用例源码，实际执行了它们。
- 未验项：全仓未来域组尚施工，仍需组末类型与整仓 guard。原有持久化格式、运行实例采用/重建策略未更改。

最终回调显式绑定后，在同一独立快照再次执行 area-travel-commit / formal-init-transaction / gacha-settlement / economy-unit-planners 四个相关文件，21/21 通过；整组 95 项原有证据保存在 .test-artifacts/0936-0937-after-summary.json，不被该复跑覆盖。
