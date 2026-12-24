# Task 0930 · 数据包采用与候选实例交接

状态：待验收

## 1. 任务目标与范围

让预览和正式采用在失败、过期和重试时仍能解释当前生效的内容。

## 2. 当前实现

applyWorkspaceConfigurationInternal 约 275 行，applyRuntimeModContents 约 144 行。runtime-adoption、runtime-author-candidate 和 pack-configuration-session 已有候选能力。

主责索引 0930 共 10 条。基准路径样本 `src/arona-clicker/runtime/runtime-adoption.ts`、`src/arona-clicker/runtime/runtime-author-candidate.ts`、`src/arona-clicker/services/runtime/datapack-workspace-view.ts`。关联验证样本 `tests/engineering-modularization/adoption-atomicity.test.ts`、`tests/engineering-modularization/adoption-indexeddb.test.ts`。

## 3. 目标设计

采用用例显式区分输入冻结、候选构建、差异预览、正式确认、提交及交接。目录和修订效力在原提交点复核。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。沿成功、拒绝、过期和写入失败路径移出步骤。将计划计算与有副作用的执行分开，复用正式采用存储，保留提交后无法回滚阶段的现有恢复规则。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/runtime-composition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0929，只以本项实际消费的既有成果为前置。保持序列化格式、已采用内容身份、交易顺序、正式写入与可恢复语义。隔离测试存储。禁止为降低扇出改用万能依赖容器。

## 6. 验收标准

adoption-atomicity、adoption-indexeddb、r1-regressions-adoption-failures 覆盖同请求重试、候选过期、写入失败和重启。确认运行、草案、已采用身份无混用。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 沿成功、拒绝、过期和写入失败路径移出步骤。
- [ ] adoption-atomicity、adoption-indexeddb、r1-regressions-adoption-failures 覆盖同请求重试、候选过期、写入失败和重启。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

- 原 Runtime 内联保存/保护/正式采用写入与失联确认。实际入口 applyWorkspaceConfigurationInternal -> prepareAdoptionWorking 固定启用包保存目标、allSettled 分类冲突/过期/未知并封存作者草稿、返回再核验谓词 -> 已有 buildPackageCandidate / bindSaveProof -> publishPreparedAdoption 在目录队列中再次核验草稿、正式 store.adopt -> 回执接管。正式写入、提交回执重放、请求身份失联 settle、old-head conflict 与 pendingOperationId 归同一提交模块，未知持久结果不得复活旧局。
- Runtime 保留应用级准备时序（选择版本、编译、编辑器 hold 转移、运行实例发表/恢复和终局错误报告），因为这些跨入口共享 app owner、运行修订与 author session，另建一个与 Runtime 一样宽的 host 只会复制协调职责。既有 runtime-author-candidate、包选择队列及 runtime-content-coordinator 继续负责各自的构建与目录规则；没有并行的采用状态或重试索引。
- 实测 adoption-atomicity 26/26，r1-regressions-adoption-failures 3/3；覆盖未确认写入两分支、post-write activation failure、目录最终请求失败、旧局 fence、草稿/采用相互独立、未选择草稿、失联回执恢复。adoption-indexeddb 默认跳过 5 项，正式 Chrome 组级复验待记录。
