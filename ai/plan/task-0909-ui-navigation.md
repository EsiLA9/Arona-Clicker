# Task 0909 · 路由、返回与选择页协调

状态：待处理

## 1. 任务目标与范围

把玩家来源、工作区返回和星图内部历史的职责分清。

## 2. 当前实现

workspace-router、controller-panels、SelectorPage 与总控制器共同处理路由、星图及返回。

主责索引 0909 共 15 条。基准路径样本 `src/ui/components/inventory/global-enhancement-select.ts`、`src/ui/components/navigation/selector-graph.ts`、`src/ui/components/navigation/selector-page.ts`。关联验证样本 `tests/ui/controller/lobby-selector-mount.test.ts`、`tests/ui/workspace/dev-navigation-routing.test.ts`。

## 3. 目标设计

导航管理拥有来源及恢复决定。星图保留镜头和图历史，页面只发出意图。启动页、游戏页和选择页的正式身份一致。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。归并入口、关闭、替换和返回分支。沿 settings、saves、datapack、全局强化、概览与游戏恢复逐条改接，移除重复来源字段。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/ui-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0908，只以本项实际消费的既有成果为前置。保留 0879–0887 的挂载、资源、滚动与刷新行为。外层负责安排时机，内层拥有具体操作。不能通过传回整份 Controller 完成拆分。

## 6. 验收标准

直接进入、逐级取消、返回游戏、切进度和启动无来源皆正确。星图缩放留在原宿主，不用 DOM 修正渲染身份。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 归并入口、关闭、替换和返回分支。
- [ ] 直接进入、逐级取消、返回游戏、切进度和启动无来源皆正确。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
