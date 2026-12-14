# Task 0534 · 求值、事件与 Tick 热路径

状态：已完成

## 1. 任务目标与范围

负责Engine的「求值、事件与 Tick 热路径」。在 ai/initiatives/module-health/reports/task-0534.md 交付模块审查，按 0530 的清单回填本任务文件覆盖和跨模块关系。

## 2. 当前实现

src/arona-clicker/runtime/runtime-wiring.ts 引入 ValueSystem、GameNumSystem、EffectEngine、AffectorEngine、TriggerSystem 与 TickSystem。引擎通过端口接入业务。

## 3. 目标设计

交付一条数值计算树与一条事件因果链，标清读取、贡献挂卸、状态提交和派发时序。 对每项发现列出文件与符号、直接调用者、状态或结果的持有者、影响和反例。分别判断依赖健康、运行效率与职责统一性，说明保留、收敛或继续取证的依据。

## 4. 施工方案

从 src/engine/system/tick-system.ts 与 effect/trigger-system.ts 分别追踪，回查 core/event-bus.ts、expression 和产品 RuntimeEffectReactor。查找重复求值和订阅残留。

对照 tests/engine/core，在固定初态下比较空 Tick、多贡献和撤销后再次 Tick，计求值、派发和实际写入次数，另测条件失败。 在相同版本、输入与环境下记录样本规模和原始计数。无法运行的场景写明缺口和可复现步骤。

### 模拟需求与退出成本

新增一个由现有事件触发的 Effect 操作。枚举从声明到执行、编辑与校验的修改点，判断引擎是否需认识产品对象。比较空载和十倍贡献下重复求值与订阅。

## 5. 依赖与施工边界

0530 给出归属后即可独立审查。与 0535、0536 对照交界处的输入和结果，差异交 0544 复核。按 [[ai/initiatives/module-health/README|审查约定]] 记录证据。只交付调查结果，保留现有实现和工作树改动。

## 6. 验收标准

能区分合法多次贡献与重复消费，给出最小写端口及其实现位置，解释失败或卸载后的下一次计算。

按总纲给出最短阅读路径、事实归属、必要与额外修改点和最小验证环境。用具体反例检验结构裁定，标明实测与推演的边界。

## 7. 工作项

- [x] 交付一条数值计算树与一条事件因果链，标清读取、贡献挂卸、状态提交和派发时序。
- [x] 记录对照场景、失败后状态和实际工作量，标注未验证部分。
- [x] 提交文件覆盖、跨模块边及三项判断。
- [x] 提交变化推演、退出代价与关键职责裁定。

## 8. 施工记录

2026-12-14 交付 [[ai/initiatives/module-health/reports/task-0534|分项审查]]。保留同资源聚合与重入防护，先测失效扫描。核对 150 个路径（源码定位 6、测试文件 60、仅扫描 84），按测试归属记录 0 条失败。具体边界见分项覆盖表和 [[ai/initiatives/module-health/reports/verification|验证记录]]。
