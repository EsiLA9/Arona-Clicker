# Task 0849 · 星图往返对齐与背景验收

状态：待验收

## 1. 任务目标与范围

交付星图到概览再到游戏的双向对齐与资源切换证据。

## 2. 当前实现

以 0845 共用 HUD 和 0847 概览为对象，结合已落地的页面过渡验证方式，重点排查原型曾出现的左右工具漂移。

## 3. 目标设计

同一视口、浏览器缩放和字体下，以游戏 HUD 为基准。比较左钮中心、标题左边与基线、右组最右按钮外沿及共同按钮中心。对应坐标差目标不超过 1 CSS px，不比较标题总宽或工具组总宽。

## 4. 施工方案

至少两种宽屏尺寸分组记录实际坐标差。按钮取边界框，文字用同字体基线探针或叠图核实。保存稳定帧和正反向过渡中间帧，检查双影、先偏后归、提示胶囊和菜单错位。若偏移，修复共用布局并复测。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-atlas/README]]。接续 0848。额外检查不同标题长度、可用工具数、卡片滚动和默认背景切换。不能以单张终态图或只比容器高度代替。

## 6. 验收标准

提供游戏 → 星图 → 概览 → 游戏及概览取消、星图返回的对照记录。左右均通过，背景无旧图闪回，图面操作和 Legacy 无回退，列出 6.2 交给负责人复看的路径。

## 7. 工作项

- [x] 交付星图到概览再到游戏的双向对齐与资源切换证据。
- [x] 提供游戏 → 星图 → 概览 → 游戏及概览取消、星图返回的对照记录。左右均通过，背景无旧图闪回，图面操作和 Legacy 无回退，列出 6.2 交给负责人复看的路径。

## 8. 施工记录

已增补 lobby-selector-mount 的 Next 实际 UIController 回归：查看与退出概览不改变 activeInit，原 SVG 元素保持，只有确认后进入。npx tsc --noEmit 通过；四组定向回归（lobby-selector-mount、next-selector-paint、selector-theme、global-enhancement-select）16/16 通过。独立实际 Chrome 1418×902、1280×720 往返 HUD 位置、指针、背景、中间帧待本批联合记录。

专项类型与回归：TypeScript 通过，四组共 16/16 通过。真实浏览器联合验收由 0849 统一补证。

最终联合验收：真实 Chrome 159、隔离 /game，1418×902 和1280×720，两轮报告分别 `.test-artifacts/game-atlas-after.json`（原始实证，含背景完整原始样式）/`game-atlas-after-summary.json`（资源长串摘要与散列，约64KB）和 `.test-artifacts/game-atlas-contacts-return.json`（终版真文字 span 基线与 Contact 返回），两脚本均 exit0，无未处理异常。全流程20张截图，终版补证8张。首次实际购买免费 Office，查看期间 activeInit 为空，明确确认进入游戏；真正星图轮滚拖动、概览取消保留原 SVG/镜头 `translate(35.664… 27.518…) scale(.871099…)`；目标 Theme Showcase 解锁/查看只切默认主题背景不启动，当前旧轮次不变；原生正反单 root 硬边圆波在250ms实拍（clip 705.592px、起点47,35，无可见 HUD 双影）；真实停放与返回同一 worldProgressId，Legacy 原选择器往返。

终版真实坐标（CSS px，h1 内实际文字 span 基线探针）：

| 视口 | 左钮中心 x/y | 标题 x / 基线 | 右组外沿 | 原地共同工具 y | 各项最大差 |
| --- | --- | --- | --- | --- | --- |
| 1418×902 | 47.890625 / 35 | 84.859375 / 33.625 | 1394.609375 | 27 | 0 |
| 1280×720 | 45.609375 / 35 | 82.578125 / 33.703125 | 1258.890625 | 27 | 0 |

游戏、星图、概览、返回 Contacts 的6组终版全部精确同坐标，宽屏共同主题/菜单中心1326.9375/1374.609375，右侧背包1279.265625；原长程的8个对照（含菜单与返回）也最大0，首轮探针位于标题容器而非内部文字，本终版明确修正为直接真实 span，避免误把空行当文字基线。实际菜单 hover 胶囊与展开无漂移。右背景资源由已有 Next 资源准备管理，无旧 target 泄漏。图面只换外围布局与视觉色，不改算法。

手工路径：`/game` → Next 偏好 → 游戏左上圆形世界星图按钮 → 选中世界线卡 →「查看世界线」→ 独立概览；只有「开始一轮」/「返回原轮次」才正式进入。概览左上返回图，星图左上返回原游戏来源；Contacts 恢复实际原 route。参考实际长程 `.test-artifacts/game-atlas-after-wide-05-atlas.png`、`wide-06-overview.png`、`wide-08-other-overview.png`、`wide-04-game-atlas-mid.png`、`wide-09-atlas-game-mid.png` 与 `compact-06-overview.png`；终版 `.test-artifacts/game-atlas-contacts-return-wide-04-contacts-return.png` 与 compact 同名。真实往返 Contacts 样本为 roster 空态，选中学生与滚动恢复由实际 Controller Hoshino 4/4测试提供，不伪称 browser 已选角色。四组专项16/16、最终 Contacts 4/4，TypeScript 通过，架构边界及 Task manager check 均通过。危险重开取消、刻意注入进入失败和深层子图未在真实 Chrome 重跑，原正式机制不改。未动 prototypes、编辑器、Gameplay B 或用户正式存档。


### 视觉精修补证

负责人追加的视觉精修：Next 星图与概览共用 HUD 的左右两翼保持既有按钮、标题及工具组定位，中间露出原背景，圆角斜边约 45°；不改变导航、工具命令与图面几何。星图删除下方重复统计行，比例控件改为紧凑滑轨和 SVG 复位，右侧详情与折叠按钮共同垂直居中、插图和标题合为卡片头。概览改为单一正式信息面板，左侧展示原信息与原轮次操作，右侧保留场景背景，不拼接额外 Hover 数据或虚构图片；Legacy 保持原有表示。

独立真实 Chrome 复验 `ARONA_ATLAS_STAGE=visual-polish`，1418×902、1280×720：HUD 各项最大位置差均 0px，文字基线分别 33.625/33.703125；透明 HUD 中部命中实际 selector page，旧图谱统计行不再展示。实际鼠标滚轮、拖动改变镜头（scale≈.8711）、滑轨选择至 1.3、复位准确回到 `translate(0 0) scale(1)`，详情折叠/展开保持原镜头及 HUD。报告 `.test-artifacts/game-atlas-visual-polish.json`，7 张真实截图（`game-atlas-visual-polish-wide-03-atlas.png`、`wide-04-overview.png`、`wide-02-collapsed.png`、`compact-03-atlas.png`、`compact-04-overview.png` 等）。实际浏览器退出码 0、无未捕获异常，目视确认布局。TypeScript 通过，四组专项回归 16/16 通过。原型、编辑器、Gameplay B 和后续任务均未改。
