# Task 1131 · 限定功能类型与合法宿主

状态：待验收

所属专题 [[ai/initiatives/functionality-foundation/README|统一设施与地图节点的功能提供]]。调查基线为 4bd9bc9a，开工先核实 Affector 首轮实际交付及本任务直接调用方。

## 目标与定位

1130 后列出 Spot 生产、商店、抽卡、玩法入口及地图四类操作在校验、UI、命令中的实际支持表。

入口参考 src/arona-clicker/services/world/spot-functionality.ts、src/data-services/contracts/area-map.ts、src/arona-clicker/runtime/owned-affector-sources.ts。依赖 1115–1118；与 Reveal 的结合留给交互判定。

## 实施与边界

沿用各自类型联合，首期保留区域图前往或开图、星图选择世界线或强化及设施已有操作。玩法 B mapEntry 不当作区域图 openMap。flow、linearYield 仍为生产，不生成按钮。编辑选项与校验共享该范围。

先认宿主，再收集原生和有效外来项，最后交给 1137 判断展示和使用。作者只填局部功能 ID；运行时区分来源，允许同类不同操作。来源消失移除追加项，入口暂不可用保留其身份。提供功能不会改写宿主 Def，不开放跨包字段注入。

## 验收

每种合法组合有正例，误把玩法地图当区域图、错误宿主、缺目标、未知种类均定位拒绝。无功能节点合法。

通过 npm test 运行相关定向回归，记录具体入口和可观察结果。若改变作者输入，同步校验、引用路径和生成 Schema，按 schema-sync 检查；涉及界面复用已有组件并核对历史只读态。

## 施工记录

设施合法种类由世界契约统一声明，编辑器列表和校验复用；持续 flow/linearYield 不属于新增可提供操作。原生和强化的商店、玩法 mapEntry 统一检查正式 Registry 目标，错误区域导航图与缺 Shop 拒绝，未知种类定位。普通地图与星图沿用现有按宿主区分的 areaMapFunctionKinds（前一轮已禁止普通地图跨 Init）。保留旧增强点击采集禁止附加的裁定；新明确临时提供项仅以有效宿主接受已有操作，后续 1133 实现实际目标校验。定向 6 文件35项、TS与Schema生成通过。
