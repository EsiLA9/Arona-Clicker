# Task 0672 · 候选实例生命周期与正式接管

状态：待处理

## 1. 任务目标与范围

归属 [GALHCG 审阅整改](../initiatives/atlas-review/README.md)。作者从工作台返回游戏时，能区分准备失败、尚未确认提交、已采用但反馈失败。把候选寿命及准入规则收在一处，保证只有当前宿主能授予写权。

## 2. 当前实现

`src/arona-clicker/runtime/runtime.ts` 已有 `stageGame`、`discardGame`、`activateGame` 和 CandidateGame。`runtime-installation.ts` 的 `createPreparedGame` 负责绑定。`applyWorkspaceConfigurationInternal` 通过 publishAdoption 或 publishConfiguration 回调交换，另有恢复、重置、切世界及临时安装等调用者。当前已有 committed、handedOver、pendingOperationId、observationWarning 分支。需查证的是这些路径的清理和结果解释是否一致。

## 3. 目标设计

候选由一次准备操作持有，携带预期 owner、准备态 GameWriteGate、内容、来源与释放动作。准备只装配，未消费退出时断连和释放一次。宿主保留唯一同步交换点，检查存活、未消费、expected 与 active 相同、观察和命令均空闲，再激活新门、撤销旧门并切换 owner。保留写屏障、旧查询释放、报告失效及 keepAuthorSession 的原有条件。

持久操作保留操作号、预期采用头与进度修订。区分来源不足、过期、提交前可恢复失败、提交未知、已提交未接管、接管后告警。未知时读取回执和持久头，证据不足时维持写入保护，不能盲重试。已提交未接管须引导按持久结果恢复，不能复活旧写权。仅界面通知失败时返回已采用及告警。无持久化入口不伪造采用结果。

## 4. 施工方案

先列出每个 stageGame 调用的持有期、提交点和 finally 行为。以工作台正式采用为第一条迁移路径，提取有状态的候选操作或强化原有候选对象，再统一其他调用方的消费和释放。对照 UI 返回游戏入口核对每种结果的提示与可用操作。删去多余布尔组合前用故障注入证明等价。保留 wireGameInstance 集中装配。

## 5. 依赖与施工边界

接续 0671 的来源约定，采用端继续用冻结输入与编译结果，禁止直接采用 UI 查询快照。复核 0634、0635、0640 和 0674。改写权前读架构纪律与存档约定。允许整体重写内部流程，保持正式与临时入口各自语义。

## 6. 验收标准

用 npm test 覆盖 instance-handover、adoption-atomicity、adoption-indexeddb 和 r1-regressions-adoption-failures。注入图片绑定失败、命令忙、过期候选、重复释放、旧窗口迟到保存、丢回执及 UI 销毁。逐案说明持久头、实例、写权、释放次数和重试资格。/game 实走采用后重开，核对内容、进度与告警一致，旧窗口不能覆盖。

## 7. 工作项

- [ ] 候选持有与交换规则落实
- [ ] 迁移所有候选调用方与结果反馈
- [ ] 故障矩阵及重开证据

## 8. 施工记录

待施工。
