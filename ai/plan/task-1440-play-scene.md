# Task 1440 · U03-01 一张主图的用途解析与裁切

状态：待验收

## 1. 任务目标与范围

放一张图即可得到合适的 Hero、内页和预览，只为例外用途补图。Spot 背景、流背景及图片自动生成不在本轮。

## 2. 当前实现

源码核对基线 02cb2d7a。src/data-services/contracts/world.ts 的 Area.coverPicId 是封面引用。src/ui/components/world/next-area-model.ts 先按揭示状态和 resolveEntityPresentation 取有效实体主题，交 next-visual-layers.ts 的 buildNextVisualStacks。next-area-page.ts 按 part 挂载。AreaInnerHero 是内页称呼，当前没有同名独立图片字段。

| 实际消费位置 | 现有来源（从左至右） |
| --- | --- |
| 左上 AreaHero，area-cover | left.panel → global → coverPicId |
| 内页 AreaInnerHero，area-panorama | centerPanel.area.main → left.panel → global → coverPicId |
| 目的地区域小图 area-icon | 目标区域的第一栈 area-cover |
| 地图目标详情 map-target-cover | next-area-map-detail.ts 取目标区域的 area-panorama；仅符合揭示、单一移动功能和当前世界线条件的目标 |
| 商店、抽卡封面 | next-shop-page.ts、next-gacha-page.ts 各自优先级走到区域兜底时取第一栈，不直接读内页 |

这里的 global 是有效实体主题的全局图层。resolveStack 选首个声明视觉栈的宿主，非逐图拼接。单纯角色色不占栈；纯色、渐变也可以占栈。只有 source 为 none 才尝试 coverPicId，默认 cover、居中。显式清空、透明度为零、全禁用与未配置有别。坏引用或解码失败不能据此推断会继续找下一张。内页另有 CSS 渐变遮罩，核对实际取图不能只看亮度。

## 3. 目标设计

保留 coverPicId 为唯一通用主图。新增可选用途 art.areaHero、art.areaInnerHero，各自仅支持沿用、指定 Pic、明确关闭。无需额外创建图片实体或 View。先校验目标可见性，再分别取该用途最高有效声明；未写该用途沿用下层，所有层未写时才用上表的原始栈。两个原始栈先独立求出，禁止把已覆盖的左栏回填到内页。关闭该用途时停止回退，保留布局、文字与必要对比遮罩。恢复继承即删除本地值。焦点可选，归一化且默认居中。

目的地图标跟随目标 Area 的封面，地图目标预览跟随目标 Area 的内页，商店和抽卡仅在原本走到区域兜底时跟随封面。不要带入出发地的临时效果，也不改地图节点主图、地图画布、头像或 Spot 图标。纯改色不重选图。非法资源发布前报错，运行时失效显示安全占位并记录来源，不透出未揭示内容。

## 4. 施工方案

统一到现有 Pic 解析与引用保护，复用同一资源按容器裁切。缺图诊断并安全回退，异步完成时核对当前用途和实例。旧包已明确的图片位置优先保真。

## 5. 依赖与施工边界

依赖 1432、1434。保留主题自身底纹，不生成多份位图。 共同裁定见 [[ai/initiatives/play-scene/README|U03]]。

关闭是该用途的终止结果，须穿透旧栈和消费端，不能被空图层判断重新兜底。地图目标独立按目标身份、揭示与世界线取图。测试出发地和目标用不同图片、目标关闭及未揭示时无泄露、无旧图闪回。

## 6. 验收标准

宽图、竖图、透明图和失效引用逐项验证。只换 Hero 不改内页；明确关闭与恢复继承不同；旧地点慢图迟到不能覆盖新地点；主图改 ID 和删除保护生效。

### 最小对照组

在 tests/ui/workspace/next-area-visual.test.ts 及地图详情入口验证。P 为 coverPicId，G、L、C 为旧 global、left.panel、centerPanel.area.main 的不同图，H、I 为新用途覆盖。按「封面 / 内页」断言实际 part、Pic 来源及最终渲染。

| 输入 | 结果 |
| --- | --- |
| 仅 P | P / P |
| P + G | G / G |
| P + G + L | L / L |
| P + G + L + C | L / C |
| P + L + H | H / L |
| P + L + I | L / I |
| P + H + I | H / I |
| P + 仅关闭内页 | P / 无图 |

另测纯色占栈、旧空栈、删除本地覆盖、未揭示、跨区慢加载与纯换色。维持已有同实体颜色与图片协同提交、超时和失效回调保护。没有新用途字段的旧包不得静默改写。

## 7. 工作项

- [ ] 统一到现有 Pic 解析与引用保护，复用同一资源按容器裁切。
- [ ] 只换 Hero 不改内页；明确关闭与恢复继承不同；旧地点慢图迟到不能覆盖新地点；主图改 ID 和删除保护生效。
- [ ] 记录改动入口、验证证据、未验项和下一步。

## 8. 施工记录

buildNextVisualStacks 统一解析已揭示 Area 的用途覆盖，关闭携带 cleared；原栈回退路径和既有图片 readiness 保留。原有区域 model/visual 回归通过；新增目的地图例/用途覆盖用例待补。

本阶段 7 个相关测试文件 59 项通过；此前 Schema/作者格式 2 文件 9 项通过，组件输入与局部挂载 3 文件 47 项通过。待后续补齐工作项与联验，未代替负责人验收。

- 后续专项复验：真实 GameInstance Area 模型 8 种主图/旧宿主/独立新用途/明确关闭组合均通过（P/G/L/C/H/I），另验证目的地图标与封面一致、明确关闭内页、焦点。NEO 与游戏共享 projectNextVisualStacks，直接展示作者版本来源，而非凭旧字段猜测。地图目标完整异步实机矩阵仍待补验。
