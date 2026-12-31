# Task 1341 · 复现异步恢复与正式采用切换竞态

状态：待验收

## 1. 任务目标与范围

确认旧请求在 A 失去编辑资格后能否产生新修订，区分真实入口、底层可达与理论风险。

## 2. 当前实现

pack-working-files.ts → Runtime.restoreAuthorSwitchRecovery → PackWorkingCopies.restoreSwitchDraft。A 已有干净副本时可跳过重新打开。底本匹配不能证明权限仍有效。

## 3. 目标设计

采用可编辑 A，保留同 Mod 的 B 与 A 的封存材料。使用测试存储和可手动释放的 Promise，保留真实授权及队列判断。

## 4. 施工方案

分别暂停材料读取、author.port.reload 和 workingViewFromAuthor 构建，再成功采用 B 后释放。增加 A→B→A、切换失败仍为 A、相同 A 正常恢复及先受理后切换的对照。区分弹窗阻挡与其他调用方可达性。

## 5. 依赖与施工边界

无前置。先记录产品修改前的结果，禁止用固定延时模拟顺序。 遵循 [[ai/initiatives/author-source-correctness/README|专题约定]]。

## 6. 验收标准

逐例比较 A、B 的工作修订、历史、队列、保存 head 和封存原文。记录首个不符点或实际阻断它的代码。无反例时说明覆盖边界，不留故意失败的测试。

## 7. 工作项

- [x] 构造可控时序与正反例
- [x] 交付受理点与可达性证据

## 8. 施工记录

在正式 Runtime 隔离 IndexedDB 测试中已复现。`adoption-atomicity.test.ts` 以手动 Promise 分别暂停封存读取、作者 reload、候选构建，实际采用同 Mod 的 B 后释放；A→B→A 也失败。产品变更前 4 个本应拒绝的请求全部返回新副本，2 个合法对照通过（author-source-baseline.log）。没有使用真实用户存储。UI 单弹窗是否可完整复现未独立实机测试；底层正式 host 的反例足够成立。
