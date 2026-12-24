# Task 0914 · 区域、设施、通讯录与普通地图表现

状态：待处理

## 1. 任务目标与范围

把玩家主场景的选择、查询和动作从应用级控制流程归还给各自模块。

## 2. 当前实现

next-area-page、next-contacts-page、area-map-controller 与其局部渲染参与玩家主体场景。

主责索引 0914 共 36 条。基准路径样本 `src/ui/columns/area-navigation.ts`、`src/ui/columns/index.ts`、`src/ui/components/character/character-cultivation.ts`。关联验证样本 `tests/ui/workspace/next-contact-visual.test.ts`、`tests/ui/workspace/next-contacts-page-integration.test.ts`。

## 3. 目标设计

区域和通讯录使用独立业务投影和现有共用场景协调。普通地图保留原视口。局部刷新只由受影响模块决定。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。迁出 Controller 的设施、角色事实、强化和地图专用分支。核对选中与会话身份、实际位置与预览目标、相同 DOM 更新后的动作。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/ui-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0913，只以本项实际消费的既有成果为前置。保留 0879–0887 的挂载、资源、滚动与刷新行为。外层负责安排时机，内层拥有具体操作。不能通过传回整份 Controller 完成拆分。

## 6. 验收标准

从区域切设施、强化、通讯录、普通地图再返回。实际购买与拒绝各一次，位置、地图镜头、会话与图片不串，单 Click 仍可用。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 迁出 Controller 的设施、角色事实、强化和地图专用分支。
- [ ] 从区域切设施、强化、通讯录、普通地图再返回。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
