# Task 0933 · 包库、来源与持久化适配

状态：待处理

## 1. 任务目标与范围

分开内容记录管理与文件操作，使更换适配器不会改写业务规则。

## 2. 当前实现

package-library、pack-manager、pack-storage、adoption-store、author-save-queue、归档与资产文件共同管理来源。

主责索引 0933 共 28 条。基准路径样本 `src/data-services/archive/archive-writer.ts`、`src/data-services/assets/image-store.ts`、`src/data-services/assets/pic-resolver.ts`。关联验证样本 `tests/engineering-modularization/author-pack-indexeddb.test.ts`、`tests/engineering-modularization/r1-regressions-file-persistence.test.ts`。

## 3. 目标设计

包记录、作者文件、采用快照和图片资产各有清楚所有者。持久化与归档实现只在边缘接入，产品服务读取明确结果。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。追导入、工作副本、保存排队、导出和移除。将文件操作、记录索引与业务裁决分开，保持内容身份、版本冲突和失败清理。量化 Datapack 的混合环。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/runtime-composition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0932，只以本项实际消费的既有成果为前置。保持序列化格式、已采用内容身份、交易顺序、正式写入与可恢复语义。隔离测试存储。禁止为降低扇出改用万能依赖容器。

## 6. 验收标准

同名不同版本、取消导入、并发修订、写入失败、重新打开与导出再导入保持一致。核对 IndexedDB 及文件持久化回归。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 追导入、工作副本、保存排队、导出和移除。
- [ ] 同名不同版本、取消导入、并发修订、写入失败、重新打开与导出再导入保持一致。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
