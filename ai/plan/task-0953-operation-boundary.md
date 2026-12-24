# Task 0953 · 作战内容、准入与准备

状态：待验收

## 1. 任务目标与范围

分离作战创建前的各类事实查询与实际创建动作。

## 2. 当前实现

operation-entry-service、participant-admission、plan-preparation、registry-operation-content-resolver 与 OperationRuntimeService.createRun 共同建立作战。

主责索引 0953 共 21 条。基准路径样本 `src/arona-clicker/contracts/operation/operation-action.ts`、`src/arona-clicker/contracts/operation/operation-beat.ts`、`src/arona-clicker/contracts/operation/operation-content-resolver.ts`。

## 3. 目标设计

内容验证、角色事实、准入和初始计划各只读必要数据。创建运行仅接收已经确认的输入，并由运行服务统一认领。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。沿真实入口追踪候选、阵容、内容规则和准备结果。抽离重复解析，保留拒绝原因及预览限制。区分静态定义检查和当前状态检查。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/map-operation-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0952，只以本项实际消费的既有成果为前置。算法迁移前保留可对照样本。没有验证的高风险分支不能用主路径通过代替。不得修改规则常量、存档协议、随机策略或移除校验以简化结构。

## 6. 验收标准

有效队伍、缺少角色、非法组合、内容错误与重复进入分别覆盖。失败不创建运行，成功计划和原先一致。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 沿真实入口追踪候选、阵容、内容规则和准备结果。
- [x] 有效队伍、缺少角色、非法组合、内容错误与重复进入分别覆盖。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

2026-12-25，接续 b5e4e04b。21 个主责路径核对：8 个契约只声明数据/输入/内容解析协议，原 API 无需重塑；operation-entry-service、registry-operation-content-resolver、operation-participant-admission、student-operation-profile-resolver 保留其原有实际持有/解锁、固定阵容检查、当前 Init 及解析职责，防止另建准入判定。definition/action/tactical validators、card candidate/combination/target resolution、player-scene-deck、intervention preview、plan-preparation 的已有小片仍被实际消费者调用，并未另写一套。

- 真实入口 `OperationEntryService.start` → `OperationParticipantAdmission.admit` → `resolveOperationRunStart` → `OperationRuntimeService.start`。新的 `operation-run-admission.ts` 承接静态定义/Actor/Action/Skill 资格、统一 start/restore 的重复内容引用校验；保留恢复额外 nonstudent candidate 检查及原始错误次序。owner 仍先验证输入，再拒绝进行中的 Run 和未领取终局奖励，然后才冻结可 clone 的规则、分配唯一 runId 并安装初始化候选。
- `operation-run-construction.ts` 构造冻结 RunRules 和初始 MutableRun；`operation-run-scene.ts` 处理固定场景游标/入场费用记账；`operation-run-tactical.ts` 构造真正可提交的场景与参与者计划、Character Hand、preparedBeat 和 planner snapshot。正式与恢复均调用这些既有算法；不在 preview 或恢复中开新 Run。`operation-run-model.ts` 只是内部值形状、深拷贝/冻结、版本/RNG 相关序号和错误，不持有任何活动 Run。旧 `OperationRuntimeError` 由原路径兼容导出，产品消费者不需迁移契约。
- 新的 `tests/engineering-modularization/operation-boundary.test.ts` 从真实 GameInstance 注入定义，覆盖未拥有学生、重复人选、内容缺 Action、正常成立、进行中再次进入。拒绝不创建或替换 Run；成立初始 version=0、角色身份正确。固定阵容/已有错误沿原链。

### 实测命令与基线

隔离 Git archive 1ea99b26（第六组 b5e4e04b 对本作战领域、协议及原测试无变更）作为原始对照。`npm test -- operation-boundary operation-step current-operation-authoring engine-0567-domain-restore --maxWorkers=1` 原始四文件 14/14（含新增独立 test 的最初三个负例），施工后中间四文件 14/14。最终在 b5e4e04b archive 加本作战源码及真实 `operation-step` 跨版样本、`operation-boundary` 新样本，四文件 **15/15 PASS**；新固定卡/一次采购/费用/冷重放用例在原始源码单独跑 `operation-boundary` 4/4。进一步加入 owner 通知样本后 `npm test -- operation-boundary --maxWorkers=1` 在原版及最终版各 **5/5**，合并去重本片验证16项通过。隔离 `npx --no-install tsc --noEmit` 无诊断；并行工作树另有 map/UI 施工的诊断，不算本项成功。对应 `.test-artifacts/0953-0955-{before,after,golden-before-explicit,final,notification-before,notification-after,isolated-ts}.log`。

范围外：未运行真实 UI 浏览器手势及完整组验收；没有新增/删除作战玩法、规则、RNG 或存档字段。
