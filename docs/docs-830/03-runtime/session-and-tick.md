# docs-830/03-runtime/session-and-tick — 会话与 Tick

本文回答：游戏开始后，自动推进由谁调度，每个 Tick 做什么。

## 会话调度

`SessionService` 只管理在线帧计时器。开始会话后按 `TICK_INTERVAL_MS` 调用注入的 `GameInstance.tick()`；停止会话清除计时器，不开启离线区间。手动 `tick()` 和开发命令的 `advance()` 属于在线帧逻辑，不是离线补算入口。

正式宿主成功离开一轮时，以已确认的旧轮和固定时间采样并停放；如果是客户端关闭，以该轮最后一次正式运行中存档为证据，不依赖退出回调。普通换区、编辑器临时借用、暂停和读同档不算离开；冷开暂停档也不新增时间。其他停放轮保留原本的起点。离线按现实毫秒和该轮 tick 基准计算，短段保留余量，不设默认门槛或上限。时钟倒退不回拨一个已经证明的端点。

`planOfflineWindow` 只返回带有所有者、冻结来源、截止和余量的候选，不执行生产和逐帧事件，也不会消费存档窗口。正式冷开选中轮和回线使用同一路候选：余额增量、统计和截止由正式槽一起确认，再发布世界。离线不计算间隙中的在线时间、不复演 Tick；保存的回执只供查看，窗口失效时仍不发给同名替代资源。

## 单次 Tick

```text
SessionService → GameInstance.tick() → TickSystem
  → 推进帧数、计算资源产出、提交资源变化、发布 Tick / 产出事件
```

`TickSystem` 通过 `GameNumSystem` 计算资源产出，并经状态写入接口提交变化。Tick 完成后发布帧事件；`SessionService` 随后同步效果引擎状态并刷新事件队列。其他业务命令也可能在 Tick 之外改变状态。

`GameInstance.tick()` 在 `TickSystem` 之后还会应用活动 Affector、同步 EffectEngine 状态、复检被阻断的学生对话，并记录统计帧。可见性由相关事件增量更新，不会每帧全量重算。因此 Tick 是一组明确的周期性工作入口，事件响应仍由各自订阅者完成。

### 一帧的先后顺序

1. `TickSystem` 先增加 `totalFrames`；对每个注册资源向 GameNum 请求产出。
2. 正产出经状态写入口提交，并发出 `spotProduced`；循环结束后发出携带帧号的 `tick`。产出按资源聚合，结果中的 `spotId` 为空字符串，并非逐 Spot 分条结算。
3. 回到 `GameInstance.tick()`，应用活动 Affector、同步 EffectEngine、重查被阻断的学生对话并记录统计帧。
4. 由自动会话驱动时，定时器回调在 `doTick()` 返回后再同步 EffectEngine 并 flush。手动调用 `GameInstance.tick()` 本身并不包含这一层会话回调。

事件的普通派发是同步的；只有在 EventBus 正在 flush 时再次发出的事件才排入队列，具体语义见 [[event-effects-triggers]]。因此不要把“发布事件”和“每次都等待 Tick 结束才处理”视作等价。

Story 的 typing、thinking、通知间隔和横幅由 `StoryPlaybackCoordinator` 的独立时钟唤醒，与一秒生产 Tick 分开。`GameInstance.stop()/start()` 暂停和恢复剩余表现时间；读档和 Init 恢复也沿此路径继续，不使用离线收益补算跳过表现或替玩家确认。正文送达与 Operation 自动交接不要求 UI 存在，查询或重建 DOM 不推进 Story。执行/表现的状态边界见 [[story-and-effects]]。

关键源码：`src/engine/runtime/session-service.ts`、`src/engine/system/tick-system.ts`、`src/arona-clicker/runtime/runtime-game-instance.ts`。相关测试见 `tests/engineering-modularization/init-run-offline-window.test.ts`。

继续阅读：[[state-and-events]]、[[read-model-and-ui]]。
