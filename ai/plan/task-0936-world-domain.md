# Task 0936 · 世界线、区域与信息揭示

状态：待处理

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

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 检查进入、停放、重启、旅行拒绝和重复到达，分离规则计算、写入及订阅。
- [ ] formal-init-transaction、area-travel-commit、review-area-arrival 等通过。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
