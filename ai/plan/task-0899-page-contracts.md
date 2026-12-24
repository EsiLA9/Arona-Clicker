# Task 0899 · 页面契约、策略与具体注册分离

状态：待处理

## 1. 任务目标与范围

让写一个新页面时无需引用包含所有页面实现的注册表。

## 2. 当前实现

game-page-renderers.ts 同时定义 NextPageRefresh、NextGamePage、GamePageResolution、偏好读写与完整注册表。bind 参数包含 UIController。

主责索引 0899 共 2 条。基准路径样本 `src/ui/workspace/game-page-renderers.ts`。关联验证样本 `tests/ui/workspace/game-page-renderers.test.ts`。

## 3. 目标设计

类型与选择策略可独立测试，只有装配入口加载具体页面。宿主只见刷新、资源、绑定和释放协议，不依赖业务渲染代码。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。分离偏好适配、纯分流与静态装配。将 bind 所需能力由装配端提供，避免新契约反向引用宿主实现。保留 supports、普通回退和选择页正式身份。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/ui-contract-separation/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0898，只以本项实际消费的既有成果为前置。本组处理契约和消费者，宿主内部执行职责留给第三组。保留现有游戏命令、可见性与回执，禁止把宽对象改名再转交。

## 6. 验收标准

只导入 NextPageRefresh 不再引用具体注册表。用最小页面测试只绑定、只绘制、失败清理及未注册回退。重新计算混合 SCC。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 分离偏好适配、纯分流与静态装配。
- [ ] 只导入 NextPageRefresh 不再引用具体注册表。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
