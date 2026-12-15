# Task 0550 · 世界恢复预检和训练状态保护

状态：已完成

## 1. 任务目标与范围

恢复失败后原局仍能继续。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/task-0535|审查 0535]]。

## 2. 当前实现

无效版本在拒绝前触发训练重置，成功路径多次 validateCursors。下列路径按立项时的导入关系定位，注入与事件回调另按上述行为追踪。

- `src/arona-clicker/runtime/runtime-save.ts`，直接引用见 `src/arona-clicker/runtime/runtime-game-instance.ts` 第 57 行
- `src/arona-clicker/runtime/runtime-game-instance.ts`，直接引用见 `src/arona-clicker/runtime/runtime.ts` 第 8 行

## 3. 目标设计

在隔离候选中解析版本、世界、内容依赖和游标，生成可安装结果。旧实例的重置、重绑只能发生在可提交之后。

## 4. 施工方案

先移动破坏性重置，再比较直调和嵌套入口的检查输入。只移除同一候选的重复校验，保留直调保护。

## 5. 依赖与施工边界

可独立启动。保留领域服务现有直调入口和独立校验，跨层通过现有装配及只读合同接线。

直接后续为 [[ai/plan/task-0559-engine-install|0559]]、[[ai/plan/task-0567-engine-resume|0567]]。

## 6. 验收标准

坏版本、坏游标与缺定义分别拒绝，原训练进度、世界和下一 Tick 不变。成功恢复一次重绑，记录校验次数。

定向回归从 `npm test -- tests/data/persistence/storage-save-version.test.ts tests/engine/core/game-instance.test.ts` 开始。补上未覆盖的上述场景，记录迁移前后差异与未验范围。

## 7. 工作项

- [x] 先移动破坏性重置，再比较直调和嵌套入口的检查输入。
- [x] 恢复失败后原局仍能继续，完成调用方迁移与旧职责核对。
- [x] 坏版本、坏游标与缺定义分别拒绝，原训练进度、世界和下一 Tick 不变，复核其余验收场景。

## 8. 施工记录

2026-12-15　将版本、游标、活动世界与当前区域检查及状态副本准备置于 beforeInstall 之前。两个保留进度的运行包切换入口提前检查候选位置。坏输入不重置训练，旧局下一 Tick 继续。合法读取重置一次，游标校验从三次降为两次，保留独立恢复入口的保护。未扩展至后续会话版本迁移。 见 [[ai/initiatives/engine-pipeline/repairs|首批验证记录]]。
