# Task 0843 · 地图返回与视口稳定验收

状态：待验收

## 1. 任务目标与范围

验证地图往返、局部变化和资源切换的稳定性。

## 2. 当前实现

AreaMapController 的 beforeRender、refresh、apply、close 与 release 配合现有地图会话和返回路径。

## 3. 目标设计

同一地图会话保留有效镜头、选择和左栏位置。地图变更沿用原规则，新会话不继承错误目标。成功移动与取消预览采用各自的返回行为。

## 4. 施工方案

检查刷新边界和销毁，补一次选中后状态更新及离开再进入回归。比较相同场景的 Next 与 Legacy，记录沿用的地图宿主和未动的绘制范围。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-area-map/README]]。接续 0842。尊重原地图关闭后的重置策略，不新增持久化或改图数据。

## 6. 验收标准

拖动缩放后点选、切主题、更新左栏、返回再开。确认镜头无意外复位，返回原 Area/Spot 正确，旧视口无残留事件，交付浏览器证据。

## 7. 工作项

- [x] 验证地图往返、局部变化和资源切换的稳定性。
- [x] 拖动缩放后点选、切主题、更新左栏、返回再开。确认镜头无意外复位，返回原 Area/Spot 正确，旧视口无残留事件，交付浏览器证据。

## 8. 施工记录

AreaMapController 保持唯一 session 和 SVG camera 绑定，关闭时释放旧 camera、观察资源与 session，并从 returnTo 恢复相同 Area/Spot、原区域上一级位置。移动成功回游戏时不会继承旧地点 Spot。重开地图按旧策略创建新 session 与 fit 镜头，不新增存档或缓存。Next 使用现有视觉挂载模型与局部资源提交；Legacy 未接管部分仍由原框架处理。普通数值、目标详情和镜头调整均不创建另一地图宿主。

专项证据：.test-artifacts/game-area-map-after.json 与13幅01–12实际 Chrome截图，独立验证 native wheel/drag、目标切换、resize/tick/palette、source return、fresh reopen、Legacy同地图、真实travel；补充最终目标 art 短照 game-area-map-target-art-only。自动化 next-area-page-integration.test.ts + area-map-pack.test.ts、TypeScript 检查；原作者 Demo portal 已进入 B，未收藏 B 的后继门户按正式命令拒绝并能安全返回。真实 Chrome 验收使用 Base 地图；跨图 A→B、显式未收藏来源拒绝后回退由独立实际 GameInstance/Demo 测试核对。更深跨图链路未在 Chrome 中逐项验证。未改 Gameplay B、地图结构或作者数据。

联合真实验证（2026-12-24）：Chrome 159，1418×902、1280×720。正式 Base 夏莱主厅进入区域详情，聚焦信用点制造机后点击「校园地图」。唯一原 SVG 1000×700，四个真实节点，无图数据改动。实际鼠标滚轮一次 +120，scale 1.583333→1.322511，与原公式一致；实际拖动移动镜头 x=120/y=207.5→162.564/202.801。选择资料室→天台→当前主厅（动作禁用），右栏实际目标变化，左仍为主厅，无镜头/DOM 换代；窗口尺寸变化、自然 tick、配色实验室实际蓝→黄→蓝，原 SVG、镜头、选择均保持。退出回到源 Area 与精确 base:spot:credit_printer；重开是新 session（area-map-2）且原始 fit、未选。Legacy 实际同图与同样拖动/滚轮成功，再切 Next 实际前往资料室，正式所在地 schale_main→schale_library，旧地图和监听释放。完整脚本 exit0、零未处理异常。`.test-artifacts/game-area-map-after.json` 与13张快照。最终小修用已有几何占位层（Base 资料室无作者实图），不伪造资源；去掉左 Hero 重复返回，HUD/原工具仍可关闭。再次实际 Chrome 仅跑同图选择，`game-area-map-target-art-only.json` exit0；`game-area-map-target-art-only-03-library-target-art.png` 目视几何正常，343.5×150 SVG 与 banner 一致。没有改现役地图图形或命令规则；Demo 中未收藏的 explicit 地图不能作为后继门户来源，保持既有 sourceAllowed 条件，不修改领域。
