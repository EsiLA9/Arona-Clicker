# Task 0816 · 将通讯录纳入 Play 场景及返回关系

状态：待验收

## 1. 任务目标与范围

让 Area 左上角通讯录按钮打开 Next 三栏，并能回到原区域语境。

## 2. 当前实现

game-page-renderers.ts 的 areaPage.supports 当前排除 workspace 和 conversationVariantId；查 next-play-scene.ts、controller.ts 的选择、准备、绑定和导航快照。

## 3. 目标设计

明确登记 contacts 目标，沿用原导航历史和命令。将受支持的私人会话纳入同一 Play 外壳；不能通过删除所有守卫让编辑器、回放等误入。保留 HUD、三栏和当前世界线，局部切换内容与配色。

## 4. 施工方案

实现进入、未选态、指定学生、返回区域以及跨页恢复。区分返回一般聊天和离开通讯录。区域详情、聚焦设施、右栏强化、滚动和聊天锚点按原入口恢复，失效时回真实可用状态。接入统一动效，未完成主体前仅在测试内开放。

## 5. 依赖与施工边界

依赖 0815。无第二套路由或持久偏好。无法安全支持的会话保留旧页回退及 Next 偏好。

## 6. 验收标准

切换不重复压栈、不误触区域主图、不重置当前 Init。覆盖区域→通讯录→区域、直接指定联系人、失败回滚、Legacy 和切世界线。

## 7. 工作项

- [x] 让 Area 左上角通讯录按钮打开 Next 三栏，并能回到原区域语境。
- [x] 核对第 6 节的可观察结果，记录证据及未覆盖情况。

## 8. 施工记录

- gamePageRenderers 显式登记 contacts 并由实际 contacts workspace 支持，同一 Next Play 外壳保留 HUD/三栏。NextPlayScene 区分 chat/area/contacts、实际 owner、selectedVariantId、channel；真实孤立剧情 isReplay:false 且 owner 匹配才直接采用现有私聊 Flow，真正重读和不匹配/无 owner 的孤立 channel 继续 Legacy。
- WorkspaceLocation 仅追加实际区域/强化焦点及明确 Area 返回、通讯录来源。角色工具退出恢复原通讯录返回信息，离开通讯录恢复原 AreaHero/Spot、右栏强化标签和原导航，正式 StorySpace 重新激活源 owner。位置失效按当前有效目标收敛。沿 0806 同一点击波切换 Area↔contacts，换学生只局部反馈。
- 实际 GameInstance 集成测试中：空态进入/返回、两位学生选中、角色工具 Legacy 往返、原设施和强化标签恢复、普通聊天唯一 Send 均通过；同 Next 对象及左名单按钮存续。Chrome 空态、设施源、实际招募后列表、白子选择前后 5 个持久节点同一对象已实测。
