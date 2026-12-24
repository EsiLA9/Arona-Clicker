# Task 0900 · UIContext、查询与展示基础契约

状态：待处理

## 1. 任务目标与范围

让展示函数只通过最小输入获得一致、可测试的用户可见内容。

## 2. 当前实现

runtime/context.ts 的 commonUIContext、createUIContext、createNextUIContext 汇集游戏查询、格式化、展示与地图能力。

主责索引 0900 共 11 条。基准路径样本 `src/ui/presentation/avatar-renderer.ts`、`src/ui/presentation/character-facts.ts`、`src/ui/presentation/condition-presentation.ts`。

## 3. 目标设计

基础格式化、只读事实和场景投影可分别消费。只读模板不要求完整游戏写口、应用控制器或全局 DOM。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。按消费者核对 context 与 presentation 之间的 10 文件混合环。拆下稳定参数形状，保留顶层组装。角色事实、头像、条件与资源回退各只取得必要输入。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/ui-contract-separation/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0899，只以本项实际消费的既有成果为前置。本组处理契约和消费者，宿主内部执行职责留给第三组。保留现有游戏命令、可见性与回执，禁止把宽对象改名再转交。

## 6. 验收标准

构造纯展示样本无需真实 UIController。对照 Legacy、Next、空进度和局部主题，报告实际解除的反向依赖。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 按消费者核对 context 与 presentation 之间的 10 文件混合环。
- [ ] 构造纯展示样本无需真实 UIController。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
