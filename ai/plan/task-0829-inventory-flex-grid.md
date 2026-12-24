# Task 0829 · 简筛选与可复用物品方格

状态：待验收

## 1. 任务目标与范围

让玩家快速筛选物品并在密集方格里定位目标。

## 2. 当前实现

inventory-workspace.ts 已用 query、typeFilter、rarityFilter、ownedOnly、sortMode 等，utilities/inventory-view.ts 提供视图逻辑。

## 3. 目标设计

左侧常显全部、物品类型与简洁搜索，次级条件和排序收拢，可一键清除。中栏 flex-wrap，方形格固定比例、等间距、末行左齐。图标居中、数量靠角，选中描边与品质色各自清楚。

## 4. 施工方案

沿用已有过滤排序和计数。抽出方格容器及图像、角标、选择态等最小共用部分，事件由页面持有。筛选后优先保留可见选中项，否则按现有首项回退，无结果时清空详情。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-inventory/README]]。接续 0828。不为商店预建通用业务模型。保持鼠标点击与滚动，搜索输入过程中保留焦点和光标。

## 6. 验收标准

用空列表、单行、长列表和两种宽屏验证换行。空结果能重置，连续输入不失焦，长数量和缺图不挤破方格。

## 7. 工作项

- [x] 让玩家快速筛选物品并在密集方格里定位目标。
- [x] 用空列表、单行、长列表和两种宽屏验证换行。空结果能重置，连续输入不失焦，长数量和缺图不挤破方格。

## 8. 施工记录

2026-12-24：沿真实 deriveInventoryRows 过滤、排序、持有量、品质和可用性投影。左栏常显搜索/类型，品质、使用状态、只显示持有与排序等进入可展开次级区；清除筛选后回默认。中栏使用 flex-wrap 等比例 104px（较窄 91px）方格，末行左齐、角标、品质色和选中描边独立。保持自定义排序拖放及详情前后移动；选择可见仍保留，消失后优先首项，无项清空。

新增可复用视觉入口 components/inventory/next-item-grid.ts 的 renderNextItemArt、renderNextItemTile 和 next-item-grid.css；不包含购买、库存、排序或商店业务。真实 ItemDef 的 icon 若为已注册 Pic ID，通过现 Next 图层/加载服务独立部位绘制；无主题定义则直接继承页面色彩，普通符号/缺图用本组件 SVG 回退，不猜测外部资源。

真实 Controller 回归实际无结果/清除、过滤后选中值、搜索输入 caret/节点身份保持及真实注册 Pic slot 不重建，8/8 联合通过。宽屏换行与长数量的实际浏览器视觉证据由本组联合验收。

补修（真实 Chrome 复现）：用户关闭“仅显示持有”后再清除筛选，逻辑值回 true 而原生 checkbox 的 dirty checked property 仍为 false，仅更改 HTML attribute 不够。Next 背包 refresh 在保留现有节点时同步真实 checked 值，不更改通用编辑器 patch。真实 Controller 补测点击 → 过滤无结果 → 清除后逻辑及 Checkbox 均 true，原控件和搜索输入继续使用，专项 3/3 通过。Chrome 最终复验由联合验收记录。