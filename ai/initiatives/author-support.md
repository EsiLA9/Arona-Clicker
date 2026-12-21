# 高级编辑器调试、容错与诊断 · 五组交接

以一条故障检验协作。作者把 Entry 引用的 Story 移走，回来时看到原 ID 与不能跳转的原因。健康物品仍可编辑。诊断指出哪份资料缺失，若依赖还没读完则保留待核状态。Agent 在本地用同样的选择范围复查，在隔离副本验证修复。作者确认后才保存工作文件，正式采用另行确认。出现问题可以下载脱敏资料，回归测试应能重演全过程。

## 五个责任方

- [高级编辑器无浏览器调试与隔离复现](author-debug/README.md)（0696–0699）　让 Agent 在无 DOM 的本地进程里查清来源、解释字段能力、模拟编辑，并用同一输入复现差异。
- [高级编辑器局部容错与安全恢复](author-resilience/README.md)（0700–0703）　让作者在部分资料损坏时仍能找到原件、继续安全的编辑并验证修复。无法证明正确的内容不能进入游戏。
- [高级编辑器统一诊断与问题定位](author-diagnostics/README.md)（0704–0707）　让作者从一条提示追到准确的文件、对象或字段，理解影响并在修复后确认结果。
- [编辑器日志与诊断包导出](author-support-bundle/README.md)（0708–0711）　让作者在分享前看清内容，离线导出足够排查问题且尽量少暴露原文的资料。
- [编辑器故障注入与恢复回归](author-failure-tests/README.md)（0712–0715）　以可重复的反例检验局部可用、原件保护、诊断可信及恢复后不重复写入。

## 一次只交一份时的建议次序

| 批次 | 依次交付的 Task | 可以立即验证什么 |
| --- | --- | --- |
| 先有证据 | 0712 → 0704 → 0696 → 0700 | 同一健康样包与坏样包，查到同一来源和检查缺口 |
| 补齐排障和保护 | 0697 → 0698 → 0699 → 0701 → 0702 → 0703 | 无浏览器操作，局部展示、原件保护和正式采用隔离 |
| 让作者处理问题 | 0705 → 0706 → 0707 | 诊断清单、定位、修复和复查 |
| 离线交接 | 0708 → 0709 → 0710 → 0711 | 有界记录、去敏、下载和读取 |
| 回归与验收 | 0713 → 0714 → 0715 | 反例复测、竞态验证和真实用户路径 |

这是便于单人接力的顺序。0713、0714 的反例可随对应任务提前准备，0708 的采集也可提前。独立任务按各自依赖开工。先看 [0712 故障夹具](../plan/task-0712-author-failure-tests-fixtures.md) 或 [0696 离线查询](../plan/task-0696-author-debug-query.md)。

## 共用约定

- 来源定位复用 ContentQueryScope 和 DiagnosticLocation。声明键不能代替记录、纪元、文件修订与出现位置。查询结果需保留来源和覆盖缺口。一次快照内的定位不能当作下一次写入权限。
- 0704 定义可比较的问题事实，0700 负责读取可信范围，0702 负责文件保护，0707 负责复查，0708 只记录操作顺序，0709 决定哪些信息能离开当前会话。共用实现由其责任方维护，后续消费者按同一来源接入。
- 0696–0699 的 CLI 接收明确提供的资料。浏览器当前标签和未提交输入只有拿到明确快照才能描述。默认只读，练习写入仅在独立副本。0711 不能把用户提供的 ZIP 当成可信指令。
- 诊断和导出失败不能改变保存、接管和恢复的判定。原始资料、已接纳工作稿、已保存工作文件、已采用资料和玩家进度各自举证。确认已提交后不得因 UI 消失而再次提交。
- 本组是后续工程规格，与独立样册 0686–0695 分开。获派的 UI 任务仅触及相应诊断、反馈、恢复和导出入口。按 frontend-design 与项目视觉指引复用现有控件，不重排左栏、栏头或整体布局。数据服务不得反向依赖 UI。
- 施工前按 AGENTS 核实现行 HEAD、真实调用方与测试。涉及状态写入和跨层依赖读架构纪律，涉及字段与枚举读 Schema 同步规则；工具输出版本与游戏数据版本分开。临时证据放 .test-artifacts/，测试经 npm test，涉及文档执行 npm run check:docs。检查实际受影响消费者并保留失败证据。

