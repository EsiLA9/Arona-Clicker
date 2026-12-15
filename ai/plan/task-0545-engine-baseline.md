# Task 0545 · 受控回归集与隔离测试环境

状态：已完成

## 1. 任务目标与范围

让新检出工程可重放首批缺陷。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/task-0543|审查 0543]]。

## 2. 当前实现

归档测试依赖运行目录，旧 passiveStories 样本与当前权重和重复字段冲突，受控文件集和本地全量差异很大。下列路径按立项时的导入关系定位，注入与事件回调另按上述行为追踪。

- `scripts/archive-docs.mjs`
- `src/data-services/datapack/project-layout.ts`

## 3. 目标设计

把临时项目根、存储、时钟和随机源交给夹具持有。按协议版本分别断言旧样本迁移或拒绝，保留无效原件。

## 4. 施工方案

先隔离归档输出，再让受控测试仅依赖受控夹具，列明本地增强套件和浏览器条件，撤掉对开发目录的隐含读取。

## 5. 依赖与施工边界

可独立启动。保留领域服务现有直调入口和独立校验，跨层通过现有装配及只读合同接线。

直接后续为 [[ai/plan/task-0576-engine-accept|0576]]。

## 6. 验收标准

新目录和有历史数据的目录各跑一次，项目文件不被触碰。子进程未报告、跳过和断言失败分别列出，不能改期望吞错。

定向回归从 `npm test -- tests/tooling/archive-docs.test.ts tools/datapack-editor/ui/project-layout.test.ts` 开始。补上未覆盖的上述场景，记录迁移前后差异与未验范围。

## 7. 工作项

- [x] 先隔离归档输出，再让受控测试仅依赖受控夹具，列明本地增强套件和浏览器条件，撤掉对开发目录的隐含读取。
- [x] 让新检出工程可重放首批缺陷，完成调用方迁移与旧职责核对。
- [x] 新目录和有历史数据的目录各跑一次，项目文件不被触碰，复核其余验收场景。

## 8. 施工记录

2026-12-15　隔离 archive-docs 及其 work-structure 依赖，归档 CLI 在临时项目自身的 scripts 下运行。合法 passiveStories 夹具显式声明 repeatable，保留缺字段拒绝样本。将回归、全局货币夹具与其依赖纳入 Git 可见范围。隔离副本沿用已安装的依赖，未重新联网安装。 见 [[ai/initiatives/engine-pipeline/repairs|首批验证记录]]。
