# Task 0895 · 主题计算与统计基础能力

状态：待验收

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

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 检查公共出口是否反向引用 UI、读模型或工厂，按所有权拆出真实共用的纯计算，去掉重复定义。
- [x] tests/engine/theme、theme-next、progression 的输出与迁移前相同。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

- 原本 types/theme 和 theme-next/types 互相读取；Scheme 为描述计算结果又去取 slots、recipe-params 和 recipe 实现里的类型。现在作者声明与运算共读 contracts/theme-palette 的名称、范围和色槽形状；Scheme、配方输入、选色与解析结果归 theme-next/types，求解文件只消费这些类型。两个 UI 配方消费者不再从计算实现取类型。没有重复定义染色规则。
- 31 条主责路径按类别核查：颜色运算、衍生配方、对比度、主题默认值、装饰与色板文档有独立算法/取值意义，均保留；统计的状态读取、计数和分域归属既已独立，未为缩短行数再拆。颜色组装备与解锁端口保持最小能力。公式和角色/状态参数表逐项值不变。基础层无 DOM 或浏览器存储依赖，场景与偏好仍由消费侧提供。
- 迁移前后使用同一组 20 套 98 项（含 tests/engine/theme、theme-next、progression），均通过，运行环境为 Node；未把这项结果当作主题画面人工验收。作者协议生成器核对：48 个根字段，1237 个节点，源文件索引有变，节点及语义内容一致。
