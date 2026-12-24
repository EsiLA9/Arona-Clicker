# Task 0831 · 背包局部刷新与返回验收

状态：待验收

## 1. 任务目标与范围

让背包的选中项、滚动和数据更新在往返中保持一致。

## 2. 当前实现

沿 workspace/game-page-renderers.ts 的 NextPageRefresh 和现有背包动作刷新调用核查更新范围。

## 3. 目标设计

数量变化只改受影响的格子、计数和详情。列表重新排序时按物品身份找回可见位置，真正更换查询时才重定浏览起点。

## 4. 施工方案

区分局部更新与重新进入。记录同一页面返回所需的筛选和位置，清理已退出页面的绑定。补筛选回退和动作刷新回归，记录商店可复用的实际组件入口。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-inventory/README]]。接续 0830。同一返回栈内恢复即可，不增加跨存档持久化。

## 6. 验收标准

滚到中段使用物品、进入子界面再返回，检查位置和数量。切换主题、离开再开及 Legacy 路径正常，提交本组浏览器证据。

## 7. 工作项

- [x] 让背包的选中项、滚动和数据更新在往返中保持一致。
- [x] 滚到中段使用物品、进入子界面再返回，检查位置和数量。切换主题、离开再开及 Legacy 路径正常，提交本组浏览器证据。

## 8. 施工记录

2026-12-24：固定宿主一次委托点击/输入/change/拖放，网格逐项稳定 key 与事实签名。数量等事实变化只生成变化方格的新 markup，保持原节点及其独立已加载 Pic slot；筛选列表只改必要节点，搜索 DOM/caret 不换，次级展开保留。排序找回首个可见物品的相对位置，真正过滤变化才回顶部。Grid scroll 独立于右栏和左侧筛选；同一游戏身份离开后保留选中项、网格位置、所选详情位置和次级条件展开，世界身份变化不借用旧快照。已知 item/flag 等事件用原合并 dispatcher；资源及时间条件通过既有 1Hz 轻量刷新，不对每个资源事件重建页面。

共享视觉契约 NextPageVisualModel 仅 sources 和已有可选 visualVariantId。已有 NextAreaVisualRuntime 被真正有资源声明的 Next service 复用，包括首挂、刷新、主题、异步 Pic readiness 与退场释放，没有物品专有图片服务或第二次绘制。后续商店可使用 next-item-grid.ts 的艺术格子组件，业务动作由自身页面持有。

真实 Controller 回归：同页选择/消费保持 root 和其它 Pic 行身份、切回真实源后再开网格 scroll211、详情45、独立增强源滚动87、Records原路返回、Legacy可用。8/8 联合通过；真实长列表与视觉过程由浏览器联合证据补齐。当前不宣称逐像素验收。

真实 Chrome159 联合验收完成：1418×902 与1280×720，77个格均104×104px并真实 flex 换行，最大滚动740/1260；实际输入 zzz! 四字符焦点保持，无结果；清除筛选修复 dirty checkbox 的实际 checked，同节点，重新取消仅持有后77格。真实材料点击不可用，正式战术能量饮料2→1、实际信用点161→186，真实确认一次；普通 Tick 保留77/77方格按钮。滚动175→退出→重新进入175，选择和筛选不丢；Legacy→Next count1且scroll175，单HUD根，0异常。过程图 .test-artifacts/game-inventory-{after,retry}-00-wave.png，最终 .test-artifacts/game-inventory-fixed.json 与10帧，前置两尺寸截图 game-inventory-retry-02-all-grid.png 与03-compact-grid.png。另实际 Item Pic和双部位复用原解码专项；总定向12/12，dirty checkbox修补后相关 Controller 3/3复跑，不重复计数。末件归零、过期条件测试为实际Controller自动化，不冒称真实浏览器。共享原生跨屏转场仍使用 NextPlayMotion，同一持久 #app 捕获实际旧、新画面，业务导航先同步确认、真正替换由原生回调单次进行。常规查询、选择、数值及Legacy回退不播全屏。实际 Theme/ItemPic资源验证主要由专项测试覆盖，不假称Base有未声明的图片。
