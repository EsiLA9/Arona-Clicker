# Task 0576 · 引擎纵向验收与扩展成本

状态：进行中

## 1. 任务目标与范围

用真实扩展和完整撤回证明引擎边界。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/summary|审查 0544]]。

## 2. 当前实现

原审查对内容、交易和刷新做了分段探针；各自通过不能证明共享同一版本。

- `src/arona-clicker/runtime/runtime.ts`，直接引用见 `src/app/runtime-bootstrap.ts`
- `src/arona-clicker/runtime/runtime-game-instance.ts`，直接引用见 `src/arona-clicker/runtime/runtime.ts`

## 3. 目标设计

同一测试工程串联可覆盖资源、限时增产、触发奖励与可撤活动。只经公开接口构建两局，记录每次请求的来源、版本、状态摘要和回执。

甲局应用覆盖，乙局留在主包；推进、购买、中断、重启、撤包再恢复。对比全量与增量，再关闭追踪重放。新协议存档必须可恢复，旧格式必须明确拒绝。

## 4. 施工方案

提交必要规则、注册、生成、装配和测试的实际改动清单；撤掉样本后再跑基础集。将意外传播修回责任模块，不在验收脚本补写缺失行为。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0545-engine-baseline|0545]]、[[ai/plan/task-0547-engine-discovery|0547]]、[[ai/plan/task-0560-engine-adoption|0560]]、[[ai/plan/task-0561-engine-semantics|0561]]、[[ai/plan/task-0562-engine-write|0562]]、[[ai/plan/task-0564-engine-settle|0564]]、[[ai/plan/task-0567-engine-resume|0567]]、[[ai/plan/task-0569-engine-duration|0569]]、[[ai/plan/task-0571-engine-trace|0571]]、[[ai/plan/task-0573-engine-invalidate|0573]]、[[ai/plan/task-0574-engine-incremental|0574]]、[[ai/plan/task-0575-engine-schema|0575]]。各子场景随对应实现交付，最终复演使用同一工程。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0600-ui-accept|0600]]。

## 6. 验收标准

全部步骤无需 DOM。坏输入不切局，甲乙互不影响，到期与奖励各一次，移除来源无监听和索引残余。列出仍需共同修改的文件及原因。

主线可执行回归：npm test -- tests/engineering-modularization/engine-vertical --maxWorkers=1 --minWorkers=1。另运行同代 0560 事务、0567 预检与 0571 追踪对照；固定 before-0559 检出没有原草案提到的 tests/engine/core/game-instance.test.ts。

## 7. 工作项

- [ ] 交付双局端到端重放。
- [ ] 实测新增和撤回成本并清除旁路。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

2026-12-15，首条实际产品纵向以「夜间档案室」的 formatVersion 2 JSON 与真实 ZIP 开始。运行入口是产品宿主、正式采用槽、分离的两份 IndexedDB 命名空间、公开命令和报告。节点证据如下。

- 甲局采用 r1/r2/r3 分别生产 10/13/17，共 40 并发一次性 Q 奖励。乙局仍为 10。预热过的地图查询换到当前来源，移址、发行产物和 SVG 可实际回读。旧票据和坏新版本不换局，重新打开仍采用先前的 17，撤回覆盖后回主包的 10。严格采用中只改一个实际正文时解码 1 份，移址加清单变更解码 2 份。
- 两个 Story 入口指向同一结算 Story，一次首奖 +7；另一个作者剧情补 5 印花并触发有时限的增产。两笔价格只扣一次，观察者报错仍返回同一个已提交回执与告警。作者 Trigger 的 +5 流按 15、15、15、10、10 合计 65，保存后余一帧且只过期一次。
- 从真正可启动的地图、行动在保存后继续。行动同输入重试及重开后重放同一回执，输入变更被拒绝。下一步确实发生：行动 1 到 2，费用 1 到 0，随机位置未意外移动。

四项快速回归运行在 Node，无 DOM；fake-indexeddb 使用产品存储的真实异步事务代码，不等同于浏览器完整 UI。首次纵向取证使用当时宿主的进度包裹，最终仍需在 0567 的 4.0.0 正式写入、带类型的活动挂起拒绝/重接、追踪关闭与开启、真实扩展和撤出成本及故障矩阵上复演。
