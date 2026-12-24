# Task 0910 · 页面渲染、区域挂载与原生过渡

状态：待处理

## 1. 任务目标与范围

保证页面构造失败和快速切换时仍只有一套有效交互与绘制资源。

## 2. 当前实现

renderApp、NextPageHost、next-play-scene、next-play-motion 与 next-region-patch 同时参与页面构造和保留。

主责索引 0910 共 11 条。基准路径样本 `src/ui/components/shared/workspace-frame.ts`、`src/ui/controller/next-pipeline.ts`、`src/ui/workspace/next-page-host.ts`。关联验证样本 `tests/ui/interaction/host-owned-portals.test.ts`、`tests/ui/workspace/next-game-page-handoff.test.ts`。

## 3. 目标设计

页面准备、提交、局部修补、过渡及释放通过已有宿主协调。Controller 只发起一次有效渲染请求，不分派业务控件。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。梳理 detached 准备及失败回滚，收回宿主层仍残留在 renderApp 的逻辑。核对 Portal、事件、旧快照与最新导航覆盖，清退重复挂载。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/ui-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0909，只以本项实际消费的既有成果为前置。保留 0879–0887 的挂载、资源、滚动与刷新行为。外层负责安排时机，内层拥有具体操作。不能通过传回整份 Controller 完成拆分。

## 6. 验收标准

next-game-page-handoff、next-play-motion 与真实快速返回验证单一有效 DOM。无动画路径等价，失败仍可操作，重复进入无事件倍增。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 梳理 detached 准备及失败回滚，收回宿主层仍残留在 renderApp 的逻辑。
- [ ] next-game-page-handoff、next-play-motion 与真实快速返回验证单一有效 DOM。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
