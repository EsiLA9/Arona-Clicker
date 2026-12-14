# Task 0535 · 运行状态、世界线与存读档

状态：待处理

## 1. 任务目标与范围

负责Game Runtime的「运行状态、世界线与存读档」。在 ai/initiatives/module-health/reports/task-0535.md 交付模块审查，按 0530 的清单回填本任务文件覆盖和跨模块关系。

## 2. 当前实现

src/arona-clicker/runtime 分设 runtime-save.ts、runtime-save-codec.ts、runtime-reset.ts，services/world 有 init-mount.ts 与 runtime-world-content-coordinator.ts。

## 3. 目标设计

按玩家、世界线、会话、运行定义和派生缓存列出状态寿命与写入路径，标明持久化边界。 对每项发现列出文件与符号、直接调用者、状态或结果的持有者、影响和反例。分别判断依赖健康、运行效率与职责统一性，说明保留、收敛或继续取证的依据。

## 4. 施工方案

从 Init 进入 Spot 后保存、切换世界并恢复，沿 state/state-mutation-service.ts、services/world 与 data-services/persistence 追查快照和重挂载。

对照 tests/engine/world、tests/data/persistence，加入损坏存档或失效定义，计快照复制量、重挂监听和重复派发。 在相同版本、输入与环境下记录样本规模和原始计数。无法运行的场景写明缺口和可复现步骤。

## 5. 依赖与施工边界

0530 给出归属后即可独立审查。与 0531、0534 对照交界处的输入和结果，差异交 0544 复核。按 [[ai/initiatives/module-health/README|审查约定]] 记录证据。只交付调查结果，保留现有实现和工作树改动。

## 6. 验收标准

说明恢复失败后可继续操作的实例、旧世界数据是否泄漏、哪些内容应该重算；列出每处旁路写入或给出反查范围。

## 7. 工作项

- [ ] 按玩家、世界线、会话、运行定义和派生缓存列出状态寿命与写入路径，标明持久化边界。
- [ ] 记录对照场景、失败后状态和实际工作量，标注未验证部分。
- [ ] 提交文件覆盖、跨模块边及三项判断。

## 8. 施工记录

待施工。
