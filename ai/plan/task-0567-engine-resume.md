# Task 0567 · 现行存档协议与会话恢复预检

状态：进行中

正式存档已切至 4.0.0，跨任务验收中。

## 1. 任务目标与范围

在替换当前局前给出可继续、可暂停或必须拒绝的结论。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/task-0535|审查 0535]]。

## 2. 当前实现

正式运行时的保存、手动读取与冷启动共用 0560 的当前进度槽。该槽保存 4.0.0 检查点和校验摘要；展示数据放在独立字段，不改变玩家事实。已采用实例不能调用测试专用的旧快照读写接口。旧数据只检测并拒绝，不递归解析、不迁移或删除。

- `src/arona-clicker/runtime/current-save-codec.ts` 检查版本和所有权、隔离 JSON；采集前后核对提交修订。
- `src/arona-clicker/runtime/restore-plan.ts` 区分冷启动、已提交槽重读、采用继续和外部手动输入；只给冷启动离线时间。
- `src/arona-clicker/runtime/runtime-checkpoint-state.ts` 与 `runtime-checkpoint-domains.ts` 分开全局和逐世界事实，校验 Story 完成与奖励、当前时钟、主地图与行动证明。
- `src/arona-clicker/runtime/runtime-game-instance.ts` 使用已绑定的私有候选预检并只安装一次。当前世界的运行句柄只在各领域 owner 内；离开时冻结该世界的独立记录，不让另一世界承接原 Run。
- `src/arona-clicker/runtime/session-restore-bindings.ts` 从严格构建的已选声明取得逻辑来源与有效规则证明。同名、同版本但不同来源不匹配。

## 3. 目标设计

只读写现行协议。按世界进度、剧情、地图、行动、训练列出必要字段、规则身份、随机位置与已提交事实。派生缓存重建。旧协议明确拒绝，转换受控样本，不保留永久版本分派。

对候选内容生成完全无写入的恢复计划。缺活动且可安全挂起时保留原始会话材料与原因，缺当前世界或无法证明奖励一致时整局拒绝。恢复来源后按原规则复核，禁止自动匹配同名新定义。

## 4. 施工方案

复用 0550 的安装前边界，把各服务加载后才发现的拒绝条件移到准备期；提供给 0559 安装器使用，不再维护独立的边读边改分支。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0550-engine-restore|0550]]、[[ai/plan/task-0559-engine-install|0559]]、[[ai/plan/task-0565-engine-story|0565]]、[[ai/plan/task-0566-engine-session|0566]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0569-engine-duration|0569]]、[[ai/plan/task-0576-engine-accept|0576]]、[[ai/plan/task-0594-ui-sessions|0594]]。

## 6. 验收标准

坏游标、缺世界、替换活动和失效协议均不污染原局；新存档往返继续下一步与未中断序列相同。撤掉再恢复活动不重复奖励，拒绝旧档不能覆盖原文件。

定向回归从 `npm test -- tests/engine/gameplay-b/gameplay-b-map-save-resume.test.ts tests/engine/world/init-global-lifecycle.test.ts tests/tooling/engine-repairs.test.ts` 开始。

## 7. 工作项

- [ ] 固定当前各会话的最小持久化事实。
- [x] 用真实 GameInstance 和当前存档验证无写入预检与中断续行；原生入口与 0576 组合验收另记。
- [x] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

- `b3d351ed`（结构、世界归属、离线边界），`0b6042a1`（Map / Operation 无写入预检与一次安装），`81678273`（实例玩家事实投影），`cb68e7ae`（活动精确来源）。
- `b340e0ee` 与 `990a17ec`：真实 Story 打开状态换新的运行时票据继续，显式版本与错误世界拒绝，在第一次奖励 +7 后重开不再重复发放，第二次完成按重复规则 +2；账号和逐世界待显示/冷却/定时授权重建。入库保存结束后独立打开时，世界 A 在帧 2 挂起的 +5 增益回到 A 帧 3 仍然生效，帧 4 开始到期。16/16 定向校验及 TypeScript、架构检查通过。
- `9f002933`：实际战斗从 A 退到 B 后不再可用。经过当前存档重开，返回 A 恢复精确节点、队伍、生命和当前回合，硬重启才丢弃；原旧会话不能影响 B。9/9 相关定向校验。
- 隔离只有受信的正式记录可申请缺源挂起；任意外部 JSON 不伪造「已经验过」的证明。已持久化挂起材料在冷启动和手动读取正式槽时保持原样；恢复原源才重启正当 owner。预检失败不切换实例、不取代持久进度。计时器和剧情演出在候选中停着；恢复只注册新挂载/观察，不因加载重派奖励或模拟进入区域。
- 尚未宣告全部通过：0566 的最终行动领奖与地图终局凭证需随 owner 的发布格式重跑；被动抽取流需与实际扣号点联合验证。正式入口 IndexedDB 并发、重开、失败后留原件及 0576 的完整头尾复跑按各自测试证据另记。
