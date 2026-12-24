# Task 0930 · 数据包采用与候选实例交接

状态：待处理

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

待施工。
