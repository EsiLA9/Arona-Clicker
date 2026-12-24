# Task 0890 · 应用外壳与页面选择解除值环

状态：待处理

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

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 迁移 resolveAppRoute 与必要输入契约，更新所有调用和默认参数。
- [ ] 该三文件值环消失。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