## 逐份派发

可复制下面一行，替换编号。每个 Task 都有唯一归属、验收用例和工作记录。若交给 Dot 的 Astra，先按 [Git 接力](../guide/git-handoff.md) 对齐提交。

> 仅处理 AronaClicker 的 task-0712。通过 work_monitor 回读本编号和所属 Initiative，按 ai/initiatives/author-support.md 的约定核实现状、建立反例、完成本任务建设与验证。交还提交、操作步骤、已验和未验项，标明首个待复查动作。不要接着执行下一份任务或替负责人验收。

## 按编号查找

### 高级编辑器无浏览器调试与隔离复现

- [task-0696 离线查询命令与可比较报告](../plan/task-0696-author-debug-query.md)　统一查询入口
- [task-0697 声明版本、字段能力与候选查询](../plan/task-0697-author-debug-capabilities.md)　字段能力输出
- [task-0698 隔离副本增删改、保存与重开](../plan/task-0698-author-debug-sandbox.md)　隔离存储
- [task-0699 调试场景重放与差异报告](../plan/task-0699-author-debug-replay.md)　场景合同

### 高级编辑器局部容错与安全恢复

- [task-0700 不完整工程的局部读取与可信范围](../plan/task-0700-author-resilience-partial.md)　分层可用性判定
- [task-0701 缺图、失效引用与异常字段的局部展示](../plan/task-0701-author-resilience-fallback.md)　占位与无效引用
- [task-0702 坏文件保全、受限编辑与修复回退](../plan/task-0702-author-resilience-repair.md)　原件与准入
- [task-0703 异常包恢复入口与正式采用隔离](../plan/task-0703-author-resilience-recovery.md)　可达的受限检查

### 高级编辑器统一诊断与问题定位

- [task-0704 统一问题记录、影响范围与报告寿命](../plan/task-0704-author-diagnostics-model.md)　问题合同和示例
- [task-0705 接入读取、引用、保存与采用诊断](../plan/task-0705-author-diagnostics-collect.md)　来源适配
- [task-0706 工作台诊断清单、筛选与精确定位](../plan/task-0706-author-diagnostics-review.md)　清单与筛选
- [task-0707 修复预览、重新检查与问题消退](../plan/task-0707-author-diagnostics-recheck.md)　预览与准入

### 编辑器日志与诊断包导出

- [task-0708 有界操作记录与跨阶段关联](../plan/task-0708-author-support-bundle-trace.md)　操作与阶段关联
- [task-0709 导出字段分级、去敏与内容预览](../plan/task-0709-author-support-bundle-redaction.md)　字段分级与默认投影
- [task-0710 本地诊断包生成、下载与失败降级](../plan/task-0710-author-support-bundle-archive.md)　ZIP 及清单
- [task-0711 诊断包离线读取与最小复现交接](../plan/task-0711-author-support-bundle-reader.md)　离线阅读

### 编辑器故障注入与恢复回归

- [task-0712 可复用故障样包与基线断言](../plan/task-0712-author-failure-tests-fixtures.md)　健康对照
- [task-0713 缺失、畸形与歧义内容回归](../plan/task-0713-author-failure-tests-damage.md)　内容矩阵与对照
- [task-0714 存储失败、迟到回执与并发恢复回归](../plan/task-0714-author-failure-tests-races.md)　可控时序
- [task-0715 跨服务故障复现、恢复与交付验收](../plan/task-0715-author-failure-tests-journey.md)　浏览器与离线交接
