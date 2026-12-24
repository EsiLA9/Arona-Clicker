# Task 0874 · Area 独立演出与场景聊天流

状态：待验收

## 1. 任务目标与范围

让玩家在独立 Area 场景里看到正确对话并能继续演出。

## 2. 当前实现

components/world/next-area-page.ts 的 renderChatContent 直接使用 state.chatEntries、chatTexts 与 getSendState()。controller-events.ts 的 routeToStoryContext 将区域场景导向 game。

## 3. 目标设计

左侧与背景按有效演出地点展示，保留正式 HUD。中栏使用该通道的消息、文本、发送状态、开幕横幅和确认层，右侧沿用当前有效操作。明确区分演出地点和实际游戏所在地。

## 4. 施工方案

对照经典演出聊天绑定及 Next 通讯录的 getReplaySendState，接通通道标识、增量追加、历史回填、滚动和主题。首屏和局部刷新同源。按现有前台规则处理设施、地图、普通 Click 与剧情推进，再开放对应 Area/game 分流。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-story-presentation/README]]。接续 0873。演出场景不额外触发实际旅行。不得为显示区域而修改玩家实际位置、把独立内容拼入主流或自行暂停 Tick。

## 6. 验收标准

正式独立和重读各走区域开场、推进、离开。对照实际区域与演出地点不同的样本，验证背景、文字、发送状态、位置和退出后原聊天历史。不得出现第一帧主流或经典壳。

## 7. 工作项

- [x] 让玩家在独立 Area 场景里看到正确对话并能继续演出。
- [x] 正式独立和重读各走区域开场、推进、离开。对照实际区域与演出地点不同的样本，验证背景、文字、发送状态、位置和退出后原聊天历史。不得出现第一帧主流或经典壳。

## 8. 施工记录

AreaHero 保留正常 Next 外壳和原聊天流，独立演出读取实际通道消息、文本、确认层与推进动作。演出地点只作显示语境，实际位置/区域设施/地图命令仍不变；演出期间不提供误用普通设施或 Click 的入口。场景身份含通道、运行代次与演出地点。真实 Base 羁绊卡片进入正式隔离区域演出及实际已完成剧情的区域重读均通过（story-replay-confirmation.test.ts、.test-artifacts/story-next-0873-75-first.log）。同通道虚拟地点变化由0873矩阵验证，其他跨界演出由0878联合浏览器确认。

最终实际场景专项 story-replay-confirmation.test.ts 10/10（.test-artifacts/story-next-virtual-area-final.log）：真实 GameInstance 的玩家实际位置与重读演出资料室不同，接受后 Next 区域标识为资料室，普通探索入口不出现，刷新仍为资料室，退出回目录且实际位置未改变。真实 Chrome 联合证据 .test-artifacts/game-story-final.json，白子正式子演出结束后依正文提示手动回到通讯录，继续同一父运行。父子各结算一次；真重读不增加记录。
