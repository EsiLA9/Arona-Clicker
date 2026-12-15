# Task 0599 · 资源接入与工作台工具完整退出

状态：待处理

## 1. 任务目标与范围

用一次新增和一次撤出检验工作台是否真正可扩展。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0543|审查 0543]]。

## 2. 当前实现

已有工具注册、专用面板和实体字段配置同时存在，单看注册表无法知道新增类型还要改多少个分派点。

- `src/ui/workspace/entity-routes.ts`，直接引用见 `src/ui/workspace/editor-workbench.ts`
- `src/ui/workspace/editor-workbench.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/workspace/entity-settings.ts`，直接引用见 `src/ui/controller/controller.ts`

## 3. 目标设计

选一个现行协议下未接入的资源，复用 0503 类型配置与已有 Provider，完成发现、打开、编辑、校验、保存、重开与错误跳转。记录领域专用代码和公共层修改清单。

再撤掉一个受控工具，覆盖已打开实例、未完成请求、收藏、历史、快捷入口和未保存输入。先处理保存或取消，退出后释放栏位，失效目标可解释，其他工具继续可用。

## 4. 施工方案

沿真实注册路径安装和移除测试样本。发现按类型复制工作台或分散判断时，把分派收回相应注册点。清除旧工具运行导入，保留现行生成与验证能力。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0575-engine-schema|0575]]、[[ai/plan/task-0582-ui-providers|0582]]、[[ai/plan/task-0587-ui-fields|0587]]、[[ai/plan/task-0590-ui-adoption|0590]]、[[ai/plan/task-0591-ui-diagnostics|0591]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0600-ui-accept|0600]]。

## 6. 验收标准

新增无需复制外壳、树、保存队列或撤销栈。取消退出保留原稿，确认后旧命令不可执行，迟到结果无法复活工具。重载无幽灵入口，其他工具仍能保存。

定向回归从 `npm test -- tests/engineering-modularization/workbench-registration.test.ts tests/engineering-modularization/entity-panel.test.ts` 开始。

## 7. 工作项

- [ ] 提交接入差异与领域扩展说明。
- [ ] 演练有脏稿退出、重开和依赖清理。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
