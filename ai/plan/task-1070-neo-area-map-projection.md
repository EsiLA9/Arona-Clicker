# Task 1070 · 按作者文档版本投影地图与节点关系

状态：待验收

[[ai/initiatives/neo-area-map/README|NEO AreaMap 首期裁定]]

## 1. 目标与范围

为画布和右栏提供同一份作者数据，覆盖工作稿和历史版本。

## 2. 当前实现

src/data-services/contracts/area-map.ts 定义 nodes、edges 和三类 action。src/arona-clicker/services/world/area-map-query.ts 过滤玩家不可见节点并推导方向。src/ui/workspace/entity-document.ts 已登记 areaMaps 并校验边。

## 3. 目标设计

从当前实例选中的文档读取地图，图片、区域及外部地图引用沿用同版本作者上下文。提供全部可绘制节点、有效声明边、目标标签和异常摘要。缺省动作按 inspect 处理，attemptAreaTravel 保留移动方式，openMap 保留地图引用。

## 4. 施工与迁移

核对 author-file-versions.ts 和 entity-workbench.ts 的文档切换入口。一次建立局部节点索引与两端邻接关系，保留声明顺序。异步解析完成时核对实例与版本。无效坐标或断边跳过绘制并报明原因，缺图走公共回退，未知目标保留原 ID。

## 5. 依赖与边界

依赖 1069 的展示输入。不可把作者数据装入运行 Registry，不创建独立节点实体，不改变现有文档校验或写回默认值。

## 6. 验收标准

用同 ID 不同坐标、图片和名称的三版文档切换验证，旧请求迟到不覆盖新版本。玩家未发现的节点仍显示。空图、缺引用和断边可诊断；若现有校验拦截非法文档，在投影测试覆盖并保留上游错误。

## 7. 工作项

- [x] 接入版本化文档与资源
- [x] 建立关系摘要与异常回退
- [x] 验证版本隔离及异常数据

## 8. 施工记录

2026-12-29，基线 99af1a50。按所选版本解析区域、地图及图片，保留声明顺序、动作与异常摘要。neo-area-map.test.ts 用夹具核对三版同 ID 的名称、坐标、图片、无效引用、空图和迟到响应。历史版本尚未在浏览器中逐一操作。

联合回归 `npm test -- neo-area-map neo-entry next-area-page-integration other-pictures pic-gallery neo-controls`，6 个文件 56 项通过。全仓 tsc 仍受工程测试引用缺失历史基线影响。
