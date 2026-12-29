# Task 1130 · 统一可操作功能的定位方式

状态：待验收

所属专题 [[ai/initiatives/functionality-foundation/README|统一设施与地图节点的功能提供]]。调查基线为 4bd9bc9a，开工先核实 Affector 首轮实际交付及本任务直接调用方。

## 目标与定位

盘点 SpotFunctionalityDef、AreaMapNodeFunction 和提交参数。地图已有局部功能 ID，Spot 还区分原生与强化来源。

入口参考 src/arona-clicker/services/world/spot-functionality.ts、src/data-services/contracts/area-map.ts、src/arona-clicker/runtime/owned-affector-sources.ts。依赖 1115–1118；与 Reveal 的结合留给交互判定。

## 实施与边界

保留原生宿主及局部 ID，外来项附带既有来源身份。地图节点以 mapId、nodeId 定位。运行时区分同 ID 的不同来源，排序、名称或种类不能充当身份。沿用旧原生调用；有歧义时拒绝猜选。

先认宿主，再收集原生和有效外来项，最后交给 1137 判断展示和使用。作者只填局部功能 ID；运行时区分来源，允许同类不同操作。来源消失移除追加项，入口暂不可用保留其身份。提供功能不会改写宿主 Def，不开放跨包字段注入。

## 验收

同节点两个同类功能可分别调用；两个来源同名同 ID 不覆盖，列表重排后仍选对目标。非法重复声明定位到宿主与路径。

通过 npm test 运行相关定向回归，记录具体入口和可观察结果。若改变作者输入，同步校验、引用路径和生成 Schema，按 schema-sync 检查；涉及界面复用已有组件并核对历史只读态。

## 施工记录

新增宿主、来源与局部 ID 的统一运行身份。原生操作 ID 保持旧值，强化追加以宿主、来源和局部 ID 构造明确运行 ID；声明不改，生产挂载仍用原来的来源/声明 ID。Spot、地图节点投影附明确身份，地图开图和玩法 B 入口遇歧义拒绝，Spot 采集已做唯一选择。Registry 诊断重复或保留前缀的功能 ID。真实成长世界测试两个强化与原生同 ID、独立撤出、重加后重排不变、原生采集仍能执行。TS、7 文件69项通过。新 Affector 功能及星图统一来源接 1131–1135。
