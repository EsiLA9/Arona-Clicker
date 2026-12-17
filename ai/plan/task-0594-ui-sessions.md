# Task 0594 · 会话恢复、冲突与表现补放

状态：待验收

## 1. 任务目标与范围

明确区分继续、刷新、重试与补看。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0540|审查 0540]]。

## 2. 当前实现

剧情结束、地图商店和行动确认均可能收到旧输入或已提交结果，按钮状态无法证明提交事实。

- `src/ui/controller/controller-actions-story.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/controller/controller-actions-operation.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/controller/controller-events.ts`，直接引用见 `src/ui/controller/controller.ts`

## 3. 目标设计

命令绑定会话、步骤和输入。重复回执只恢复显示，旧版异输入提示刷新当前步骤。剧情已完成时只补表现，地图与行动分别显示当前可做选择。

读档失败区分可挂起和整局拒绝。给出缺失来源、能否继续和返回位置。定义恢复后重新检查，禁止擅自把玩家导向同名活动。

## 4. 施工方案

按 0565–0567 的结果接线，删除失败自动重发、恢复时再次领奖和将最新结果当新成功的路径。表现仍由各玩法自己实现。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0565-engine-story|0565]]、[[ai/plan/task-0567-engine-resume|0567]]、[[ai/plan/task-0579-ui-dispatch|0579]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0600-ui-accept|0600]]。

## 6. 验收标准

双击、过期命令、切页返回、缺活动恢复、剧情通知失败重开各验证一次。检查余额、奖励、随机步及实际焦点。

定向回归从 `npm test -- tests/ui/workspace/operation-workspace.test.ts tests/ui/gameplay-b/gameplay-b-map-workspace.test.ts tests/ui/story/story-ending-navigation.test.ts` 开始。

## 7. 工作项

- [x] 核对剧情操作绑定，将行动继续从启动入口分开。
- [x] 保持正式读档，与挂载界面通知生命周期分离。
- [x] 记录实际改动、回归证据与未验范围。

## 8. 施工记录

剧情发送与选项监听器持有渲染时的世界、界面、owner/replay、run 和已显示 token。带 token 的继续按钮不得在旧 run 结束后落入空闲启动；无 token 的空闲入口只能在仍属同一空闲上下文时触发。表现读取沿用独立的 replay 命令。行动设施的继续键只打开精确当前 run 并保留显式重新开始入口；真实聚焦的继续键把焦点交给行动工作区返回控制。原本的引擎读取已按预期 runId 校验，因此这项是收紧 UI 调用边界，不把理论风险当成另一个生产事故。

保存与正式读取共用宿主的持久化入口；点击等待中只受理一次。界面代际变更后，已经开始的正式读档不回滚，也不向旧界面发布 toast 或跳转。读取自身合法更换引擎实例，不以引擎实例变化否定本次成功。

定向：两份挂载测试共 20 项；引擎剧情结算/继续、0567 恢复及地图/行动步重试共 7 文件 22 项，均按 2 GiB 单 worker。正式恢复待挂起和回滚规则继续由 0567 所有；读档直接使用此次正式恢复的方式/原因投影区分恢复成功但活动保留暂停和拒绝，普通提示不输出内部 ID；本切片不改地图商店，也不把已有引擎测试当成新的浏览器联合验收。

- Chromium 真点击的第二个反例：正在运行的 r2 存档读回后切换运行绑定并准确返回 game，但焦点落到 BODY。已确认且仍属于当前宿主的读档，在刷出游戏页后仅当原焦点已离场才聚焦本宿主的游戏按钮；拒绝、迟到和用户已持有其他焦点不抢焦。
