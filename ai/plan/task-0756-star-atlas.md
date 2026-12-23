# Task 0756 · 星图全景、子图与节点详情

状态：待验收

## 1. 任务目标与范围

[经典三栏聊天流与世界线星图](../initiatives/game-playable-ui/README.md) · 让玩家从构图读出有哪些世界、它们与全局强化如何相连、自己正在哪里。

## 2. 当前实现

src/ui/components/navigation/selector-graph.ts 的 SELECTOR_GRAPH_DEFINITIONS 已含三枚 Init、两枚全局强化和四条边。projectPlane、selectorGraphLinkPath、renderSelectorWorkbenchContent 与 src/ui/navigation/selector-page.ts 的 SelectorPage 分别提供成图和选择参照。 本系列前序能力以实际交付为准。

## 3. 目标设计

按总案的节点表画一张可拖移、可缩放的全幅轴测星图。左上返回游戏与路径，左下比例尺、缩放和归位。右侧浮动详情显示节点名称、摘要、停留地点、状态和唯一主动作。世界节点像浅蓝浮岛带校徽，强化为小菱形，子图入口为双环。当前、预览、未开放分开编码，当前环不能跟随预览跑。

## 4. 施工方案

在独立页内用 SVG 画层次分明的细网格、折线与节点。滚轮围绕指针缩放，拖过节点松开不误选。右侧预留可用图面，标签不被详情盖住。进子图记住父图相机和选择，返回恢复。先接通预览、取消、子图和模拟解锁，实际换线交 0756。

## 5. 依赖与施工边界

接 0753，可与中栏细化分别验收。星图允许暂时替换三栏；不要把它塞在左栏或改成世界列表。 独立原型采用明亮蓝白、现代扁平装饰，常规游玩保持左中右三栏。沿用轻量样例，正式 /game 与玩法 B 不动。

## 6. 验收标准

仓库根 npm run dev，访问 /prototypes/afterclass/index.html。在两档宽屏各从游戏进入，放大、平移、选节点、查看锁定条件、进入子图、返回、取消。镜头与选择可复原，预览期间原线未停放。留全景和选中态两张截图。

## 7. 工作项

- [x] 单独验收可探索的星图
- [x] 验证中断、取消或返回时的体验
- [x] 记录实机观察、尚未验证项与待裁定问题

## 8. 施工记录

Chrome 实测主图预览取消、进入另一线、解锁联络簿、进入子图和返回上层。

独立版 prototypes/afterclass/AronaClicker.html。原型测试使用 npm test -- --config prototypes/afterclass/vitest.config.ts。负责人体验待验收，正式 /game 未改。
