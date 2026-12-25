# Task 0971 · 统一返回来源与局部历史的边界

状态：待验收

## 1. 任务目标与范围

收回抽卡、地图和服务页散落的返回判定。

## 2. 当前实现

controller/controller.ts 的 returnFromNextGacha、restoreNextReturn、mapEntrySource 与 workspace.returnContext 并存，NextServiceTrail 支持去重。

## 3. 目标设计

普通页持有一个语义来源，暂时服务保留有限历史，专用会话只贡献必要恢复参数。成功恢复后才消费来源。

## 4. 施工方案

逐个核实专用字段的必要性，合并重复快照。处理设置→存档→数据包、服务重复进入及 selector 来源。商店、抽卡、地图到背包保持显式离开规则。

实查 returnFromNextGacha 提前清空 nextGachaReturn 和 nextGacha、restoreNextReturn 在 render 前激活剧情、render=false 延迟刷新等路径。对可重试挂载失败保留有效来源，对已失效 owner 丢弃来源。恢复同一会话不能再次发起剧情。

## 5. 依赖与施工边界

顺序接续 0970，以实际消费的成果为前置。遵循 [[ai/initiatives/route-authority/README|本组设计]] 与 [[ai/initiatives/navigation-commit/runbook|连续施工总纲]]。只在真实跨页边界记录返回。enter 保留来源，replace 替换当前目标，suspend 保留可恢复业务，resume 校验后恢复，reset 重建实例根。focus 和 overlay 默认留在本页。名称可按现有 API 调整。

## 6. 验收标准

返回途中故障可重试。验证原 Spot、选中学生、地图入口与滚动位置按现有规则恢复。历史中不保存 DOM、控制器或完整游戏实例。

## 7. 工作项

- [x] 从实际消费者核对上述入口、状态归属和对应测试。
- [x] 收回抽卡、地图和服务页散落的返回判定，核查实际接线及旧路径去向。
- [x] 执行第六节对照，记录结果、差异和未验项。

## 8. 施工记录

returnContext 由同一 navigation.returnTo 派生；Story 恢复写回来源，临时服务返回失败不清除来源并可重试。局部选择仍归原页面。 见 [[ai/initiatives/route-authority/verification]]；跨应用宿主的最终浏览器验收留 0999。
