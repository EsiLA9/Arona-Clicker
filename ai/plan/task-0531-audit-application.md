# Task 0531 · 启动、装配与内容切换

状态：待处理

## 1. 任务目标与范围

负责Application的「启动、装配与内容切换」。在 ai/initiatives/module-health/reports/task-0531.md 交付模块审查，按 0530 的清单回填本任务文件覆盖和跨模块关系。

## 2. 当前实现

src/app/runtime-bootstrap.ts 的 createAppRuntimeWithLibrary 创建或接收包库，构造 Runtime，再将 PackConfigurationSession 接到游戏。Operation 解析器延后取得 Registry。

## 3. 目标设计

画出默认与注入包库两条装配链，标出配置、当前定义和运行实例各自由谁创建、替换、释放。 对每项发现列出文件与符号、直接调用者、状态或结果的持有者、影响和反例。分别判断依赖健康、运行效率与职责统一性，说明保留、收敛或继续取证的依据。

## 4. 施工方案

从 src/main.ts 与 src/ui/main.ts 区分真实入口，沿 pack-configuration.ts、runtime-wiring.ts 和 runtime-content-coordinator.ts 追一次启动和两次应用。

对照 tests/engine/runtime-content 与 tests/ui/startup，令第二次候选无效，核对活动版本、解析器指向、监听数和重复初始化次数。 在相同版本、输入与环境下记录样本规模和原始计数。无法运行的场景写明缺口和可复现步骤。

## 5. 依赖与施工边界

0530 给出归属后即可独立审查。与 0532、0535 对照交界处的输入和结果，差异交 0544 复核。按 [[ai/initiatives/module-health/README|审查约定]] 记录证据。只交付调查结果，保留现有实现和工作树改动。

## 6. 验收标准

能解释旧引用何时失效、失败后下次启动采用哪份配置，区分一次性装配成本和每次应用成本。

## 7. 工作项

- [ ] 画出默认与注入包库两条装配链，标出配置、当前定义和运行实例各自由谁创建、替换、释放。
- [ ] 记录对照场景、失败后状态和实际工作量，标注未验证部分。
- [ ] 提交文件覆盖、跨模块边及三项判断。

## 8. 施工记录

待施工。
