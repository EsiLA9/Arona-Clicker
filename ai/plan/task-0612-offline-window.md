# Task 0612 · 记录每个 InitRun 的有效离线区间

状态：待验收

## 1. 任务目标与范围

所有已开始、允许生产的世界离开后都能独立累计时间。

归属 [世界轮次、资源经济与离线结算](../initiatives/world-economy/README.md) · 首批可施工。设计基线 `d63479d3`，以前置任务落地后的真实入口为准。

## 2. 当前实现

当前 planOffline 从正式启动时钟判断资格；一个活动时钟描述不了多条停放轮次。

- [src/arona-clicker/runtime/restore-plan.ts](../../src/arona-clicker/runtime/restore-plan.ts)
- [src/arona-clicker/runtime/current-save-codec.ts](../../src/arona-clicker/runtime/current-save-codec.ts)
- [src/arona-clicker/contracts/runtime/save-checkpoint.ts](../../src/arona-clicker/contracts/runtime/save-checkpoint.ts)
- [src/arona-clicker/runtime/runtime.ts](../../src/arona-clicker/runtime/runtime.ts)
- [src/arona-clicker/services/world/init-service.ts](../../src/arona-clicker/services/world/init-service.ts)

## 3. 目标设计

为每轮保存资格、离开时点、结算截止、亚 tick 余量及策略依据。上限只留可注入的可选策略接口，不写死 8 小时或 5 秒门槛，不增加设置页。区间统一取已确认末端至本次固定时点。

计划阶段禁止触发生产，合法区间以轮次为单位互不排斥。客户端关闭不能覆盖已在停放的其他轮起点。暂停恢复不得把暂停时段算入离线。

离线算法和数值反例见 [结算约定](../initiatives/world-economy/settlement.md)。

## 4. 施工方案

抽出可测试时钟和区间规划。只在切换成功时停放，暂停、Area、编辑器借用、正常读同档不能误开新区间。先实现计划与编码，待正式提交接通再启用发放。

先把下述最小情形落到对应调用方的行为测试，再改正式入口和消费者。替换旧职责时一并处理声明、夹具与现行文档，不为已撤销的协议保留兼容路径。

## 5. 依赖与施工边界

可先准备样本与失败用例。正式交付依赖 [[ai/plan/task-0611-run-retire|0611 分开停放、返回与彻底重启]]。直接供 [[ai/plan/task-0613-offline-compress|0613 默认用一次压缩计算结算 N ticks]] 使用。

A–E。统一管理玩家归属，定义、世界身份与来源修订各司其职。普通点击、支付、成长、解锁即可形成循环，不做供应链、负产出扣料、托管名额、转生倍率。离线用单次压缩，不复演休眠期间的完整玩法。详见 [结算约定](../initiatives/world-economy/settlement.md)。

## 6. 验收标准

用假时钟验证 A→B→C、关闭客户端、回退和重复同刻，短段余量相加无丢失；启用测试上限时多余时间不可下次再领。非法或溢出时间不污染档案。

从下列相关套件开始，补齐本任务新增行为。既有测试通过只能证明原先覆盖的部分。

```sh
npm test -- tests/engineering-modularization/engine-0567-checkpoint.test.ts tests/engineering-modularization/engine-0567-product-checkpoint.test.ts
```

## 7. 工作项

- [x] 定义时间、资格与上限接口。
- [x] 持久化每轮停放及余量。
- [x] 记录「记录每个 InitRun 的有效离线区间」的实际入口、对照结果、失败处理和未覆盖项。

## 8. 施工记录

- 保存版本切到 `5.0.0`，不迁移或覆盖旧档。每轮检查点单独保存窗口，严格匹配档案／Init／worldProgressId、来源依据、进度版本和毫秒边界。正式运行中存档只新增活动轮采样，其他停放轮不重置；显式暂停不补算原轮停着的时间，但之后成功离开从该离开时刻开始计算。
- 从宿主的 `changeOwnedWorld` 调用旧游戏的 `openActiveOfflineWindow`，采样只读；正式运行中存档复用同一 GameInstance 钩子。作者、换区和普通读档不制造新离线窗口。世界线顶栏可读预览，活动轮有显式停放，初始选择或只查看都不创建轮次。
- 回到世界及冷开只关活动窗口并把已过时长放入 `eligibleMs`，保持已确认截止及余量；没有消费计划，也没有到账、回放帧、额外 CAS 写入。原 boot advance 路径删除；`planOfflineWindow` 提供固定时点、可选裁剪策略及原子确认后的候选端点／余量，给 0613–0614 继续接。非选中轮不被关窗。
- 红灯：三轮假时钟在基线真实进入 A→B→C 并正式写 IndexedDB 后，A 的 per-world 离线字段缺失。新增验证含 400ms+700ms 得 1 tick/100ms，90s 测试裁剪至 60s 后同刻不可再领，默认不裁剪、倒退不回拨、非法时间/越范围/错绑身份拒绝，以及冷开、暂停、普通读档、退役未结算轮。
- 云端原生 Chromium 131：生产构建真实 `/game`，正式 IndexedDB 保存/读取与暂停冷开，鼠标点击顶栏查看（轮次不变）、取消重开（不变）、停放（原 ID）、确认退役及再次进入（新 ID），无未捕获异常。命令：`npm run build` 后运行 `ARONA_TEST_CHROME=<Chromium> node scripts/check-browser-adoption.mjs`。Windows/Android 与用户体验验收未执行。
- 文档校验仍报告未随历史测试迁入的旧测试路径；与 0607 基线比较无新增，修正本次改到的会话计时页旧测试链接。
- 范围外：采样实际生产速率、收益入账、与正式头的原子提交和最终玩家回执；真实收益不得在本任务宣称交付。
