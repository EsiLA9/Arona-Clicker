# Task 0929 · Runtime 门面、实例拥有权与世界切换

状态：待验收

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

- 原路径：Runtime 同时拥有 active slot、stage/discard/activate、世界线准备与持久分支；改为 RuntimeOwnership 唯一 owner slot、写门禁、候选构造/清退与交换；Runtime 只组装 owner 的服务、订阅及应用元数据。World entry 实际路由 -> changeOwnedWorld 跨应用任务排斥 -> switchOwnedWorld（世界切换完整生命周期） -> prepareWorldTransition（候选实例恢复/世界规则、观察捕获、离线结算），成功后交换，退休/离线结算先持久写再发布。保留 runtime-reset 的显式 reset 入口及原契约。
- 失败语义：候选准备失败不发布/不销毁旧局；交换后旧门禁永久撤销；metadata/author 退订可能抛，finally 确保 retired owner disconnect 和 dispose，保留最先 metadata 异常；已提交或换主后错误不得复活旧局。新增 runtime-ownership-cleanup 直接断言 metadata+unsubscribe 双故障下退订/销毁一次、新旧门禁和 consumed。
- 实测：基线 12 文件 69 pass/5 skip；变更后 12 文件 70/70（adoption、restore、handover、command 套件）；迁出完整 switch 后独立 product-checkpoint + handover + cleanup 3 文件 13/13。真实 Chrome 按组级总验收复验，不凭默认 skip 宣称通过。
