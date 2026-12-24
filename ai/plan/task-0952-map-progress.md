# Task 0952 · 地图商店、进度、投影与门面

状态：待验收

## 1. 任务目标与范围

把商店、进度和入口查询从总门面中移出，保留唯一运行所有权。

## 2. 当前实现

MapRunService 的 purchaseShopOffer、leaveShop、finishSuccess、节点切换与 getMapEntryView 等分布在服务和 GameInstance，已有 map/projection 模块。

主责索引 0952 共 10 条。基准路径样本 `src/arona-clicker/services/map/map-edge-conditions.ts`、`src/arona-clicker/services/map/map-effect-summary.ts`、`src/arona-clicker/services/map/projection/activity-view.ts`。关联验证样本 `tests/engineering-modularization/map-step.test.ts`。

## 3. 目标设计

商店和进度规则生成明确计划，正式运行门面负责提交与生命周期。只读投影接管入口展示与结果说明，GameInstance 不组装整套地图 UI 数据。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。迁出商店报价、草案校验、结果和退出规则，接回现有读模型与投影。清理迁出后重复类型、转发和反向依赖。复核 MapRunService 仍持有的业务。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/map-operation-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0951，只以本项实际消费的既有成果为前置。算法迁移前保留可对照样本。没有验证的高风险分支不能用主路径通过代替。不得修改规则常量、存档协议、随机策略或移除校验以简化结构。

## 6. 验收标准

进入、结算、离店、成功或失败结束、重启恢复均可对照。读模型与实际回执一致，重复提交无第二次写入，记录剩余文件规模。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 迁出商店报价、草案校验、结果和退出规则，接回现有读模型与投影。
- [x] 进入、结算、离店、成功或失败结束、重启恢复均可对照。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

购买仍由正式命令进入持有者。重复/冲突先依据原 step 和草案检查；随后 map-run-shop 在原运行上生成独立的付款、实收、治疗上限、版本及结算依据，只有全过才由持有者安装并发布一次。离开商店、节点进出与成功终局分别使用原声明顺序和相同进度写点。只读详情现在从 projection/map-entry 读取当前定义、队伍准入及活动快照；GameInstance 不再自己拼装地图页面。失败与进行中视图共用声明节点摘要，只有进行中才计算边条件。去掉外部投影引用整个 MapRunService 以取得结果类型、以及无人使用的公开转发。新增不可变查看试验，旧实现与候选都实际读取缺失／新开／续玩／被其他地图阻塞，恢复同一轮，查询前后快照、步号和保存修订均未变。

组级验证见 [[ai/initiatives/map-operation-decomposition/owner-map|第七组改动与复验]]。阶段回归含 map-step、operation-step、engine-vertical/product、ownership、map-author-validation，共 5 文件 25/25。第一次整合曾在 AG-1 的效果处理中误留旧局部变量，导致两项拒绝；已修正并按同一入口复跑通过。单项实测不外推到未走过的所有组合。
