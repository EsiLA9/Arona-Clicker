# Task 0535 · 运行状态、世界线与存读档

状态：已完成

## 1. 任务目标与范围

负责Game Runtime的「运行状态、世界线与存读档」。在 ai/initiatives/module-health/reports/task-0535.md 交付模块审查，按 0530 的清单回填本任务文件覆盖和跨模块关系。

## 2. 当前实现

src/arona-clicker/runtime 分设 runtime-save.ts、runtime-save-codec.ts、runtime-reset.ts，services/world 有 init-mount.ts 与 runtime-world-content-coordinator.ts。

## 3. 目标设计

按玩家、世界线、会话、运行定义和派生缓存列出状态寿命与写入路径，标明持久化边界。 对每项发现列出文件与符号、直接调用者、状态或结果的持有者、影响和反例。分别判断依赖健康、运行效率与职责统一性，说明保留、收敛或继续取证的依据。

## 4. 施工方案

从 Init 进入 Spot 后保存、切换世界并恢复，沿 state/state-mutation-service.ts、services/world 与 data-services/persistence 追查快照和重挂载。

对照 tests/engine/world、tests/data/persistence，加入损坏存档或失效定义，计快照复制量、重挂监听和重复派发。 在相同版本、输入与环境下记录样本规模和原始计数。无法运行的场景写明缺口和可复现步骤。

### 模拟需求与退出成本

改变一种资源跨世界线继承规则。分别推演旧档读取、新世界初始化、切回与失败恢复，指出同一决策是否散落在编码器、重置和领域服务中。

## 5. 依赖与施工边界

0530 给出归属后即可独立审查。与 0531、0534 对照交界处的输入和结果，差异交 0544 复核。按 [[ai/initiatives/module-health/README|审查约定]] 记录证据。只交付调查结果，保留现有实现和工作树改动。

## 6. 验收标准

说明恢复失败后可继续操作的实例、旧世界数据是否泄漏、哪些内容应该重算；列出每处旁路写入或给出反查范围。

按总纲给出最短阅读路径、事实归属、必要与额外修改点和最小验证环境。用具体反例检验结构裁定，标明实测与推演的边界。

## 7. 工作项

- [x] 按玩家、世界线、会话、运行定义和派生缓存列出状态寿命与写入路径，标明持久化边界。
- [x] 记录对照场景、失败后状态和实际工作量，标注未验证部分。
- [x] 提交文件覆盖、跨模块边及三项判断。
- [x] 提交变化推演、退出代价与关键职责裁定。

## 8. 施工记录

2026-12-14 交付 [[ai/initiatives/module-health/reports/task-0535|分项审查]]。把无写入预检移到训练重置前。核对 69 个路径（源码定位 9、测试文件 16、仅扫描 44），按测试归属记录 0 条失败。具体边界见分项覆盖表和 [[ai/initiatives/module-health/reports/verification|验证记录]]。
