# Task 0786 · 整理当前区域、可达地点与设施的真实数据

状态：待验收

## 1. 任务目标与范围

确定最小可用内容，避免页面自行推导游戏规则。

## 2. 当前实现

src/ui/columns/area-navigation.ts 构建当前区和可达项；components/world/area-workspace.ts 用 resolveEntityPresentation 与 getAreaStoryDeliveries；components/shared/production.ts 有设施揭示规则。核对组件调用方和 tests/engineering-modularization/area-travel-commit.test.ts。

## 3. 目标设计

沿正式 UIContext 读取当前区域身份、显示名、描述、可用插画、可达与锁定状态、已揭示设施及动作。核实设施实际归属，不能把全局设施误称为本区。没有归属时明确作为全局设施展示。

## 4. 施工方案

先列夏莱办公室和一个可到达地点的数据差异及真实入口。能直接用现有查询就直接用，仅提取重复投影。无图用同风格几何背景，空列表给自然空态，隐藏信息不得从标题或图片泄漏。

## 5. 依赖与施工边界

起点为 0785。只读，不增加存档字段、不重写服务。

## 6. 验收标准

验证有图、无图、空区、锁定和未揭示设施。区域改变后名称、地点和动作均指向新区域。

## 7. 工作项

- [x] 核对真实数据及门控
- [x] 覆盖缺失数据和区域变化

## 8. 施工记录

- 新增 src/ui/components/world/next-area-model.ts，只读当前 Init、当前 Area、可达 ID、现有揭示/门控、已有剧情邀约与地图查询。真实全局共享进度仍按设施物理归属显示；未揭示的名称、用途和图片不通过新页面泄漏。作者未配置图片时使用中性几何背景，不复制原型场景或编造角色。
- 夏莱主厅使用正式图片、信用点制造机等设施；资料室使用真实档案设施，天台空态。tests/ui/workspace/next-area-model.test.ts 2 项验证真实 GameInstance 的图片、缺图、空区、锁定、隐藏和移动后的投影。
