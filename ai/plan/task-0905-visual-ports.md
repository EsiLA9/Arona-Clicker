# Task 0905 · 视觉、主题与提示消费边界

状态：待处理

## 1. 任务目标与范围

让一个只读提示或局部主题工具不需要取得整个应用控制权。

## 2. 当前实现

controller-actions-theme、controller-actions-presentation、components/tooltip 及 presentation 组件消费大量上下文。

主责索引 0905 共 18 条。基准路径样本 `src/ui/components/presentation/card-picture.ts`、`src/ui/components/presentation/entity-presentation.ts`、`src/ui/components/presentation/entity-theme-options.ts`。

## 3. 目标设计

展示查询、控件调整和浮层宿主各自保留必要能力。只读内容模块不反向引用主控制器、具体编辑器或主题工具。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。按提示、展示卡、局部主题编辑分别收窄依赖。明确 Portal 的 opener 与释放权，保留图片加载错误处理、动态资源和预览取消。复算三个 UI 枢纽入边。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/ui-contract-separation/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0904，只以本项实际消费的既有成果为前置。本组处理契约和消费者，宿主内部执行职责留给第三组。保留现有游戏命令、可见性与回执，禁止把宽对象改名再转交。

## 6. 验收标准

真实页面切主题、浮层开关、缺图回退与编辑取消通过。提交剩余 UIController 消费者清单并落实后续任务编号。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 按提示、展示卡、局部主题编辑分别收窄依赖。
- [ ] 真实页面切主题、浮层开关、缺图回退与编辑取消通过。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
