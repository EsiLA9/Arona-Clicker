# Task 0904 · 系统页与存档操作端口

状态：待处理

## 1. 任务目标与范围

使存档和数据包的异步操作只接触有效页面与授权用例。

## 2. 当前实现

controller-save、next-saves-actions、controller-actions-datapack 与 workspace/datapack-actions 处理持久化、草案和切换。

主责索引 0904 共 10 条。基准路径样本 `src/ui/controller/controller-actions-datapack.ts`、`src/ui/controller/controller-save.ts`、`src/ui/controller/next-saves-actions.ts`。关联验证样本 `tests/ui/controller/next-settings-page.test.ts`、`tests/ui/workspace/next-datapack-integration.test.ts`。

## 3. 目标设计

将存档动作与数据包动作的读口、能力检查、异步提交和有效页面判断分别表达。调用方无权直接切换整个运行实例。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。复用 progress、pack 与正式采用入口，把必要反馈、页面有效性和刷新交给小接口。前后检查旧会话上的迟到回执、取消和重试路径。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/ui-contract-separation/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0903，只以本项实际消费的既有成果为前置。本组处理契约和消费者，宿主内部执行职责留给第三组。保留现有游戏命令、可见性与回执，禁止把宽对象改名再转交。

## 6. 验收标准

用 next-saves-page、next-datapack-integration 验证临时会话、失效预览、换页重绘与取消。没有从组件写存储或新建私有状态副本。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 复用 progress、pack 与正式采用入口，把必要反馈、页面有效性和刷新交给小接口。
- [ ] 用 next-saves-page、next-datapack-integration 验证临时会话、失效预览、换页重绘与取消。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
