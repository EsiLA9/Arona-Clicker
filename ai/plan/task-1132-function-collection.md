# Task 1132 · 按宿主收集原生功能与外来项

状态：待验收

所属专题 [[ai/initiatives/functionality-foundation/README|统一设施与地图节点的功能提供]]。调查基线为 4bd9bc9a，开工先核实 Affector 首轮实际交付及本任务直接调用方。

## 目标与定位

1131 后从 sourcedDefinitionsOf、functionalitiesOf 和区域图声明读取点追踪调用。区分宿主所有权、来源状态与本次可用性。

入口参考 src/arona-clicker/services/world/spot-functionality.ts、src/data-services/contracts/area-map.ts、src/arona-clicker/runtime/owned-affector-sources.ts。依赖 1115–1118；与 Reveal 的结合留给交互判定。

## 实施与边界

复用小型收集函数。原生按声明顺序，外来项按既有稳定来源顺序追加。保留各项条件，供 1137 判断；旧只可执行查询保留过滤。按宿主定位，不让每帧每节点遍历全部数据包。

先认宿主，再收集原生和有效外来项，最后交给 1137 判断展示和使用。作者只填局部功能 ID；运行时区分来源，允许同类不同操作。来源消失移除追加项，入口暂不可用保留其身份。提供功能不会改写宿主 Def，不开放跨包字段注入。

## 验收

先后添加、撤出和重新采用时顺序稳定，原始 Def 未变。条件暂假仍可查到已知声明，但旧执行路径不能借此放行。

通过 npm test 运行相关定向回归，记录具体入口和可观察结果。若改变作者输入，同步校验、引用路径和生成 Schema，按 schema-sync 检查；涉及界面复用已有组件并核对历史只读态。

## 施工记录

提取共享原生功能收集与运行身份投影。Spot collectDefinitionsOf 保留原生与有效强化来源、持有和条件未满足的声明；旧 definitionsOf/functionalitiesOf 按原有持有与条件过滤，生产挂载仍使用带来源的原声明。区域图原生功能使用相同收集/投影；接下来 1133 扩展活跃 Affector 提供项。新增真实场景：未获得设施可收集声明但不进入执行；已知暂假条件声明仍存在，旧执行查询不会误放行；来源重排保持身份测试继续通过。TS、6 文件69项定向回归通过。
