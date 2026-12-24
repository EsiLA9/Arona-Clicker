# Task 0914 · 区域、设施、通讯录与普通地图表现

状态：待验收

## 1. 任务目标与范围

把玩家主场景的选择、查询和动作从应用级控制流程归还给各自模块。

## 2. 当前实现

next-area-page、next-contacts-page、area-map-controller 与其局部渲染参与玩家主体场景。

主责索引 0914 共 36 条。基准路径样本 `src/ui/columns/area-navigation.ts`、`src/ui/columns/index.ts`、`src/ui/components/character/character-cultivation.ts`。关联验证样本 `tests/ui/workspace/next-contact-visual.test.ts`、`tests/ui/workspace/next-contacts-page-integration.test.ts`。

## 3. 目标设计

区域和通讯录使用独立业务投影和现有共用场景协调。普通地图保留原视口。局部刷新只由受影响模块决定。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。迁出 Controller 的设施、角色事实、强化和地图专用分支。核对选中与会话身份、实际位置与预览目标、相同 DOM 更新后的动作。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/ui-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0913，只以本项实际消费的既有成果为前置。保留 0879–0887 的挂载、资源、滚动与刷新行为。外层负责安排时机，内层拥有具体操作。不能通过传回整份 Controller 完成拆分。

## 6. 验收标准

从区域切设施、强化、通讯录、普通地图再返回。实际购买与拒绝各一次，位置、地图镜头、会话与图片不串，单 Click 仍可用。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 迁出 Controller 的设施、角色事实、强化和地图专用分支。
- [x] 从区域切设施、强化、通讯录、普通地图再返回。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

### 真实迁移

- `src/ui/workspace/player-region-refresh.ts` 接管三个实际现役 Controller 的区域导航、设施、强化按栏刷新算法：先读取可见语义栏，从真实当前 Area/Init 及可见定义计算需求；旧 binding 先重建本栏，集合变化 fallback 到本栏，其余只向 dispatcher 提交实体 element 刷新。Spot 顺序保持原成员比较，Area/Enhancement 保持原排序比较；不是全页 render。
- 同模块的 repaintRegionRows 接管实际 refreshSpotCard / refreshEnhancementCard / refreshAreaNavItem 的 DOM 操作。只查匹配 column instance 中的目标数据属性，未变 markup 跳过、弹层失效→替换→对应动作重绑→焦点恢复，原主题刷新行为保留。外层提供 narrow callback，原 Controller 元素更新与宿主调度不再重复实现具体 DOM 行为。
- `area-map-controller.ts` 现接收独立 AreaMapHost，`controller/area-map-host.ts` 显式映射原生产入口当前世界 generation、Area/Init、导航位置、真实 AreaMapQueryPort 与六条 map/travel 命令、前台 gate、当前设施可见性、原 viewport 处理、Legacy/Next 适配及局部渲染，不再持有 UIController/GameReadModel。原 AreaMapSession 的 map/node/revision/generation 归属、选点→重新核对→显式 travel、失败反馈/不确定保护、导航历史及 camera 全部原逻辑保持。进入、关闭、收集册地图、跨图切换、从地图回选设施均仍走真实绑定。
- 通讯录原 0903 的 Contact/Growth 窄端口保持实际调用；角色局部更新保留现有 Next contact 区域处理与主宿主触发。未把 Gameplay B MapRun 作战系统混同普通 AreaMap。

### 36 条主责路径的分组去向

| 类别 | 处置 |
|---|---|
| columns/area-navigation、columns/index | 继续原语义栏和公共外部导出，由实际局部更新消费；不重做视图。 |
| components/character 八项（cultivation、history、character/contacts workspace、contacts、next contact region/page、variant training panel） | 原独立模型、渲染和局部区域更新保留，真实成长/通讯录行为已有 0902/0903 窄能力。 |
| components/map 两项与 components/world 六项（AreaMap detail/page、area workspace、enhancements、model、page、region refresh、offline report） | 保留现有模型与 keyed mount；新 region-refresh 负责共享实体 DOM 与 stale binding 逻辑，避免造成原图标/图片/材质差异。 |
| controller/next-spot-portal-origin、development 三项 | 原门户 identity 与独立 demo 保留。 |
| workspace/area-map-camera、controller、dom、session，next-area-refresh、next-area-visual | AreaMapController 完成宿主接口收窄（新增 adapter），其余保留真实相机、命中、DOM、滚动及视觉投影算法，不复制。 |
| tests 八项 | 保持原真实行为，运行直接受影响的 integration / facility / contacts / portal，另 semantic content-columns 与 Story gate 覆盖局部重绑。 |

### 验证

- 前置组 0898–0905 integration 日志有 next-area-page-integration 10、next-contacts-page 4、next-contacts-targeted-refresh 1 通过；上一组 0902/0903 content-columns、Story 羁绊输入、Story replay 均通过。大套有别处失败不声明整体基线绿。
- 本轮直接 Vitest（`--silent --maxWorkers=1`，独立日志避免其他并发覆盖）：8 文件 / 54 测试全部通过（57.84s），其中 next-area-page-integration 10（真实 SVG 保留、地图源区域、跨图 portals、锁定拒绝、旧区域 focus 清理、选择与购买、返回 manager/global selector、经典 Click），facility 2（选择不扣款、真实报价），contacts 4 / targeted refresh 1（局部重绑、实际 DOM 和 scroll），spot-portals 2（支付及招募返还来源），content-columns 20（设施/强化独立挂载、相同设施多显示、不替换兄弟 DOM），Story input/replay 15。
- 未触碰 Gameplay B 地图运行规则或作者工程；不额外浏览器独立验收。全组类型和边界检查由负责人汇总。
