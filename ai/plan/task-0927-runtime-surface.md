# Task 0927 · 运行时公开面、契约与只读投影

状态：待处理

## 1. 任务目标与范围

让上层只依赖运行时承诺提供的能力，不再了解具体游戏实例的内部构成。

## 2. 当前实现

contracts/runtime/runtime.ts 约 953 行，另有 runtime/runtime.ts 实现。runtime-ui-host、runtime-ui-read-model、runtime-commands 和 runtime-game-surface 连接外部调用。

主责索引 0927 共 27 条。基准路径样本 `src/arona-clicker/contracts/index.ts`、`src/arona-clicker/contracts/presentation/entity-presentation-query.ts`、`src/arona-clicker/contracts/presentation/pic-query.ts`。关联验证样本 `tests/engineering-modularization/runtime-ui-ports.test.ts`。

## 3. 目标设计

按消费者区分稳定读模型、命令、开发工具与平台能力。公共协议无反向实现引用，聚合门面保留最小稳定出口。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。从 UI、作者工具和测试夹具追正在使用的接口。按真实共享程度迁出领域契约与投影，移除内部往返聚合出口的依赖和多余转交。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/runtime-composition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0926，只以本项实际消费的既有成果为前置。保持序列化格式、已采用内容身份、交易顺序、正式写入与可恢复语义。隔离测试存储。禁止为降低扇出改用万能依赖容器。

## 6. 验收标准

runtime-ui-ports 与查询调用通过。只读用例无需构造 Runtime，未引入用 getter 访问整实例的绕道。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 从 UI、作者工具和测试夹具追正在使用的接口。
- [ ] runtime-ui-ports 与查询调用通过。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
