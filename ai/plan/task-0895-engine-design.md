# Task 0895 · 主题计算与统计基础能力

状态：待处理

## 1. 任务目标与范围

维持稳定基础契约的复用，切断由主题和统计入口带来的上层依赖。

## 2. 当前实现

engine/theme-next、core/theme-*、stats 及相关契约为多个上层消费。

主责索引 0895 共 31 条。基准路径样本 `src/engine/contracts/color-runtime.ts`、`src/engine/contracts/color-unlock.ts`、`src/engine/contracts/stats.ts`。关联验证样本 `tests/engine/theme-next/color.test.ts`、`tests/engine/theme-next/foreground.test.ts`。

## 3. 目标设计

颜色计算、配方、统计规则只依赖稳定的值和输入，消费侧负责 DOM、存储及主题选择。保留公共基础层的合理高扇入。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。检查公共出口是否反向引用 UI、读模型或工厂，按所有权拆出真实共用的纯计算，去掉重复定义。记录保留的大型色表和声明理由。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/architecture-foundation/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0894，只以本项实际消费的既有成果为前置。沿用 scripts/check-architecture-boundaries.mjs 的已有保护，基础层不依赖产品实现。不得通过忽略内部引用或清空既有基线使检查通过。

## 6. 验收标准

tests/engine/theme、theme-next、progression 的输出与迁移前相同。主题计算和统计可在无 DOM 环境独立调用。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 检查公共出口是否反向引用 UI、读模型或工厂，按所有权拆出真实共用的纯计算，去掉重复定义。
- [ ] tests/engine/theme、theme-next、progression 的输出与迁移前相同。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
