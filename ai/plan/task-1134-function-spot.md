# Task 1134 · 保留设施生产与强化追加的原有语义

状态：待验收

所属专题 [[ai/initiatives/functionality-foundation/README|统一设施与地图节点的功能提供]]。调查基线为 4bd9bc9a，开工先核实 Affector 首轮实际交付及本任务直接调用方。

## 目标与定位

1133 后检查 SpotFunctionalitySystem 对真实 Tag、requiresOwned、等级和强化持有的处理以及 spotRule 转换。

入口参考 src/arona-clicker/services/world/spot-functionality.ts、src/data-services/contracts/area-map.ts、src/arona-clicker/runtime/owned-affector-sources.ts。依赖 1115–1118；与 Reveal 的结合留给交互判定。

## 实施与边界

把既有强化追加的可操作项接入统一收集，保留原匹配条件与独立来源。生产项只进原生产路径一次。迁移前记录 Base 原生和追加结果，不强行展开动态 Tag 为固定目标。

先认宿主，再收集原生和有效外来项，最后交给 1137 判断展示和使用。作者只填局部功能 ID；运行时区分来源，允许同类不同操作。来源消失移除追加项，入口暂不可用保留其身份。提供功能不会改写宿主 Def，不开放跨包字段注入。

## 验收

建造前后、等级归零、标签变化、获得和移除强化分别比较操作列表与实际产量。requiresOwned=false 仍可用，商店和抽卡可从真实设施打开。

通过 npm test 运行相关定向回归，记录具体入口和可观察结果。若改变作者输入，同步校验、引用路径和生成 Schema，按 schema-sync 检查；涉及界面复用已有组件并核对历史只读态。

## 施工记录

对照 63483559 原 SpotFunctionalitySystem：强化依实际标签与所有权筛选，保持原条件；当前收集已复用 1132，旧持续生产仍在 owned-affector-sources 的 flow/linearYield 路径一次挂载，1133 的许可操作类型不含持续生产。未新增生产管线。使用实际 Base 野外调查站及后勤协议，验证零级、建造、获得强化、去除/重新增加运行标签、撤销强化、清零及 tick；原生生产 ID 保留且只出现一次。五个文件 26 个定向测试通过（原 Tag 来源隔离、非 Base 经济命令与界面、GameNum 失效、Affector 操作提交）。商店、招募完整人工走查未执行；继续 1135、1136。
