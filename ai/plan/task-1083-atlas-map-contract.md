# Task 1083 · 统一区域图与星图的地图、节点和连线契约

状态：待验收

[[ai/initiatives/area-map-atlas/README|地图合流裁定]]

## 1. 目标与范围

让区域图和星图共用 areaMaps、AreaMapDef、AreaMapNodeDef 与 AreaMapEdgeDef。地图类型只裁定业务合法性。

## 2. 当前实现

src/data-services/contracts/datapack.ts 同时有 areaMaps 与玩法 maps。contracts/area-map.ts 已有 position、appearance 和 action。src/ui/components/navigation/selector-graph.ts 另用 SelectorGraphDefinition 与 SelectorGraphNodeDef。

## 3. 目标设计

在地图层增加 type，取 area 或 atlas，旧包缺省按 area 读取，新建显式填写。共享局部节点 ID、二维落点、装饰、高程、背景、缩影参数和边端点。本阶段一并声明 1079 约定的 appearance.constellation 与来源回望所需静态参数，供 1084 填写。扩展现有 action 判别联合承载世界线或全局强化引用，不再重复存一份目标。area 维持既有动作与缺省 inspect；atlas 的业务节点以实体引用驱动选择、购买和进入。禁止错类移动或绕过 graphCapability。

## 4. 施工与迁移

先整理字段与引用迁移表，再改 area-map-validation.ts、runtime-content-reference-rules.ts、注册及链接检查。形状检查后在组合包检查节点引用、边、授权图与落点。检查 area 导航、openMap、收录、揭示与 atlas 授权目标的类型。新校验与 1084 的 Base 数据同步交付，避免过渡期拒载。按 schema-sync 生成并检查 Schema，不手改生成物。

### 首批交付约束

先核对 `engine/core/entity-id.ts` 的格式解析与类型白名单、`area-map-validation.ts` 的地图类型及局部 ID 正则、Registry 的 validateWorldId、注册与覆盖路径。保留 `base:graph:foundation` 与 `init:base:init:millennium` 原值。局部 ID 作为完整字符串处理，不能按冒号拆出业务实体。对含冒号的复合键做无歧义编码。保留旧 area 约束，业务类型以声明为准。

逐项列出动作允许类型、目标表、引用路径、所有权与组合包检查时机。世界线和全局强化只通过 action 引用，验证强化确属全局。graphCapability 仅引用 atlas 与该图的有效落点。跨包前向引用等合并覆盖完成再校验，热替换失败保留上一可用版本。

与 1084 同批交付最小类型保护。区域导航、openMap、收录与恢复、剧情奖励、揭示和移动必须排除 atlas，Selector 不接受 area 授权目标。统一类型判定供查询与写入复用。1085 补查全部消费者。不可发布会拒载现有 Base 或允许错类操作的中间版本。

## 5. 依赖与边界

1075 复核后开始。保留 Gameplay-B maps、既有存档 ID 和旧包兼容。类型字段不控制装饰，节点不重复声明地图类型。禁止创建第二张 atlas 表或持久化 Selector 视图。

## 6. 验收标准

覆盖旧无类型包、两类共包、同局部 ID 跨图合法、图内重复、断边、错类引用、错误授权落点和跨包引用。经 ZIP 导入导出复读，错误精确到声明路径。执行 npm run gen:schema、npm run check:schema 和 npm test 相关数据及 Schema 用例。

## 7. 工作项

- [x] 统一声明及类型约束
- [x] 补全索引与组合校验
- [x] 验证往返和兼容
- [x] 验证正式加载、跨包覆盖、作者临时校验与热更新路径一致，旧 ID 可往返，错类引用精确报告来源路径。

## 8. 施工记录



本轮交付：共用 areaMaps、三种定义和现有注册表；基础包保留旧图及落点 ID。校验区域动作、星图授权、跨图落点；错误热替换回滚。Gameplay B 仍使用单独的 maps。 具体证据和验收边界见 [[ai/initiatives/area-map-atlas/acceptance|三端验收记录]]。负责人尚未手工验收。
