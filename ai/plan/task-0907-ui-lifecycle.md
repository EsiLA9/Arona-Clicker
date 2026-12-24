# Task 0907 · 应用启停、订阅与失效管理

状态：待处理

## 1. 任务目标与范围

让切换实例时旧会话的所有订阅与延迟工作都能安全结束。

## 2. 当前实现

controller-core、controller-events 和 UIController.start/destroy 涉及订阅、重置、延迟回调与宿主交接。

主责索引 0907 共 3 条。基准路径样本 `src/ui/controller/controller-core.ts`、`src/ui/controller/controller-events.ts`。关联验证样本 `tests/ui/controller/ui-host-lifetime.test.ts`。

## 3. 目标设计

应用会话持有启停和释放，领域订阅按功能注册，事件接收方只拿所需能力。重复释放不污染下一代实例。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。按游戏、剧情、资源、编辑器等分组接管事件。核对微任务失效、异常清理和同通道运行校验。保留事务观察期间的限制。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/ui-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0906，只以本项实际消费的既有成果为前置。保留 0879–0887 的挂载、资源、滚动与刷新行为。外层负责安排时机，内层拥有具体操作。不能通过传回整份 Controller 完成拆分。

## 6. 验收标准

重建、销毁后迟到事件、重复绑定和局部订阅失败均有测试。核对 ui-host-lifetime，没有多次消费或残留更新。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 按游戏、剧情、资源、编辑器等分组接管事件。
- [ ] 重建、销毁后迟到事件、重复绑定和局部订阅失败均有测试。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
