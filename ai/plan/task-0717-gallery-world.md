# Task 0717 · Gallery 数据包、IAS 与剧情入口联查

状态：待验收

## 1. 任务目标与范围

让作者能从包配置追到材料，从世界找到区域、地点和关联剧情。明确区分归属、默认开放与剧情发生条件。

[立项与分组](../initiatives/gallery-workspaces/README.md) · [实例片段](../initiatives/gallery-workspaces/fixtures.json) · [打开样册](../initiatives/authoring-components/gallery/index.html)。下文 Gallery 路径相对 ai/initiatives/authoring-components/gallery，契约相对 src/data-services/contracts。

## 2. 当前实现

catalog-sample.js 的 places 用地点名称与标签辅助试走，catalog.js 的 atPlace 与 inspectorFor 消费这些样本。world.ts 的 AreaDef.initId、SpotDef.areaId 表达归属，defaultAreas、defaultSpots 是另一组字段。area-map.ts 的节点动作可引用区域。story-entry.ts、story-directory.ts、passive-pool.ts 分别声明入口、编排位置与抽取成员。

## 3. 目标设计

- 数据包按包列出装备配置、角色持久化、好感配置和扩展值。中栏用现有字段、枚举与数字控件展示 gearConfig.expItems、roster、chatRead、maxLevel 和 festival/seats，右栏允许跳转材料。配置单例不显示新增与删除。扩展路径只作展示分组。
- IAS 用 Init → Area → Spot 排列，导航图从 navigationMapId 和独立资源位置都能打开。中栏显示名称、描述和默认列表，右栏分开显示上级、相邻区、地点功能、招募与反向引用。第一仓库隶属千禧但不默认开放。切换默认成员不可移动树节点。导航图展示节点与边摘要，attemptAreaTravel 可跳区域，局部节点不冒充 Area。
- 剧情保持人工编排。将 prepare.storyId 对到现有 start，availableInits 限定适用世界，placement 仅作目录位置。旧 directoryId 与 hierarchyString 互斥。activation.kind 区分 active、random、affection。池 children 按来源指向池或被动入口，循环或主动入口拒绝并保留原列表。目录收录不自动产生抽取。
- 试走中“设备”命中是情境推导，和直接 ID 引用分区展示。切换世界按稳定键定位，禁止同名天台互相替代。

## 4. 施工方案

先装配包单例和 IAS 关系，再将现有 places 的显示路径映射到对应地点，保留试走与历史。默认列表只提供本级子项，确认才回填，取消恢复。沿用 StoryEntry 专用表单和原目录的混排、额外收录、进度与反查。

## 5. 依赖与施工边界

依赖 0716。跨到 0718 的目标可先使用通用实例。保留区域导航图，不制作地图画布、包管理器或真实解锁逻辑。 保持离线、内存编辑与样册视觉语言。产品源码、实际包、引擎与 Gameplay B（MapRun、Operation）均不接入。

## 6. 验收标准

从配置打开零件并返回。勾选第一仓库再撤销，归属不变。导航图和目录打开同一个千禧。Kivotos-R 和千禧 IF 的天台各归各位。通过设备池打开借用旧机，再尝试回指上级池，确认拒绝且原成员未丢失。

用本地浏览器操作并记录入口、结果与未验项。登记和文档分别运行 npm run task -- check、npm run check:docs，检查 git diff --check。项目测试统一经 npm test。

## 7. 工作项

- [x] 接入配置和世界归属
- [x] 贯通导航、剧情与地点关系
- [x] 验证跨世界隔离和池循环拒绝

## 8. 施工记录

接手 cf2c2a8d。配置和 IAS 共用暂存表单，按直接子项修改默认列表。接口位于 workspace-fields.js。地点按原始样例路径映射到本世界的 Spot，显示时使用当前名称。StoryEntry 的适用范围限制试走，抽取池拒绝主动入口与循环。仅模拟会话内交互。

Edge 直接打开 Gallery。装备经验应用并跳零件返回、千禧默认地点的取消和应用、重置、校园导航图回访、第一仓库试走、设备池候选排除上级及主动入口、入口回访地点、两个世界的天台隔离均通过。负责人体验待验收。
