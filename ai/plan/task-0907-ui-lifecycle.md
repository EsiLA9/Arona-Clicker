# Task 0907 · 应用启停、订阅与失效管理

状态：待验收

## 1. 任务目标与范围

让切换实例时旧会话的所有订阅与延迟工作都能安全结束。

## 2. 当前实现

controller-core、controller-events 和 UIController.start/destroy 涉及订阅、重置、延迟回调与宿主交接。

主责索引 0907 共 3 条。基准路径样本 `src/ui/controller/controller-core.ts`、`src/ui/controller/controller-events.ts`。关联验证样本 `tests/ui/controller/ui-host-lifetime.test.ts`。

## 3. 目标设计

应用会话持有启停和释放，领域订阅按功能注册，事件接收方只拿所需能力。重复释放不污染下一代实例。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。按游戏、剧情、资源、编辑器等分组接管事件。核对微任务失效、异常清理和同通道运行校验。保留事务观察期间的限制。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/ui-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0906，只以本项实际消费的既有成果为前置。保留 0879–0887 的挂载、资源、滚动与刷新行为。外层负责安排时机，内层拥有具体操作。不能通过传回整份 Controller 完成拆分。

## 6. 验收标准

重建、销毁后迟到事件、重复绑定和局部订阅失败均有测试。核对 ui-host-lifetime，没有多次消费或残留更新。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 按游戏、剧情、资源、编辑器等分组接管事件。
- [x] 重建、销毁后迟到事件、重复绑定和局部订阅失败均有测试。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

- UIController 仍拥有玩家 UI 状态及所借用的 Runtime 能力。新增 UiSessionLifetime 只持有一次挂载阶段、AbortController、刷新计时器、唯一事件解绑和 bootstrap 释放栈；Controller 构造正常装配后沿原 bindEvents/mount/destroy 入口转接。重入绑定、重复 mount、重复释放均拒绝；构造早期附件、挂载失败可清理。不转移 author lease、驱动暂停/恢复或持久化写入权限。销毁仍先使页面和更新代际失效，再停止计时器与事件、逆序释放启动资源，最后清理作者、选择器、浮层与根节点；某个释放失败继续其余处理。
- 新增 UiEventSubscriptions 明确拥有观察 generation ，注册到一半失败时逆序清理，已排入微任务的回调核对 retired 状态。controller-events.ts 原顺序不变，按 Story 生命周期、已提交 fact/resource 广播、主题/角色等表现、Talklet 注册分组；同 replay channel/runId 校验保留，普通无 channel 事件不读取孤立回放状态。后者修复前一组遗留的 host-owned-portals 测试中正常非 replay 观察意外要求 storyReplay 的问题，不放宽实际 replay 校验。controller-core.ts 仍为读模型刷新及入口委托，不另建订阅所有者；事件域具体刷新函数仍用既有 Controller 宿主接口，后组继续分治。
- 改前 baseline ui-host-lifetime 16/16 与 development-datapack-loader 5/5。新增真实局部观察注册失败→回滚→重绑定及早期构造附件抛错→同 root 新宿主挂载场景。改后 `node node_modules/vitest/vitest.mjs run tests/ui/controller/ui-host-lifetime.test.ts tests/ui/startup/player-startup.test.ts tests/ui/startup/development-datapack-loader.test.ts tests/ui/interaction/host-owned-portals.test.ts --maxWorkers=1 --silent --reporter=dot` 4 文件 35 项通过，包含 observer/observeAny 局部失败、晚到事件、重复绑定、正式关闭顺序、作者会话保留/停止、并发挂载、失败重试。仍待组末全量验证及负责人体验验收。
