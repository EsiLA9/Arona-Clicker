# Task 1079 · 贯通地图装饰与入口星座参数

状态：待验收

[[ai/initiatives/area-map-atlas/README|AreaMap 渲染增强与世界星图合流]]

## 1. 目标与范围

沿用 1083 共用声明和 1084 包内容，补齐星座参数及静态表现往返。

## 2. 当前实现

src/data-services/contracts/area-map.ts 的 openMap 只有 mapId。src/engine/def-factory/affector-bundle.ts 的 graphCapability 提供图及落点。selector-graph.ts 的 graphPortal 现有来源图选项。

## 3. 目标设计

复用检查点已有的可选底图、固定或随动方式、网格样式及正间距。节点 appearance 提供 elevation、脚印与立柱、底板和缩放补偿等组合，默认保持旧样。统一节点在 appearance 中声明可选 constellation，缺省关闭，参数含 enabled、offset、scale、renderLink，多目标可用 graphId 与 nodeId 配对筛选。

## 4. 施工与迁移

用全能基建根图入口开启真实样例，明确偏移和倍率，子图同实体不继承该入口设置。保留旧 portal 回望字段。同步普通地图字段的 area-map-validation.ts、图片引用、文档保留、运行查询、作者版本资源解析。按 ai/guide/conventions/schema-sync 执行 npm run gen:schema、npm run check:schema 及规定测试，禁止手改生成物。

### 字段归属与错误处理

1083 定义字段，1084 写入 Base，本项验证同一份配置的消费与往返。已勾选的 Schema 和 NEO 记录只覆盖普通图。检查 `content-policies.ts` 临时节点校验是否沿用真实所属地图类型，避免以缺省 area 拒绝合法 atlas 动作。

区分非法业务引用与可选装饰失效。错误授权图或落点由组合校验拒绝。对可读取但未配对、未命中或倍率无效的预览配置，给出字段诊断并关闭缩影，不删合法跳转。保留显式 false 和回望关闭语义。

## 5. 依赖与边界

依赖 1077、1078、1083、1084。此版不为普通 openMap 自动生成授权，不扩展 Affector 载荷，不创建独立星座表或全图投影枚举。NEO 保持只读预览。

## 6. 验收标准

经工作稿或 ZIP 验证旧包、混合装饰、正负高度、导出重读与三版本资源隔离。拒绝非法枚举、非有限高程、无效间距和图片引用；星图配置无效时只关闭预览并可诊断。测试显式 false 不被默认值覆盖。

## 7. 工作项

- [x] 落实字段与入口样例
- [x] 贯通运行、NEO 与 Schema
- [x] 验证往返、缺省及非法值
- [x] 与 1083、1084 同一契约验证星座参数随 ZIP 往返，入口配置只存一次，旧图无配置时仍可打开。
- [x] 用 ZIP 或工作稿验证配置不重复、错误路径可定位，三版本切换不借用当前版资源。

附注　千禧年普通图检查点已交付。下个可见检查点为 1085，星座授权接线随 1080。

## 8. 施工记录

普通地图字段、校验、图片引用、运行投影、NEO、生成 Schema 和 Base 包已同步。ZIP 往返和异常输入已验证。未增加星图专属声明。8 个文件 75 项通过，check:schema 通过。全库 tsc 仍有历史基线缺失相关的 7 项错误。

历史检查点因等待模型裁定暂停。现已登记 1083–1085，恢复待处理，沿用以上成果。


本轮交付：节点的目标缩影与来源回望分别由独立字段控制。经正式发行包往返检查落点、边、入口偏移以及显式 false；错误字段、缺图和版本隔离以定向回归核对。 具体证据和验收边界见 [[ai/initiatives/area-map-atlas/acceptance|三端验收记录]]。负责人尚未手工验收。
