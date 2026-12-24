# 产品装配、运行生命周期与数据服务

## 预期结构与结项依据

运行时公开面向 UI 提供查询与命令，AronaClickerRuntime 管理当前拥有的正式游戏、候选实例与交接。创建实例的工厂只组装 Engine、产品服务、查询门面与反应订阅。采用、恢复、预览和跨世界切换各有显式用例，领域规则在所属服务计算。GameInstance 可以是稳定门面，不能同时成为每个服务的依赖、组装者和业务实现。

按失败语义划边界。读取及候选准备不能偷偷写入正式状态。正式切换只在既有可提交点发生，失败路径释放候选并保留仍合法的来源。真实状态经现有写口提交，领域通知交由正式反应链。存储、归档和文件平台在适配边缘。跨包、跨世界、离线、随机、奖励等路径都需要可对照证据。

先处理应用装配和所有权，再清理包库、构建、作者查询与产品领域。对高扇出工厂逐条解释组装目的，允许合理依赖。UI 仍沿原公开门面使用，故事预览与地图查询分别交 0946、0952 接管。

## 施工边界

保持序列化格式、已采用内容身份、交易顺序、正式写入与可恢复语义。隔离测试存储。禁止为降低扇出改用万能依赖容器。

先读 [[ai/initiatives/architecture-foundation/night-run|夜间施工总纲]]，按 [[ai/initiatives/architecture-foundation/coverage|TS 主责清单]] 的编号核查。正文给出最终责任和验收场景。允许自主调查后调整私有结构与切分粒度，保留稳定对外行为。上组为 [[ai/initiatives/editor-controller-decomposition/README|工作台、故事编辑器与运行时编辑器分治]]。完成后继续 [[ai/initiatives/story-domain-decomposition/README|剧情领域、演出会话与恢复]]。

## 模块切片

- [[ai/plan/task-0927-runtime-surface|0927 · 运行时公开面、契约与只读投影]]
- [[ai/plan/task-0928-game-composition|0928 · GameInstance 装配与服务依赖]]
- [[ai/plan/task-0929-runtime-ownership|0929 · Runtime 门面、实例拥有权与世界切换]]
- [[ai/plan/task-0930-runtime-adopt|0930 · 数据包采用与候选实例交接]]
- [[ai/plan/task-0931-runtime-restore|0931 · 存档编解码、检查点与恢复]]
- [[ai/plan/task-0932-runtime-write|0932 · 状态写入、命令提交与回执]]
- [[ai/plan/task-0933-pack-library|0933 · 包库、来源与持久化适配]]
- [[ai/plan/task-0934-pack-build|0934 · 内容构建、增量更新与装载]]
- [[ai/plan/task-0935-author-sources|0935 · 作者工程、引用与版本查询]]
- [[ai/plan/task-0936-world-domain|0936 · 世界线、区域与信息揭示]]
- [[ai/plan/task-0937-economy-domain|0937 · 生产、支付、交易与离线收益]]
- [[ai/plan/task-0938-character-domain|0938 · 角色、成长、装备与结算]]
- [[ai/plan/task-0939-content-boundary|0939 · 正式内容、定义工厂与主题服务]]
