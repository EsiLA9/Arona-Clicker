# Task 1075 · 核对星图基线与入口授权链

状态：待验收

[[ai/initiatives/area-map-atlas/README|AreaMap 渲染增强与世界星图合流]]

## 1. 目标与范围

冻结合流前的画面与行为，区分现有父图回望和新增目标子图预览。

## 2. 当前实现

src/ui/components/navigation/selector-graph.ts 的 graphTargetsForEntity 从 getActiveGraphCapabilitySources 取来源，按 mountEntityId、图定义与目标节点过滤，按 graphId 和 nodeId 去重。现有 graphPortal 控制进图后显示来源图。

## 3. 目标设计

以 src/arona-clicker/content/progression/enhancements.ts 的全能基建为真实样例。记录 base:enhancement:foundation 授权 base:graph:foundation，落点 init:base:init:millennium。区分当前入口、授权来源实例、目标落点三种身份。

## 4. 施工与迁移

复核 1069–1074 实交工作树。追踪根图、子图、购买更新、返回、主题及过渡调用。固定宽屏尺寸、主题和倍率，记录夏莱地图、星图正负零高度、五种状态、足点、标签与现有父图回望；新增预览单独列为预期差异。

### 接手与取证

从 ca830156 的千禧年样例和 d52e5486 的施工记录接手。1074 已由负责人手动体验验收，独立 Task 仍登记待处理，沿用人工结论，不代改状态。复跑 `npm test -- area-map neo-entry next-area-page-integration lobby-selector-mount next-selector-paint current-schema.test.ts authoring-current-format.test.ts`、`npm run check:schema`。原 8 文件 75 项仅证明检查点能力。

在改 Selector 前记录根图两组的可见顺序、槽位、相邻边、五态、子图独有与重复实体、扩展实体增删。标出先筛选再连边的实际结果。分别列出入口图和局部 ID、动作实体、来源实例、目标图和落点。以独立测试存档记录全能基建购买和进退，撤权若只能用夹具需标明。

## 5. 依赖与边界

先取证再改绘制。复用 tests/ui/controller/lobby-selector-mount.test.ts、tests/ui/theme/next-selector-paint.test.ts 与 tests/ui/workspace/next-area-page-integration.test.ts。

## 6. 验收标准

给出未购买、已购买、授权失效的可复现步骤与目标集合。补充重复来源、多目标、目标缺失夹具。确认未开启新参数时原图没有目标缩影。

## 7. 工作项

- [x] 记录三端调用与视觉基线
- [x] 核实授权及双向映射
- [x] 补齐差异与回归断言
- [x] 记录 main 的可见世界线与强化集合、动态补位及连线规则，核对实体 ID 与节点 ID 的区别，供 1083、1084 迁移。
- [x] 交付迁移对照表，分列真实入口证据、夹具结果、未验项及预期拓扑变化。

附注　记录旧坐标仅供对照，允许调整星图图内布局。

## 8. 施工记录

已复核 NEXT、NEO 共用画布和 Selector 独立入口。全能基建未生效时目标为空，生效后指向 base:graph:foundation / init:base:init:millennium，最后来源撤销后为空。lobby-selector-mount 覆盖重复来源、多目标、缺图与缺落点。旧 portal 是历史回望。旧星图五态宽屏取证、实际购买和撤权仍待核对。

历史检查点因等待模型裁定暂停。现已登记 1083–1085，恢复待处理，沿用以上成果。


本轮交付：迁移前运行 8 个文件、75 项回归；另在独立 Chrome 记录正式大厅的可见节点、连线及镜头。旧坐标、动态补位、授权关系与不迁移条目见 migration-baseline.md。 具体证据和验收边界见 [[ai/initiatives/area-map-atlas/acceptance|三端验收记录]]。负责人尚未手工验收。
