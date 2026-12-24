# Task 0880 · 按通道与运行实例校验剧情事件

状态：待验收

## 1. 任务目标与范围

防止隔离通道换运行后，旧移动、清屏或迟到输入改变新演出。

## 2. 当前实现

controller/controller-events.ts 的 storyContextMoved 先比 replayId 就写入 context 和 owner 并导航，storyRunEnded 还会比 runId。src/arona-clicker/services/story/story-service.ts 的移动通知可携带 runId。workspace/story-presentation-session.ts 已校验显示会话。现状是检查不一致，尚未证明线上存在串线。

## 3. 目标设计

沿已有会话解析规则校验事件所属通道和运行实例。区分建立新运行的触发事件、延续事件、结束事件及无运行身份的普通展示通知。合法的同通道换运行可以接管，已失效的事件不能改场景、滚动、横幅或历史。

## 4. 施工方案

先查事件契约与发出顺序，重点覆盖 startingReplay 暂存回放、微任务激活、同通道替换和结束后清理。对写 context、改 owner、清理文本、激活与导航的路径在产生副作用前核实归属。异步交付时复核。缺 runId 的原生普通通知按其已有语义处理，不能一律拒收或转给主聊天。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-pipeline-consolidation/README]]。接续 0879。与 controller-actions-story.ts 已有令牌校验协作。不得借 UI 修改剧情调度、演出历史写入规则、收益或存档。保留正式独立演出和真正重读的区别。

## 6. 验收标准

在真实事件订阅路径构造同通道 A → B 后投递 A 的移动、清理、结束和输入，断言 B 的内容、位置、命令次数不变。再证明 B 的正常移动、无通道普通通知及首次重读可用。覆盖 next-story-input-ownership 与 next-play-scene。

## 7. 工作项

- [x] 列明各类事件归属与缺省字段语义
- [x] 改接同步写入和延迟回调
- [x] 补旧运行拒绝与正常事件正向回归

## 8. 施工记录

隔离通道：触发必须与引擎当前 run 一致才接管；移动、文本和清理需同时匹配挂载通道及引擎 run；结束仅接受当前画面的 run，允许引擎刚释放，不可关闭继任者。无 replayId 的普通聊天仍使用原有语义。微任务和 startingReplay 暂存回送会再次检查。真实卡片建立的隔离通道上换 A→B，旧移动/清理/结束/触发均不影响 B；B 移动、普通提示和一次性输入保持可用。next-story-input-ownership、next-play-scene、next-play-motion 共 14/14 通过。

补验：合法结束先清除此 run 的临时文本，再解除通道；聊天投影用已读到的当前快照核对 run，不重复读取整份聊天，也不把旧通知送到普通聊天。
