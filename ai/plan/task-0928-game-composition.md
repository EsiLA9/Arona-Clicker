# Task 0928 · GameInstance 装配与服务依赖

状态：待处理

## 1. 任务目标与范围

集中处理服务构造与装配，让运行中的对象不再兼任跨领域业务实现。

## 2. 当前实现

GameInstance 引用大量服务，runtime-wiring.ts 已有 wireGameInstance 和 WiringHooks，runtime-installation 参与安装。

主责索引 0928 共 4 条。基准路径样本 `src/arona-clicker/runtime/runtime-game-instance.ts`、`src/arona-clicker/runtime/runtime-installation.ts`、`src/arona-clicker/runtime/runtime-options.ts`。

## 3. 目标设计

明确工厂、运行对象和领域服务的边界。工厂按 Engine → 领域能力 → 命令与查询 → 订阅装配。运行实例只保存需要长期拥有的能力。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。沿构造器列出服务间实际需求、初始化顺序和释放责任。复用现有 wiring，迁出业务计算和宽对象回传。迟绑定仅用于能解释的生命周期，记录地图查询和故事预览后续接点。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/runtime-composition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0927，只以本项实际消费的既有成果为前置。保持序列化格式、已采用内容身份、交易顺序、正式写入与可恢复语义。隔离测试存储。禁止为降低扇出改用万能依赖容器。

## 6. 验收标准

用两份独立实例测试订阅、失败释放和重建。构造结果与公开查询一致，剩余大扇出可追到装配目的。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 沿构造器列出服务间实际需求、初始化顺序和释放责任。
- [ ] 用两份独立实例测试订阅、失败释放和重建。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
