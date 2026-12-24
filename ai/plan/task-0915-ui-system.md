# Task 0915 · 系统服务呈现与应用门面收尾

状态：待处理

## 1. 任务目标与范围

让新增系统页或更换详情投影不必继续扩大 UIController。

## 2. 当前实现

service-workspace、next-records-page、next-story-workspace、经济与系统各页现已注册，主控制器仍与具体场景有交叉。

主责索引 0915 共 29 条。基准路径样本 `src/ui/columns/authored-story-catalog.ts`、`src/ui/columns/inventory-effects.ts`、`src/ui/columns/story-navigation.ts`。关联验证样本 `tests/engineering-modularization/next-records-browser-state.test.ts`、`tests/engineering-modularization/next-story-workspace-directory.test.ts`。

## 3. 目标设计

服务页自行组合业务查询和绑定，UIController 只保留必要公开门面。共享格子、详情及历史使用不扩大服务依赖。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。核查设置、存档、包、记录、故事、背包、商店与抽取真实入口。把剩余非编辑器业务处理交还所属模块。统计 Controller 剩余成员、入边及转交给编辑器和作战的责任。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/ui-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0914，只以本项实际消费的既有成果为前置。保留 0879–0887 的挂载、资源、滚动与刷新行为。外层负责安排时机，内层拥有具体操作。不能通过传回整份 Controller 完成拆分。

## 6. 验收标准

从设置和 HUD 两条路径进入服务。对照局部刷新成本、滚动与动作回执。用最小测试页验证无需增加控制器分支，交付迁移后职责表。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 核查设置、存档、包、记录、故事、背包、商店与抽取真实入口。
- [ ] 从设置和 HUD 两条路径进入服务。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
