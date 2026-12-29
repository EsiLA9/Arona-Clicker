# AreaMap 渲染增强与世界星图合流

**当前状态：1075～1085 已施工并自测，等待负责人手工体验。** 先看 [[ai/initiatives/area-map-atlas/acceptance|真实验证与手工路径]]。下文保留裁定和迁移前记录。

接续 [[ai/initiatives/neo-area-map/README|1069–1074]]。同一二维画布服务普通游戏地图、NEO 和真实世界星图。星图使用固定装饰组合，Selector 继续拥有资格、强化购买、详情、确认和跨图历史。以实际切换调用方、清退独立绘图和三端验收为完成条件。

## 空间与装饰

| 对象 | 归属与行为 |
| --- | --- |
| 画布 | 统一二维位置、镜头和命中。旧图坐标仅迁入数据包时换算，运行直接读二维落点。普通地图无斜面模式。 |
| 背景 | 可选固定或随动底图、正交或菱形网格。页面主题仍由 NEXT 管理。切换网格不会移动节点。 |
| 节点 | position 是固定地面落点。appearance.elevation 为有符号画布距离，默认 0。主体纵坐标等于落点纵坐标减高程。旧星图每级 38 单位。 |
| 装饰 | 脚印留在地面，立柱连接主体。阴影偏移只调整阴影。图标、环、标签、角标、命中跟随主体。地面边与主体边分别取锚点。 |

例如落点 (120,100) 的节点从高程 0 调至 38，主体上移至 (120,62)，脚印留在原地。关闭阴影不改变高度。普通和星图式节点可在一张图中混排。

## 星座由当前图内的入口节点提供

1. **授权**　节点挂载实体通过有效的 graphCapability Affector 提供目标图及落点。沿用 getActiveGraphCapabilitySources 和 graphTargetsForEntity 的来源校验。节点配置不能创造权限，普通 openMap 不自动获得星座。
2. **展示**　入口可选开启 constellation，提供相对入口主体的二维偏移、正倍率和连接线开关。缺省关闭。只在唯一有效目标或显式匹配的图与落点上展示。多目标不猜选，跳转列表仍完整。配置跟随本图内节点，不能随同一实体扩散至其他图。
3. **映射**　把目标落点对齐入口主体加偏移，其他可见节点围绕该点等比缩小。只画简化节点和内部边，不递归、不命中、不取得焦点、不执行解锁或跳转。委托原入口完成操作并重新校验授权。目标不可见或最后一个来源失效即移除对应缩影。
4. **方向**　新增星座在当前图预览目标子图。原有 graphPortal 在进入子图后按历史展示来源图，作为独立兼容行为。两者共享简化绘制，不共享开关、偏移或授权。无需 Group、独立星座实体、父图字段或新 Affector 类型。

真实样例取全能基建，目标 base:graph:foundation，落点 init:base:init:millennium。普通 AreaMap 包开放静态背景和节点装饰，星座参数声明在统一节点的 appearance 中，运行按入口有效授权展示。NEO 继续只读，不借用玩家授权执行行为。

## 数据统一裁定

沿用 areaMaps 及 AreaMapDef、AreaMapNodeDef、AreaMapEdgeDef。地图 type 取 area 或 atlas，缺省兼容 area。共用一份声明、注册表、引用索引、NEO 文档与画布。地图类型限制业务操作，装饰可混排。Gameplay-B 的 maps 仍归 FieldTripMapDef。节点按地图 ID 与局部节点 ID 定位，关联实体与节点身份分开。

静态根图和子图随包分发。Selector 从同一注册表派生可见性、五态、授权、购买与历史。允许只读视图，不允许另存可编辑的星图定义。扩展包新增可见实体无显式位置时沿用动态补位能力。旧布局可调整，保留身份、目标与行为。

## 施工顺序

截至 d52e5486，普通图高程、网格、缩影原语和 NEO 已有检查点。复跑 8 文件 75 项及 check:schema 通过，仅覆盖现有能力。1074 独立验收仍待处理。1075–1079 的模型阻塞解除，保留已勾项目与历史记录，只补余项。依赖以下表为准。

| 阶段 | 任务 | 交付 |
| --- | --- | --- |
| 基线 | [[ai/plan/task-1075-area-map-atlas-baseline\|1075]] | 补齐实际星图与扩展实体清单 |
| 契约与内容 | [[ai/plan/task-1083-atlas-map-contract\|1083]] → [[ai/plan/task-1084-atlas-map-content\|1084]] | 统一声明、Base 根图与子图，校验和内容同步落地 |
| 画布余项 | [[ai/plan/task-1076-area-map-atlas-camera\|1076]] → [[ai/plan/task-1077-area-map-atlas-background\|1077]]、[[ai/plan/task-1078-area-map-atlas-nodes\|1078]] | 基线后可与数据迁移并行，沿用已有原语 |
| 作者与服务 | [[ai/plan/task-1079-area-map-atlas-authoring\|1079]] → [[ai/plan/task-1085-atlas-map-neo\|1085]] | 数据和画布就绪后贯通入口配置、NEO 和类型隔离 |
| 真实切换 | [[ai/plan/task-1080-area-map-atlas-selector\|1080]] → [[ai/plan/task-1081-area-map-atlas-transition\|1081]] | 消费统一注册表，移除旧声明和绘图 |
| 联合验收 | [[ai/plan/task-1082-area-map-atlas-acceptance\|1082]] | 从包内修改追踪至真实三端，检查旧路径退出 |

## 共用边界

以 renderAreaMapCanvas、reconcileAreaMapCanvas 和镜头绑定为接入点。画布只消费展示值与局部键，禁止引入玩家、Selector 或编辑器业务依赖。首绘与增量共享部件，主题和选择更新保留 SVG。不得另建 GraphDef、复制旧星图 SVG 或以预设名绕回旧实现。
