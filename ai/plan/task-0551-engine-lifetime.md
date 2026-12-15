# Task 0551 · 应用会话所有权与订阅释放

状态：已完成

## 1. 任务目标与范围

让会话退出和装配中断均可安全重入。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/task-0531|审查 0531]]。

## 2. 当前实现

connectPackConfiguration 的旧会话回调可在外借包库复用时继续执行。下列路径按立项时的导入关系定位，注入与事件回调另按上述行为追踪。

- `src/app/runtime-bootstrap.ts`，直接引用见 `src/main.ts` 第 7 行
- `src/app/pack-configuration.ts`，直接引用见 `src/app/runtime-bootstrap.ts` 第 7 行
- `src/ui/controller/controller.ts`，直接引用见 `src/ui/development/area-map-demo.ts` 第 3 行

## 3. 目标设计

应用记录自己建立的释放函数和创建顺序。借入库仅解绑，拥有的服务按逆序退出。重复释放无副作用。

## 4. 施工方案

从配置订阅接线开始覆盖异常中断和正常 dispose，再检查重启入口，去掉通过清空外部监听实现退出的依赖。

## 5. 依赖与施工边界

可独立启动。保留领域服务现有直调入口和独立校验，跨层通过现有装配及只读合同接线。

直接后续为 [[ai/plan/task-0559-engine-install|0559]]。

## 6. 验收标准

同库连续装配两次，变更后旧会话0次、新会话1次，第三方监听仍在。中途抛错与二次释放后也成立。

定向回归从 `npm test -- tests/engine/core/game-instance.test.ts tests/data/datapack/pack-manager.test.ts` 开始。补上未覆盖的上述场景，记录迁移前后差异与未验范围。

## 7. 工作项

- [x] 从配置订阅接线开始覆盖异常中断和正常 dispose，再检查重启入口，去掉通过清空外部监听实现退出的依赖。
- [x] 让会话退出和装配中断均可安全重入，完成调用方迁移与旧职责核对。
- [x] 同库连续装配两次，变更后旧会话0次、新会话1次，第三方监听仍在，复核其余验收场景。

## 8. 施工记录

2026-12-15　Runtime 记录经自己建立的库订阅，解绑与 dispose 均可重复调用。应用装配失败释放运行环境，启动失败清理已挂载 UI。共用库变更后旧会话零次、新会话和第三方各一次。异常装配与重复退出回归通过。 见 [[ai/initiatives/engine-pipeline/repairs|首批验证记录]]。
