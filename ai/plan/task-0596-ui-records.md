# Task 0596 · 记录页高频更新与可见行成本

状态：待验收

## 1. 任务目标与范围

一个事实变化只更新真正受影响的区域。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0539|审查 0539]]。

## 2. 当前实现

施工前，绑定的领域事件私自排微任务；挂载后的 1 秒轻量刷新定时器也直接读取记录。两次同步 Tick 走事件时已经合并，但与同一波内的显式刷新会重复读取，暂停时定时器也会投影不可变化的记录。原补丁只能更新已存在的行。

- `src/ui/controller/controller-core.ts`，直接引用见 `src/ui/controller/controller-events.ts`
- `src/ui/controller/controller-events.ts`，直接引用见 `src/ui/controller/controller.ts`

## 3. 目标设计

按宿主、栏目和事实版本统计调度、模型重建、行查询、节点修改。只在相同输入和同一可见目标下合并，结构变化先于行补丁。

离页停止投影，返回按最新状态补一次。若影响集合明确按键更新；全量计算更廉价时保留简单算法。同步命令要求即时可见时不能等待下一帧。

## 4. 施工方案

测量确认重复后迁入 0579，撤掉重复排队与重复刷新；未发现重复则保留现状并提交可复现反例。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0579-ui-dispatch|0579]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0598-ui-profile|0598]]。

## 6. 验收标准

同帧连续事件、同步提交插队、离页微任务、再次进入分别核对执行与写入次数。未变行节点稳定，最新状态不丢。

定向回归使用 `npm test -- tests/engineering-modularization/records-update-wave.test.ts tests/ui/controller/ui-update-dispatcher.test.ts tests/ui/controller/ui-host-lifetime.test.ts tests/engineering-modularization/commerce-receipt-feedback.test.ts --maxWorkers=1`。

## 7. 工作项

- [x] 定位实际重复成本。
- [x] 验证合并边界和可见行身份。
- [x] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

- 设置 → 图鉴与统计仍用原读模型，不另建缓存和定时器。影响进度、完成或可见/排序的事件请求同一个有表面代次的 dispatcher 区域。显式同步刷新先入队再冲刷，消费同域尚未执行的请求；普通一秒轻量计时只做非记录的原项目。当前页面不存在时不订阅独立 Records 监听、不读取成就投影；旧代次事件被丢弃，返回从当前事实渲染。
- 同形状更新仅比较挂载行的四类可变文字，不改相同文本、不重解析模板。组/行/进度段形状、作者标题或 Area/Init 展示名变化时，使用同一表现函数和稳定键更新记录区，不重建服务外壳。可存续焦点仍属原可见挂载。
- 原实装负例：正牌运行时 Tick 连发与显式同步刷新共两次查询；Happy DOM 下即使值相同也会替换文本节点。Chromium 131 在真实“旧档案路线”附加包，上下游同一夹具读取计数：停止后的 1150 ms 为 1→0；两次同步 Tick 加显式刷新为 2→1；离开后 0→0，返回可见最新进度；实际进入北侧档案间后，旧实现缺新成就，候选补充新分组并保留旧行。比较了原生焦点、文本选择、所见滚动和键节点，未见异常。挂载回归另覆盖旧表面微任务、离开/再进、新表面后续事件和同值无改。
- 合并单位为同一已提交同步事件波、目标及表面代次；不承诺隔开多个浏览器任务但碰巧落同一物理帧的独立操作只投影一次，不以 totalFrames 作为业务事实；多千行浏览器规模仍归 0598。
