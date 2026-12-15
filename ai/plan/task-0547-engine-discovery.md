# Task 0547 · 开发包发现与库登记保护

状态：已完成

## 1. 任务目标与范围

让失败、缺失和主动移除可区分。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/task-0531|审查 0531]]。

## 2. 当前实现

开发 glob 曾匹配零项，失败来源从登记与异步快照一并消失。下列路径按立项时的导入关系定位，注入与事件回调另按上述行为追踪。

- `src/ui/development/development-datapack-loader.ts`
- `src/data-services/datapack/pack-manager.ts`，直接引用见 `src/arona-clicker/runtime/runtime.ts` 第 11 行

## 3. 目标设计

发现返回枚举是否完整、可见来源及逐来源结果。包库只在完整扫描确认缺失时退登，保留失败来源最后可用版本与诊断。

## 4. 施工方案

先保护协调端，再一并修 glob 根和前缀裁切。UI 开发入口只交来源，不裁定删除，撤掉按成功列表求差。

## 5. 依赖与施工边界

可独立启动。保留领域服务现有直调入口和独立校验，跨层通过现有装配及只读合同接线。

直接后续为 [[ai/plan/task-0576-engine-accept|0576]]、[[ai/plan/task-0590-ui-adoption|0590]]。

## 6. 验收标准

两包一坏一更新，重启仍见坏包旧版且固定选择不漂移。完整空目录应退登，不完整空结果不删。用真实 Vite 构建核对资源键。

定向回归从 `npm test -- tests/data/datapack/pack-manager.test.ts tests/data/datapack/pack-source.test.ts` 开始。补上未覆盖的上述场景，记录迁移前后差异与未验范围。

## 7. 工作项

- [x] 先保护协调端，再一并修 glob 根和前缀裁切。
- [x] 让失败、缺失和主动移除可区分，完成调用方迁移与旧职责核对。
- [x] 两包一坏一更新，重启仍见坏包旧版且固定选择不漂移，复核其余验收场景。

## 8. 施工记录

2026-12-15　开发包根改到仓库 datapack-dev，Vite 内存构建确认 16 个资源键。启动传递枚举完整性与逐项问题。两来源一坏一更新后通过异步存储重建包库，坏包仍在、正常包已更新、启用与已采用快照保留。不完整空结果保留，完整空目录清理。 见 [[ai/initiatives/engine-pipeline/repairs|首批验证记录]]。
