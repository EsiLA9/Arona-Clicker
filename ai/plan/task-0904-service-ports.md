# Task 0904 · 系统页与存档操作端口

状态：待验收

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

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 复用 progress、pack 与正式采用入口，把必要反馈、页面有效性和刷新交给小接口。
- [x] 用 next-saves-page、next-datapack-integration 验证临时会话、失效预览、换页重绘与取消。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

- 正式进度与存储权仍由 Runtime 持有；UI 只从 progress 检查/写入/读取/重置授权入口，临时会话仍由已有 reset 命令处理。原 Legacy 顶栏、星图 CTA、Next Saves 真实消费者都经 `controller-service-ports.ts` 装配到 `SaveActionPorts`。每个 Controller 的单一端口实例持有共享执行互斥键；普通读写用原逻辑 surface token，正式重置保留原导航对象所有权判断，重绘不取消已接受写入。加载数据安装、恢复聊天历史、进入 game、重置返回星图和聚焦都经命名宿主动作完成。没有另建进度/存档副本或向组件传递运行时实例。
- `next-saves-actions.ts` 仅消费检查结果、变化订阅、保存/加载/重置动作及反馈、滚动位置、详情导航。保留 exact DurableHead 校验、临时会话、取消、重新检查和恢复。检查期间保留已有档案内容，读取/重置按钮暂时失效直到新检查结果到达；手动保存仍使用正式 progress 槽，不改变存档语义。
- `controller-actions-datapack.ts` 与 `next-datapack-page.ts` 都改接显式窄端口。原 `workspace/datapack-actions.ts` 进一步限制目录查询、实际包命令和 PackConfigurationSession 的草案操作；只拥有该页面选择及原会话，不提供 applyEnabledPacks、applyPackConfiguration、运行时切换等权限。正式采用仍由宿主 openWorkspaceAdoption 打开。文件、诊断、来源复核由实际宿主的命名入口负责；部件生命、页面逻辑归属、草案 revision、信号和迟到回执独立检查。换部件重绘可继续同一归属的文件/诊断工作，离开服务不能触发旧提交或选择新页。方法通过原对象动态调用，保留 this 与组件挂载后注入反馈/IO 的既有测试能力。
- `datapack-explorer.ts` 与 `datapack-management-view.ts` 是既有目录、渲染的只读投影，无直接控制器写权限；保留真实源码映射和消费者。 `datapack-workspace-state.ts` 仍只有产品 PackConfigurationSession 正式草案的公共出口，不建立第二份草案。UI 渲染内部重做属于后组。本组状态/页面协议入口见 0898/0899。
- 施工前 `next-saves-page`、`next-datapack-integration`、`next-settings-page` 共 17 项通过。施工中实际测试发现 IO 在挂载后注入时被早绑定绕过，以及刷新存档期间旧按钮过早可用；改成延迟调用、检查期间门控。原有 session-recovery 后半的迟到读档测试改成无 UIController 强转的真实窄替身，保留去重、错误、返回焦点断言。新增真实临时重置确认与已接受写入离开页面后照常完成、不得在设置页发布反馈的场景。
- 共享工作树最终定向命令：`node node_modules/vitest/vitest.mjs run tests/ui/workspace/next-saves-page.test.ts tests/ui/workspace/next-datapack-integration.test.ts tests/ui/controller/next-settings-page.test.ts tests/ui/controller/session-recovery.test.ts --maxWorkers=1 --silent --reporter=dot`；4 文件 20 项全通过。保留文件/诊断对同一页面重绘的延续后，另复跑 `tests/ui/workspace/author-diagnostic-review.test.ts` 与 `tests/ui/workspace/next-datapack-integration.test.ts`（同一 CLI 参数），2 文件 18 项全通过。当前静态值 SCC 检查为 0；无新增忽略项。尚未做真实浏览器、全量回归；待整组类型及文档、依赖检查，负责人体验验收。
