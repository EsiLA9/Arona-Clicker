# Task 0576 · 引擎纵向验收与扩展成本

状态：待验收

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

- [x] 交付双局端到端重放。
- [x] 实测数据新增和隔离源码实验的增加、撤回成本。
- [x] 记录实际改动、退出入口、回归证据与未验范围。
- [ ] 收束准确列明的未演练故障和内存/所有权矩阵；不以专项替稿。

## 8. 施工记录

2026-12-15，首条实际产品纵向以「夜间档案室」的 formatVersion 2 JSON 与真实 ZIP 开始。运行入口是产品宿主、正式采用槽、分离的两份 IndexedDB 命名空间、公开命令和报告。节点证据如下。

- 甲局采用 r1/r2/r3 分别生产 10/13/17，共 40 并发一次性 Q 奖励。乙局仍为 10。预热过的地图查询换到当前来源，移址、发行产物和 SVG 可实际回读。旧票据和坏新版本不换局，重新打开仍采用先前的 17，撤回覆盖后回主包的 10。严格采用中只改一个实际正文时解码 1 份，移址加清单变更解码 2 份。
- 两个 Story 入口指向同一结算 Story，一次首奖 +7；另一个作者剧情补 5 印花并触发有时限的增产。两笔价格只扣一次，观察者报错仍返回同一个已提交回执与告警。作者 Trigger 的 +5 流按 15、15、15、10、10 合计 65，保存后余一帧且只过期一次。
- 从真正可启动的地图、行动在保存后继续。行动同输入重试及重开后重放同一回执，输入变更被拒绝。下一步确实发生：行动 1 到 2，费用 1 到 0，随机位置未意外移动。

四项快速回归运行在 Node，无 DOM；fake-indexeddb 使用产品存储的真实异步事务代码，不等同于浏览器完整 UI。后续纵向已改用 0567 的 4.0.0 正式槽，证实活动挂起拒绝/重接、追踪开关同结果、真实扩展及撤出。验收矩阵保留未覆盖的组合故障与浏览器长期所有权观测，不以专项替代。

### 正式 4.0.0 与扩展退出证据

[[ai/initiatives/engine-pipeline/engine-vertical-evidence|夜间档案室证据矩阵]] 逐项列 V00–V11、H01–H10、P1–P5 与复演入口，分别记组合线、同责任专项和未验证条件。正式接线的运行语义已经可复验：工作 17 / 保存发行 13 / 应用 10 同存；连续一局在 V 挂起期间到 65，恢复同一活动回执与独立终奖、覆盖后到 82、撤覆盖后到 92。未领终奖的源不能撤，拒绝不切局；能恢复的活动按源证明重接。关闭和开启真实追踪均不改变两次资源写和第 2 帧一次性 Q，且跟踪中是实际作者文件路径/修订与对应结算事实。

受控源码扩展只更改 6 个手写源文件（+27/-3），当前生成结构新增两个节点。在隔离副本沿实际 ZIP、结构、强引用、Story 结算、规则故障及追踪执行，不把普通的 X≥30 当成“跨线”。只禁用包不派奖也不补历史；再移出源、重新生成和正式重放，证明旧实验声明拒绝、基础结果如旧、源差分为空。补丁仅出现在验收材料中，不作为生产兼容代码。未证明占用所有者和长时间的浏览器内存；退出码、证据范围和实际样本组成以矩阵为准。

### 外部复审修订的候选验收

候选已对原反例建立可保存的修前失败证据、现行入口修后验证，以及同实例和跨实例的晚到写保护。切换已增原生 IndexedDB 四格：真实写事务 abort / complete 与首次回查正常 / 中止组合；另测进度槽操作号读回、禁止重复保存以及独立连接重开。受控丢失应答不等于 OS 崩溃。真实 Chromium 的地图控件、正式存档重开、试玩隔离和旧档保留分别验收，不以单元测试冒充界面。

入库现行测试可用干净副本和断言逐项对账。386 个本地额外套件、七组旧新对照及其完整附件未随正文提供，仍未能核销；不会把缺失资产当退役，不恢复旧接口来做绿灯。X1 的 Linux 真实链接与中断已测试，Windows 默认临时目录、同目录大小写别名与真实 junction 要在 Windows 独立验收；未被 Linux 代签。整体仍待负责人决定，不推送、不合入。集中记录见 [[ai/initiatives/engine-pipeline/review-revision-checkpoint]]、[[ai/initiatives/engine-pipeline/regression-assets]]。

### 第二轮复审：联合回证边界

见 [[ai/initiatives/engine-pipeline/story-start-second-review|T2 第二轮复审]]。本轮实测待发公平巡检和不可被忙闲或诊断解除的权限，并以实际作者两文件应用后双向旅行补合法正控。收集、执行和源树绑定继续适用。H2/H3 历史原件与 Windows 真 junction 尚未获能完成验收的输入；不以新组合测试数量或设备不同的直接运行代签，候选不直接合入 main。

### 前端阶段入口复验（Windows）

沿用 [[ai/plan/task-0565-engine-story|0565]] 的精确 Windows 定向 32/32 与隔离独立原件 6/6；不改引擎。局部证据不等于 0576 全部通过。Windows 默认 TEMP 的前次独立报告保留，真 junction 夹具创建权限问题与导出器行为分列，X1 等可实际建 junction 的受控环境回验。历史原件到位，前端重点 103 与其它历史归属由 [[ai/plan/task-0577-ui-fixtures|0577]] 继续记录。
