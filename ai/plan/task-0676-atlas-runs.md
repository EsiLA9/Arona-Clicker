# Task 0676 · 剧情重试与地图局结算隔离回归

状态：待处理

## 1. 任务目标与范围

归属 [GALHCG 审阅整改](../initiatives/atlas-review/README.md)。验证提交移动、排队剧情、播放及局内结算各自的成功条件。补齐等待队列和地图局结束后的反例，修复复现的问题。

## 2. 当前实现

`src/arona-clicker/services/story/story-service.ts` 的 processCommittedStarts 分别限制 inspected 和 attempts。`story-effect-binding.ts` 当前每轮尝试上限 8，扫描上限 16。`story-effect-pump.test.ts` 已覆盖显式重试与跨批因果屏障。`map-step.test.ts` 和 `operation-step.test.ts` 可追到各自的局内命令。审阅提到的第九项不能直接等同于超出扫描上限。

## 3. 目标设计

按请求身份记录排队、等待、尝试、显式门禁、启动与终态。分别构造前八项等待、超过扫描预算、达到尝试预算和存在因果前驱的队列。独立且满足条件的后项应在允许的后续调度中获得机会，不能绕开前驱或给 explicit-only 自动授权。地图、作战和 InitRun 分别核对 owner、版本与回执，不引入共同 Run 基类。

## 4. 施工方案

沿 `services/world/area-map-commands.ts`、`runtime/command-commit.ts` 到 StoryService 复现移动已提交但启动失败。控制调度推进，区分普通 resume、显式重试、旧实例迟到唤醒。另从地图终局结算前保存，分别执行成功、失败回滚和重开重放，以作战局独立用例对照。只在反例成立时修改队列或对应结算入口。

## 5. 依赖与施工边界

可独立执行。与 0672 对齐 owner 失效场景，与 0675 共用轮次判定。遵循现行存档版本与局内规则，不假定地图局和作战局可同时开启。

## 6. 验收标准

用 npm test 运行 story-effect-pump、story-effect-handoff、area-travel-commit、map-step、operation-step。记录每批扫描和尝试数，等待耗尽后不空转，普通恢复不重试失败启动，显式重试不重复移动。地图终局重放不重复发奖、不重置 InitRun，失败不留下部分结算，作战局回执保持自身语义。

## 7. 工作项

- [ ] 预算与因果回归
- [ ] 真实移动和重试回归
- [ ] 局内终态隔离及必要修复

## 8. 施工记录

待施工。
