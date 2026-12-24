# Next Play 组件、动作与转场边界

基线：`2f3caa4c`。真实隔离 Chrome 159，1418×902、DPR1，从 /game 选择夏莱办公室、推进初始剧情后切 Next。基线证据 `.test-artifacts/game-motion-before.json/.log` 和同前缀 16 张 PNG。图鉴及未迁移页面是单独挂载，不强行跨旧版做波。

| 实际部位 | 当前拥有者、来源 | 更新 / 存续 | 调查结论及任务 |
| --- | --- | --- | --- |
| 页根、HUD、三栏 | controller 的 NextGamePageScope；gamePageRegistry / NextPlayScene；game-page-theme 的 page paint；固定 CSS | 同 run owner 的 Area/chat/focus 复用外壳，出世/图鉴/Legacy 释放 | 0805–0808 从刷新 business DOM 前保留旧的绘制，不能只接较晚的 visual.before |
| 左 Hero、地点列表 | NextAreaModel 的正式 current Area、reachable；left.panel 图片、局部角色色 | 当前地点改变时更新实体，普通资源 Tick 不换 | 真实 [data-area] 走唯一 travelToArea；旅行方向是统一圆心的波；点击 Hero 是本区局部切换 |
| 中栏 | renderChatContent 经典流 / Area panorama / Spot focus；area-detail scroll key | 切内容时保留栏外壳，Flow 按真实 owner 恢复；中间主图原位更新 | 不复制聊天、Click 或旧命令。局部入场只对新详情，不用整场波；0809–0814 改目录和详情 |
| 右侧设施 | buildNextAreaModel / renderFacilityRow、正式 Spot 查询 / data-upgrade；card 图层 | keyed 行、数字原位更新，资源组独立 | 右侧卡头点击进入详情，无完整 Hover；当前 center 旧 mini-card Hover 才暴露等级/实产/升级等，移入可停留正文（0812–0813） |
| 右侧强化 | [data-next-legacy-tool=enh] 进入 Legacy game/rightTab=enh | 当前回退须重新挂载旧 UI；回设施仍 Next | 旧 tooltip-enhancement 真实显示费用、倍率、作用范围。0810–0811 常驻 tab、查看与购买分开 |
| HUD 提示与真实浮层 | bindNextGameHud；Controller 管 portal owner、opener、当前地点 | HUD 仅短提示，Portal 按所属实体绘制/退出 | 保留短名称、既有命令与 gate；转场层无命中、焦点或额外音效 |
| 通讯录 | [data-workspace-navigation=contacts] → Legacy contacts，原 workspaceNavigation / StorySpace | 回区域路由；聊天 owner 不得串人 | 0815–0820 共享 Play 外壳及正式 Flow，pink 身份作为局部视觉，不造模拟消息 |

基线操作证据：01-chat、04-area、05-facility、07-travel-library、08-travel-main、09-palette-preview、11-records、12-enhancement-legacy、13-enhancement-hover、15-contacts-legacy、16-contacts-return。02 HUD 短提示正常；03 无设施长 hover；06 旧详情长 hover。聊天、Area、设施、两次旅行、换肤时真实 root 相同；图鉴与 Legacy 不是同一挂载。基线旅行仅 toast-in，主图和设施没有连贯转场。真实图片层有 0802 的多层合成证据。

## 实施选择

原型 ripple.ts 为 ViewTransition 包裹完整点击并维护捕获、排队及可能重放。正式 Controller 的旅行及业务命令在点击事件内直接提交，后续同步定向刷新及返回回执；把全部命令移入异步 ViewTransition 会改变这条调用链。采用同步视觉捕获方式：在已确认 scene 改变、任何业务 DOM 改写前捕获旧画面中明确可涂色和绘制的部位；按正式模型更新真 DOM 及所有命令、资源；根据真正变化的场景和已有视觉提交，复制必要的纯绘制部位，统一客户端点击坐标从一点揭示。不要复制交互 DOM，不让动画管理命令或动画结束后改写业务状态。页根、栏壳及常驻节点原地存续；按局部内容切换选用短反馈，普通数字、聊天进度、迟到图片及没有可信点击源的更新直接显示。资源准备仍由 NextAreaVisualRuntime 独立管理，未来新实体和场景对接到同一边界即可。
