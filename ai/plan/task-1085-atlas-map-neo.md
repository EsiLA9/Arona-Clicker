# Task 1085 · 让 NEO 和运行服务按地图类型共用声明与引用

状态：待验收

[[ai/initiatives/area-map-atlas/README|地图合流裁定]]

## 1. 目标与范围

在同一目录、文档、版本与画布服务中浏览两种图，让运行消费者按类型进入。

## 2. 当前实现

src/ui/workspace/entity-document.ts、area-map-projection.ts 和 neo-area-map-inspector.ts 已支持区域图。src/arona-clicker/services/world/area-map-query.ts 多处直接从 registry.areaMaps 按 ID 读取，新增 atlas 后必须隔离区域业务。

## 3. 目标设计

原 areaMaps 目录按类型标识，维持同一 type/id 实例与三栏。概述显示地图类型，节点关系按动作展示 Area、地图、世界线或强化及可定位的目标。NEO 使用当前作者版本解析明确声明与装饰，不要求玩家购买，不执行授权。运行派生入口不作为持久节点写回。

## 4. 施工与迁移

扩展工作稿字段保留、引用搜索与反查、版本切换和资源查找。核对导航、收录列表、命令、揭示、存档恢复和调试入口，按类型限制区域服务；Selector 从同一注册表取得 atlas。历史缺引用保留 ID 并诊断。

### 作者检查点与运行复核

在 1083、1084 已落地的类型保护上，逐项检查 `area-map-query.ts`、`area-map-commands.ts`、`information-reveal-domain.ts`、`completion-effect-plan.ts`、`story-node-action-host.ts`、运行编辑、存档恢复与调试入口。不能只在按钮层拦截。历史错类 ID 不进入区域图册、观察或移动流程，保留合法旧记录。

核对 `entity-document.ts`、`content-policies.ts`、`area-map-projection.ts` 与右栏的类型、动作、引用反查和版本来源。实例仍按 areaMaps 表与地图 ID 定位。切换图或版本时校验局部选中身份，迟到资源不得覆盖当前图。

## 5. 依赖与边界

依赖 1079、1083、1084。延续 1069–1074 只读 NEO 范围，不建星图专用编辑器。作者可查看声明的目标引用，不能借玩家当前授权推导历史缩影。

## 6. 验收标准

同一目录打开区域图和星图根图、子图，切三版本、点选同局部 ID、引用往返、切右栏均不串状态或重建 SVG。验证缺图与断引用、无脏标记、无购买跳转副作用。区域服务不能收录或移动至 atlas，旧区域图与玩法 maps 行为不变。

## 7. 工作项

- [x] 统一作者投影与右栏
- [x] 限制类型消费入口
- [x] 覆盖三版及跨图隔离
- [x] 交付可见检查点，在同一 NEO 目录打开千禧年区域图、世界根图、基建子图，检查动作引用往返、三版本、缺引用诊断与无写入。记录真实 Selector 尚未切换的范围。

## 8. 施工记录



本轮交付：在同一 NEO 目录实际打开千禧年、世界根图、基建子图以及改版夏莱地图，点选与右栏展示不写工作稿。本组中间检查点在 1080 前；最终玩家也已合流。 具体证据和验收边界见 [[ai/initiatives/area-map-atlas/acceptance|三端验收记录]]。负责人尚未手工验收。
