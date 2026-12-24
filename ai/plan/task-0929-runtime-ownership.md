# Task 0929 · Runtime 门面、实例拥有权与世界切换

状态：待处理

## 1. 任务目标与范围

保证任意时刻只有正确的实例能够对外提供正式游戏能力。

## 2. 当前实现

AronaClickerRuntime extends RuntimeGameSurface，OwnedGame、CandidateGame、changeOwnedWorld、ownGame 管理运行实例。

主责索引 0929 共 2 条。基准路径样本 `src/arona-clicker/runtime/runtime-reset.ts`、`src/arona-clicker/runtime/runtime.ts`。

## 3. 目标设计

正式拥有者、准备中候选和已退出实例形成明确生命周期。世界切换、重置和安装使用同一交接边界，消费方不直接改当前实例引用。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。拆开候选创建、验证、发布和释放。核对交接期间回调、运行代次和旧请求结果，处理失败及取消。保留原有恢复与实例隔离能力。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/runtime-composition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0928，只以本项实际消费的既有成果为前置。保持序列化格式、已采用内容身份、交易顺序、正式写入与可恢复语义。隔离测试存储。禁止为降低扇出改用万能依赖容器。

## 6. 验收标准

instance-handover 和失败样本验证新实例只发布一次，旧订阅停止生效。候选失败不提前销毁当前游戏。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 拆开候选创建、验证、发布和释放。
- [ ] instance-handover 和失败样本验证新实例只发布一次，旧订阅停止生效。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
