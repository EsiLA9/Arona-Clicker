# Task 0928 · GameInstance 装配与服务依赖

状态：待验收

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

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 沿构造器列出服务间实际需求、初始化顺序和释放责任。
- [x] 用两份独立实例测试订阅、失败释放和重建。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

- wireGameInstance 仍为唯一 Engine/产品组合根，实际装配顺序不变。拆成 Engine/统计/状态写口/经济窗口基础、机制与角色、剧情与世界、会话及经济服务、初始状态和观察五段。基础阶段直接构造并返回 Registry、EventBus、ImageStore、表达式、条件、统计、mutations 等具体资源，组合根一次安装；内部长期读取闭包捕获具体资源和明确的授权/定义来源/世界代次 hook。后段 session/economy 直接接受已构造的服务、返回 session/item/enhancement/pic/theme/shop 资源集；初始状态/订阅段接受具体已构造对象。保留 Gacha 的目录 getter 在 Registry 更新后读取最新表及其最小资源/角色范围查询，不保留公开整实例引用。中间机制/Story/World 两段仍有明确字段范围的装配视图，以保持 Effect 创建早于 Affector/Story/Init、可见性/触发器绑定、首次进入世界之前的注入时序；允许后续 0936–0952 分治，不通过万能定位器隐藏这些确切边。
- 原 EffectEngine 回调的 prepare/runtime action 分派迁至 runtime-effect-binding.ts，只接实际事件、规则草案、目标查询、grant 和 Story/Theme 命令端口。预备和执行仍分两阶段、原错误/效果顺序没有改写。runtime-variant-binding.ts 创建原有私有 Translation/Training 两个 owner，公开端口仍按发起实例的同一 gate 校验；GameInstance 保留世界切换的失效与 private MapRun/Operation owner、查询和恢复安装（0946/0952 继续处理）。Runtime options 仍可注入测试 wiring；不改变 createPreparedGame 签名或候选发布语义。
- GameInstance 构造期若任何已装配步骤或私有 owner 初始化抛错，先 revoke 自身写资格，按原停止/域 owner/cache/观察/图像顺序释放已创建项，未创建资源不触发释放异常；保留触发失败的原错误。基础阶段本地资源未交给 GameInstance 前出现失败也独立清理。正式运行中的已有实例不被失败候选的清理触及；外层候选工厂的旧实例保留及采用凭据另由 0929/0930 核查。
- 改前 4 文件 34 项通过，改后同组新增 game-instance-composition，5 文件 37 项全通过（部分构造仅 EventBus/ImageStore 的清理、完整 wiring 后抛错的域释放/fence、另一真实 owner 独立、数值重算和正式经济回执）。新增 progress/query 接线后另复跑 3 文件 11 项通过。TypeScript 已通过，值环 0。命令：node node_modules/vitest/vitest.mjs run tests/engineering-modularization/{game-instance-composition,runtime-ui-ports,engine-profile,game-num-invalidation,shop-init-settlement}.test.ts --maxWorkers=1 --silent --reporter=dot；全量、浏览器与完整旧实例交接验收待整组。
