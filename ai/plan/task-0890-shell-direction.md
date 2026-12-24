# Task 0890 · 应用外壳与页面选择解除值环

状态：待验收

## 1. 任务目标与范围

让 Area 行为可以独立解析当前路由，无需装载全部页面及渲染器。

## 2. 当前实现

game-page-renderers.ts 载入 bindNextAreaActions，后者从 app-shell.ts 取 resolveAppRoute。renderAppShell 的默认参数再调用 selectGamePage。

主责索引 0890 共 2 条。基准路径样本 `src/ui/components/shared/app-shell.ts`、`src/ui/controller/controller-actions-next-area.ts`。

## 3. 目标设计

让路由计算独立于组件和页面实现表。外壳消费已解析的决议，默认 Legacy 描述不引入注册表，页面具体装配仍集中在一处。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。迁移 resolveAppRoute 与必要输入契约，更新所有调用和默认参数。对照 workspace-router.ts 的现行优先级，原位置不保留会拉回实现的值转导。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/architecture-foundation/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0889，只以本项实际消费的既有成果为前置。沿用 scripts/check-architecture-boundaries.mjs 的已有保护，基础层不依赖产品实现。不得通过忽略内部引用或清空既有基线使检查通过。

## 6. 验收标准

该三文件值环消失。无显式决议的调用、Next 可用、明确选择 Legacy、自然回退与返回均保留结果，覆盖 game-page-renderers 与 next-game-page-handoff。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 迁移 resolveAppRoute 与必要输入契约，更新所有调用和默认参数。
- [x] 该三文件值环消失。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

- 状态所有者仍为 UIController 的 PanelState 与 WorkspaceNavigationState；新 `src/ui/workspace/app-route.ts` 仅以结构化的 AppRouteInput 读取导航、服务与必要实例标识，直接调用原 `resolveCurrentWorkspaceRoute`，不读取或写入其他面板状态。旧 route 的服务/工作区优先级、编辑器/Area/Map/Gacha 等特例不变。
- `app-shell.ts` 保留 PanelState 等现存协议及外壳渲染，接收调用方已选择的 Next/Legacy 决议；未显式提供决议时直接构造 Legacy 描述，不加载页面注册表。删除旧 resolveAppRoute 定义而不保留值转导。Area 绑定及正式 Controller 改导新入口，六个集成测试消费者同步改入口；Next 注册表的装配、supports、回退和页面绑定均未移动或改写。
- 改前：新增默认 Legacy 渲染与路由优先级特征测试，`game-page-renderers` 9 项、`next-game-page-handoff` 1 项通过。改后：`npm test -- tests/engineering-modularization/game-num-invalidation.test.ts tests/ui/workspace/game-page-renderers.test.ts tests/ui/workspace/next-game-page-handoff.test.ts tests/ui/workspace/next-area-page-integration.test.ts --maxWorkers=1` 共 4 文件 30 项通过；覆盖真实 Next 挂载、主动选 Legacy、能力缺失回退、失败后路由/面板/浮层保留、Area 返回。其后改用真实 PanelState 类型固定测试样本，另复跑前述 renderer 和 handoff、数字回归及 profile（4 文件 31 项全通过）。
- 0889 atlas 在同时施工的工作树实测 product 与 legacy917 均为 0 个静态值 SCC；旧 app-shell → game-page-renderers → controller-actions-next-area → app-shell 的两条相邻值边都移除。尚未进行实际浏览器、全量回归和后续 UI 类型协议整改，负责人验收留待整组。
