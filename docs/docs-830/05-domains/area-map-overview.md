# Area Map：世界区域导航地图

> 当前相关回归见 `tests/data/area-map/area-map-pack.test.ts`。文中带提交号的测试为历史用例，可用 `git show 提交号:路径` 查阅原始断言。

Area Map 为世界中的 Area 提供可浏览的地图。地图引用区域，但不拥有区域、不保存玩家位置，也不会因绘图连线创造路线。地图、节点的信息、动作许可和实际旅行分别由内容规则与领域服务判断。

[[world-and-spots]] 介绍 Init、Area 和 Spot；旅行规则见 [[area-travel-and-transit]]，公开视图与 UI 会话见 [[area-map-projection-and-session]]。Gameplay B 的 MapRun 是独立玩法，见 [[maps-and-operations]]。

## 画布与落点

普通地图、世界星图和 NEO 共用二维画布及节点主图、装饰几何。可选的 `background.picId` 引用图片，`mode` 默认固定于视口（`fixed`），也可以随世界移动（`world`）。`grid` 支持关闭（默认）、正交（`orthogonal`）和菱形（`diamond`），`spacing` 为正数，默认 64。网格不参与坐标变换。

`position` 是固定地面落点。主体、标签和点击区域的纵坐标为落点纵坐标减去 `appearance.elevation`，缺省高程为零，但仅当 elevation 字段存在时才启用高程模式。开启写入显式 0，按需添加 elevationDecoration（仅投影、仅支撑线或两者）；0 高程可留投影，零长度支撑线不画。关闭则清除高程与其装饰，不影响主体阴影。

appearance.art 指定一张注册 Pic 或一个基础形状（圆、方、菱、三角、星）。未指定为圆。size 是主图自身边长；compensateScale 独立决定视觉缩放补偿。可选主体阴影、底板、外圈顺序固定，缺省不画。底板扩展距离、外圈间距和线宽各自独立；系统命中、选中、焦点、状态角标和标签不依赖作者装饰。节点主图保存合法但失效的 Pic 引用，临时画圆并报告诊断，图像恢复后重新显示。连线的 `ground: true` 在主体连线下增加地面虚线，不改变通行条件。

内置千禧年学院区域图以研究楼、自助食堂、服务器机房展示高程 96、0、−84。NEO 显示声明边，运行端仍按可见性和真实通路筛选。

## 打开与收录

`AreaDef.navigationMapId` 是当前位置推荐地图的可选入口。玩家只能通过 Area 入口、当前地图中的 `openMap` 节点或已收录地图册打开地图；每次命令都会检查目标存在性、当前 `openCondition` 与公开信息，并在成功后创建或切换 UI 会话。打开和切换不会移动玩家。

`AreaMapDef.collection` 控制成功开图后的收录：省略或 `onOpen` 时才自动收录，`explicit` 地图只能由受校验的地图授予效果收录。地图册按当前 Init 的 `collectedAreaMapIds` 顺序展示；定义暂缺时记录会保留，界面显示为不可用条目。查看 Registry、查询旅行或失败开图都不会收录地图。

```text
AreaDef.navigationMapId → AreaMapDef → 当前图的只读投影 → UI 会话
                              ↓ 成功开图时按 collection 收录
已收录地图册 ────────────→ 快速切图，不改变 currentAreaId
                                                       ↓ 用户确认前往
                                          InitService 重新预检并旅行
```

一张地图可由多个 Area 共用；`openMap` 也能指向其他地图并形成循环或自引用。查询只投影当前请求的地图，不递归展开关联图。

## 信息与动作字段

Area、AreaMap 和本地 Node 通过 `reveal` 声明四个独立信息面：`existence`（存在）、`name`（身份）、`utility`（用途）、`condition`（方法）。省略某一面表示公开；`condition` 规则在当前条件满足后记入 Save 级信息进度；`explicit` 规则只允许受校验的 Story / Effect 明确授予。知识和能力分开：Area 使用 `enterCondition`，地图使用 `openCondition`，节点各项功能使用 `condition`；门槛按当前状态重新评估，不会因曾经满足而永久开放。实际到访时，`onVisitReveal` 记录指定信息面，省略时记录 Area 的存在和身份。

