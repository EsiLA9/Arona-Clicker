# Task 0896 · 数据声明、Registry 与验证职责

状态：待处理

## 1. 任务目标与范围

让包内容的结构验证可以脱离游戏实例与具体编辑器运行。

## 2. 当前实现

data-services/contracts、definition、normalization、registry 和 validation 共同处理内容定义与校验。

主责索引 0896 共 63 条。基准路径样本 `src/data-services/contracts/affection-config.ts`、`src/data-services/contracts/area-map.ts`、`src/data-services/contracts/chara-profile.ts`。

## 3. 目标设计

把声明形状、纯定义解析、索引组装与校验入口分开。查询侧不依赖编辑 UI 或产品运行实例，写入和校验规则有明确入口。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。追一条故事、地图和实体定义从输入到注册链。消除跨域回路，按原依赖顺序组合独立校验器。分清通用定义校验与运行中合法性检查。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/architecture-foundation/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0895，只以本项实际消费的既有成果为前置。沿用 scripts/check-architecture-boundaries.mjs 的已有保护，基础层不依赖产品实现。不得通过忽略内部引用或清空既有基线使检查通过。

## 6. 验收标准

有效包结果、错误路径与诊断顺序保留。覆盖重复 ID、失效引用、缺资源及正常包，确认现有 Schema 与内容数据无意外变化。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 追一条故事、地图和实体定义从输入到注册链。
- [ ] 有效包结果、错误路径与诊断顺序保留。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
