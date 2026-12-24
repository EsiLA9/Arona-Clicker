# Task 0947 · 地图定义、运行所有权与快照契约

状态：待验收

## 1. 任务目标与范围

给巨型地图服务建立可迁出的模型边界及迁移前可重复的事实基准。

## 2. 当前实现

map-run-service.ts 约 6605 行，MapRunService 类约从 5207 行开始。contracts/map、registry-map-content-resolver 和 content/gameplay-b 提供定义与运行输入。

主责索引 0947 共 24 条。基准路径样本 `src/arona-clicker/content/gameplay-b/gameplay-b-actual-amount-threshold-example.ts`、`src/arona-clicker/content/gameplay-b/gameplay-b-damage-applied-resource-example.ts`、`src/arona-clicker/content/gameplay-b/gameplay-b-damage-protection-example.ts`。

## 3. 目标设计

划清定义、运行槽、只读快照、草案令牌、提交计划与恢复候选。提取最小共享模型，运行状态只有原有持有者可以提交。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。列出文件内函数调用和状态写点，标记 0948–0952 的归属。生成两种计划的确定性对照样本，先迁出无副作用的定义读取、节点定位和公用结构，避免新叶子反向导入巨型服务。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/map-operation-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0946，只以本项实际消费的既有成果为前置。算法迁移前保留可对照样本。没有验证的高风险分支不能用主路径通过代替。不得修改规则常量、存档协议、随机策略或移除校验以简化结构。

## 6. 验收标准

用 map-step 及新增两套规则样本复跑相同起点。记录预览、提交、拒绝和恢复基准，正式运行不会被读取修改。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 列出文件内函数调用和状态写点，标记 0948–0952 的归属。
- [x] 用 map-step 及新增两套规则样本复跑相同起点。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

地图运行的唯一可写持有者仍是 MapRunService：运行槽、终局、准备提交的 WeakMap、一次性读档接收令牌与正式发布没有复制出去。定义上下文、节点规则、资源/HP、脱离运行对象的冻结快照与步骤回执分别在 map-run-node、map-run-resources、map-run-snapshot；私有结构与真实输入来自 map-run-model，不从大门面反向导入。原有正式游戏命令与存档格式不变。上组结束后、第一处地图产品修改前，原始 map-step/operation-step 两套 9/9；AG-1/E1 两套完整可重播结果来自 b1796308，保存在本组 baseline。新的对照逐值比对数值、执行顺序、状态、回执以及 UUID 引用的相等关系，不能用一个 success 布尔值代替。地图作者声明的动作目录、节点活动、初始钱包及边条件也按既有验证次序分开；一项合法、七项单错/多错前置样例在旧源冻结入口消息，候选逐字相符。

组级验证见 [[ai/initiatives/map-operation-decomposition/owner-map|第七组改动与复验]]。阶段回归含 map-step、operation-step、engine-vertical/product、ownership、map-author-validation，共 5 文件 25/25。第一次整合曾在 AG-1 的效果处理中误留旧局部变量，导致两项拒绝；已修正并按同一入口复跑通过。单项实测不外推到未走过的所有组合。