| 数据 | 作用 |
| --- | --- |
| `id`、`name`、`description` | 地图身份和展示文字；地图 ID 格式为 `mod:area-map:name`。 |
| `reveal` | 地图四个信息面的公开、条件记忆或显式授权规则。 |
| `openCondition` | 当前地图浏览门槛；不限制来自该图的旅行能力，也不删除已收录记录。 |
| `collection` | `onOpen` 成功开图时收录；`explicit` 由效果收录。 |
| `nodes` | 节点 ID 在本图唯一，完整身份为 mapId + nodeId；有限逻辑坐标只影响布局。 |
| 节点 `reveal` / 功能 `condition` | 分别控制节点信息和每项功能的当前许可。 |
| 节点 `functionalities` | 有序内联列表，节点内局部 ID 唯一。区域图支持前往 Area、打开地图；星图支持选择世界线、全局强化。没有功能仍可查看节点。旅行动作可声明 `travelMode: 'route' \| 'mapDirect'`。 |
| `edges` | 纯空间关系；两端各唯一旅行目标时沿用真实通路推导的方向。多功能或信息节点保留声明线，不授予通行权。 |

`mapDirect` 只有在来源地图已由当前 Init 收录、节点存在信息已知、节点动作当前许可且目标 Area 存在信息已知时提供直达路线。目的地仍须属于当前 Init，并通过 `enterCondition` 与剧情移动门槛。直达不生成物理邻接，也不把目的地扩展成普通路线的中转点；`route` 继续使用真实邻接、已访问通路与交通网络。

以下片段展示一个节点直达目标；它不是完整 Datapack：

```ts
{
  id: 'demo:area-map:building',
  name: '大楼',
  collection: 'onOpen',
  nodes: [
    { id: 'hall', position: { x: 0, y: 0 },
      functionalities: [{ id: 'main', kind: 'attemptAreaTravel', areaId: 'demo:area:hall', travelMode: 'mapDirect' }] },
    { id: 'notes', position: { x: 200, y: 0 }, name: '公告' },
  ],
  edges: [],
}
```

`notes` 未声明动作，只供查看；图中有节点不代表该地点可旅行，候选线也不会建立领域通路。

## 内容装载与作者入口

`validateAreaMapShapes()` 检查完整类型的地图 / 区域 ID、非空地图名、同图节点 ID 唯一、有限坐标、允许的动作字段和候选线端点。最终内容集合验证地图入口、地图节点目标与其他 Pic 引用。仅节点主图允许合法缺失引用及仅供该用途的缺失图片字节，临时圆形不改变运行语义。跨包前向引用在合并后统一检查。

现行 NEO 地图作者文档提供 AreaMap 的画布、节点检查器及结构化编辑，变更写入所选精确包记录的作者工作文件，并遵守当前来源、文件修订和历史只读护栏。作者编辑不收录地图、不改变玩家揭示或移动进度；正式采用时才按候选内容校验和装载。源码入口为 `src/ui/workspace/neo-area-map.ts`、`neo-area-map-inspector.ts`、`area-map-controller.ts`，通用作者提交见 [[runtime-editor-and-project-checks]]。

默认内容在 `base-datapack-source.ts` 按 Init 生成区域图，旅行节点保持 `route`，不把整张世界线改成直达。开发用 `area-map-demo` 展示剧情授予的显式地图、地图册切换、沿真实通路探索、隐藏支路、门禁，以及一个身份未知但可通过地图直达的地点。

若地图无法打开，依次检查当前位置入口、地图存在信息、`openCondition` 和当前定义集合；节点可见但不可用时检查 `actionCondition`、目标信息、目标 `enterCondition` 及真实路线，不以连线或地图收录替代旅行预检。

源码：`src/data-services/contracts/area-map.ts`、`world.ts`、`world-reveal.ts`、`registry/area-map-validation.ts`、`src/arona-clicker/services/world/area-map-query.ts`、`area-map-commands.ts`、`base-datapack-source.ts`。测试：`0e666f00:tests/data/area-map/area-map-demo.test.ts`、`area-map-registry.test.ts`、`0e666f00:tests/engine/area-map/area-map-commands.test.ts`、`area-map-fast-travel.test.ts`、`0e666f00:tests/ui/runtime-editor/runtime-editor-definition.test.ts`。
