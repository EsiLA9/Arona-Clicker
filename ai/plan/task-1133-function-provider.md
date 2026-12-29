# Task 1133 · 由持续影响向指定宿主提供操作

状态：待验收

所属专题 [[ai/initiatives/functionality-foundation/README|统一设施与地图节点的功能提供]]。调查基线为 4bd9bc9a，开工先核实 Affector 首轮实际交付及本任务直接调用方。

## 目标与定位

依赖 1132、1118。现有 addsFunctionalities 可按标签影响设施，新能力只需指定具体宿主。

入口参考 src/arona-clicker/services/world/spot-functionality.ts、src/data-services/contracts/area-map.ts、src/arona-clicker/runtime/owned-affector-sources.ts。依赖 1115–1118；与 Reveal 的结合留给交互判定。

## 实施与边界

增加单一正向提供项，包含宿主引用和一个合法操作。先覆盖同包 Spot 与地图局部节点。来源有效才提供，操作条件单独判断。通过现有来源失效通知刷新目标集合；无效引用在采用前诊断。禁止递归提供、任意字段补丁和生产二次挂载。

先认宿主，再收集原生和有效外来项，最后交给 1137 判断展示和使用。作者只填局部功能 ID；运行时区分来源，允许同类不同操作。来源消失移除追加项，入口暂不可用保留其身份。提供功能不会改写宿主 Def，不开放跨包字段注入。

## 验收

持证增加一项、失证移除、第二来源保留。节点改名与删除检查反查及失效路径。世界线切换、重载、同帧失效不残留旧操作。

通过 npm test 运行相关定向回归，记录具体入口和可观察结果。若改变作者输入，同步校验、引用路径和生成 Schema，按 schema-sync 检查；涉及界面复用已有组件并核对历史只读态。

## 施工记录

已实现：同包内作用源以 host + source + localId 追加 Spot 与 AreaMap 节点功能；原生 ID 不变，能力撤出后独立移除，不改变原有定义。现有 AffectorEngine 活跃能力与失效通知供查询复用。共享结构、目标、来源与作用类别校验，更新 Schema 与引用索引。两来源同 ID、撤出、实际 Spot 资源命令和失效拒绝已有回归；7 个测试文件 41 项与新增实际命令测试 5 项通过，类型和 Schema 生成通过。Atlas 与 NEO 的完整消费者接入及浏览器验收留在 1135、1136。
