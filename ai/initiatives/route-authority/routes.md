# 0968–0972 · 页面身份与入口盘点

校对 18f6450e 后的 UI 真实路径（产品原始值 b037535d）。`workspaceNavigation.current` 是目标声明；准备期间 `NavigationCommit.current` 保持源的已提交身份，投影显式使用候选字段，宿主核对实际挂载记录。仅尚无路由记录的历史输入在 `resolveAppRoute` 转一次；旧 service/业务工作区不能反推覆盖已声明目标。

| 当前目标 | 实际进入与返回 | 本地身份与会话 | 允许写返回记录 |
| --- | --- | --- | --- |
| game | navigateToService / Area 返回 / 实例采用 | 当前正式 run；三栏、聊天面板、选人等投影 | reset 根 / 成功回跳 |
| area | bindAreaActions / Next Spot 点击；returnFromAreaWorkspace | areaId；设施与强化焦点留在页内 | enter / 回跳，地点无效时 game |
| area-map | AreaMapController.open/openCollected；关闭/进 Spot | sessionId 与地图观察、视口、目标预览 | enter / 接纳后关闭源；地图内部 switch 不入全局历史 |
| contacts | openContactsWorkspace；角色详情返回 | contacts 页身份；selectedVariantId 与 conversationVariantId 分别保留 | enter/replace；选择学生不新增历史 |
| character | openCharacterWorkspace / 详情返回 | variantId；同页换角色 replace | 单层来源 |
| story | openStoryWorkspace / 正式演出或重读完成 | story 页、目录/选项局部焦点；正式或隔离剧情 run 区分 | enter/replace、回放按原业务来源 |
| shop | openSpotShopModal / disposeWorkspace | spotId:shopId；唯一 ShopSession 及正式交易回执 | enter、显式离开；系统设置临时挂起保留篮 |
| gacha | openNextGacha / returnFromNextGacha | sessionId；卡池、反馈、正式抽取结果 | 单次来源；选池不写历史；不适用 Legacy 按既有显式退出返回 |
| map-entry | enterMapEntry / returnFromMapEntry | mapId＋Spot 功能绑定 | enter / map run 与准备互换 replace |
| map | map start/resume / returnMapToEntry, returnFromMapWorkspace | runId；正式 MapRun 持久、临时流与手势按页面生命 | replace / return |
| operation | openOperationWorkspace / disposeWorkspace | runId；正式 Operation 结算与回合，临时焦点 | enter/replace / return |
| service:inventory | HUD、独立入口；NextServiceTrail back/Legacy 服务导航 | 物品选择/筛选/滚动留页 | 临时服务 source；专属玩法到背包显式离开 |
| service:settings | HUD；子区选择留在本页 | 设置类别和详情 | 有界去重记录，返回成功才消费 |
| service:saves | 设置/选择器导航；读档 | 保存命令由 Runtime 正式裁定 | 同实例返回、新实例 reset，失败保留 |
| service:datapack | 设置或作者工具外部入口 | 包配置加载/确认；编辑器内部工具独立 | 服务来源；工作台内工具由 EditorWorkbench 掌握 |
| service:records | HUD；统计筛选 | 记录局部投影 | 服务来源 |
| story-editor/world-editor | enterEditorRoute / EditorWorkbench.switchView / 退出 | 项目、实体、文档实例及作者版本；内部 tab 与历史 | 只在进入/退出应用或同应用工具身份 replace，不叠加全局历史 |
| selector | renderInitSelect/renderGlobalEnhancementSelect、Overview | 实际挂载 SelectorMountIdentity，不是伪装 service；选择/缓冲页身份 | 临时服务保存 selector 语义来源；正式进入世界线 reset |

写点集中：workspace-navigation.ts 的 enter/replace/return 与 restoreNextReturnSource/restoreClosedWorkspace；area-map-controller 的地图返回（只保存来源定位）；editor-return 以运行实例 owner 验证；controller 的页面装配仍负责构造候选和声明目标，0973–0991 按页面迁出。NextPageHost 不拥有第二份路由解释，NavigationCommit 验证 owner/目标/挂载记录后才释放源与消费通知。NextServiceTrail 保留此前只在 mount 确认后消费的去重来源，禁止统一成所有页的历史栈。

返回中的 workspace.returnContext 仍供页面 scroll key、动画来源及重读保存使用；从导航 returnTo 取同一引用，无法唯一还原的旧来源保留业务安全落点而非从 service 或 workspace 猜解。未接管项仍按后续任务迁出。

