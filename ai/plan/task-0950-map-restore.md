# Task 0950 · 遭遇、回执和地图快照恢复

状态：待验收

## 1. 任务目标与范围

使恢复中间值不会在全部验证通过前成为正在游玩的地图。

## 2. 当前实现

map-run-service.ts 中 restoreEncounterCommitReceipt 约 586 行、restoreEncounterSnapshot 约 414 行，prepareRestoreSnapshot 调用恢复链。

本项按跨文件调用链或大文件内部职责分片，与路径主责清单交叉核对。

## 3. 目标设计

将原始输入读取、字段验证、引用解析、历史重建、候选组装和安装分开。恢复模块不拥有当前运行槽写权。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。沿嵌套遭遇与上次提交回执梳理调用，迁出解析器和必要的交叉验证。消除恢复与服务主体互相导入，保留合法历史版本的原规则和错误定位。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/map-operation-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0949，只以本项实际消费的既有成果为前置。算法迁移前保留可对照样本。没有验证的高风险分支不能用主路径通过代替。不得修改规则常量、存档协议、随机策略或移除校验以简化结构。

## 6. 验收标准

正常快照往返、嵌套记录、过期令牌、缺失定义和损坏回执均有对照。失败不覆盖当前运行，恢复后下一步与持续运行一致。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 沿嵌套遭遇与上次提交回执梳理调用，迁出解析器和必要的交叉验证。
- [x] 正常快照往返、嵌套记录、过期令牌、缺失定义和损坏回执均有对照。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

- 原 MapRunService.prepareRestoreSnapshot 直接进入超长同文件 restoreRunState / restoreEncounterSnapshot / restoreEncounterCommitReceipt。当前仍由 MapRunService 唯一持有 live/terminal slot、准备 recipient token 与 install；实际恢复链归 map-run-restore.ts（Run 根、Shop 购买凭据、接受历史、世界归属） -> map-encounter-restore.ts（候选遭遇快照及 receipt 调度） -> map-encounter-receipt-header.ts（版本、精确字段、Owner/Node/Activity/round、状态规则） -> 分派 map-encounter-history-restore.ts（AG1 隔离历史 start snapshot / scheduler / 最终事实，明确 decoder callback，避免反向值导入）或 map-encounter-receipt-settlements.ts（E1 按 roster 恢复 actorless/party/enemy 结算并核对费用、目标、HP）；独立 validator 仍验证 E1 轨迹、资源及状态。map-encounter-draft-restore.ts 拥有 target、ability/item 与 override 草稿解析，恢复后仍重建 Hand/RNG、实际 preview 检查。没有给恢复模块 live slot 写权。
- 结构：原 587 行 restoreEncounterCommitReceipt 变为约 150 行明确阶段顺序；原聚合 restore 文件 1422 行分为 encounter-restore 478、historical 231、header 127、settlements 435、draft restore 138，JSON 比较规则单一 map-restore-equality。map-run-restore 仍聚合 Run-level 430 行状态重建，保持一次验证/一次安装和合法旧版本/错误定位，不制造第二份权威运行。AG1 原 scheduler replay 不替代 E1 validator。
- 冻结样本在第六组尚未提交、地图两源文件无 diff 时真实 MapRunService 捕获：baseline/0950-ag1-restore.json（作者受击防护/盾/trigger 示例，状态+历史 scheduler v6）及 0951-e1-receipt.json（E1 活跃第 2 轮包含 E2、Counter/Flag、资源）。正常冷暖下一轮输出/HP/余额/locals/随机/轨迹相同，旧提交重放保留 operationId，准备不改 slot、stale-plan 不安装、坏快照不覆盖、缺失定义及 resumeVersion 不符有明确拒绝。AG1 六个历史/盾/状态/随机单字段损坏仍为基准同样 invalid-run，E1 十一个损坏同时经独立 validator 与实际 mirrored receipt 恢复拒绝。
- 基准 map-step 5、domain restore 3、product checkpoint 9、vertical ownership 4 = 21/21；最终同四套（新增一项 map-step）+ frozen golden 3 共 5 文件 25/25。未宣称历史版本 1–7 每种组合都已经新增冻结样本；原既有版本判断与限制保留，组级架构/类型验收仍待父任务。
