# Task 0578 · 宿主唯一挂载与资源释放

状态：待验收

## 1. 任务目标与范围

关闭一个宿主时不影响同局其他窗口。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0539|审查 0539]]。

## 2. 当前实现

UIHostRegistry、bindEvents 和运行包订阅分别有不同寿命，0551 已处理游戏侧解绑。

- `src/ui/runtime/ui-host-registry.ts`，直接引用见 `src/ui/presentation/presentation-targets.ts`
- `src/ui/controller/controller-events.ts`，直接引用见 `src/ui/controller/controller.ts`

## 3. 目标设计

每个宿主一次挂载持有一组监听、观察器、异步工作和清理动作。重挂产生新代次；同一挂载重复初始化不得再次订阅。借来的 Runtime 和包库只解绑。

先使代次失效，再取消待处理工作，最后逆序释放资源。部分挂载失败也走同一清理路径。清理一项失败不能阻断其余释放。

## 4. 施工方案

迁移记录页与工作台，删除重复 bind、跨宿主全局清空和只查 DOM 连接状态的续写。保留宿主内独立栏目寿命。

## 5. 依赖与施工边界

可独立启动。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0579-ui-dispatch|0579]]、[[ai/plan/task-0583-ui-tree|0583]]、[[ai/plan/task-0597-ui-inspect|0597]]。

## 6. 验收标准

甲乙共享运行局，甲反复装卸后仅乙响应。挂载中途抛错无遗留，解绑后旧微任务零写入，重挂后一次事件只更新一次。

定向回归：`npm test -- tests/ui/controller/ui-host-lifetime.test.ts tests/ui/interaction/host-owned-portals.test.ts`。

## 7. 工作项

- [x] 统一挂载与清理所有权。
- [x] 覆盖重入、异常退出和双宿主。
- [x] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

- UIController 各自持有挂载寿命。重复 `mount` 不重新订阅、不再启动刷新计时器；销毁先失效再解除资源，已销毁对象不重用。同一 DOM 的再次装载使用新的 Controller。
- 工作台旧会话的工作文件读取、应用结果、微任务、状态监听按宿主或会话作废；Story 打开可以先查询作者文件；只读投影按工作副本与实际解析结果判新旧，不要求一个未打开的窗口借续写刷新来解开缓存。实际宿主创建后才消费该来源的变化。已启动的 Runtime 业务操作仍由 Runtime 完成，UI 销毁不篡改结果、不代替取消业务。借用同一 Runtime 的工作台共用一个作者检查点：首个暂停，最后一个离开才结束作者期；关闭自己的面板不清除另一个窗口的检查点。
- Hover、Toast、Modal 继续使用 body 浮层，但事件、计时和元素仅归各自所有；Escape 关闭最上层可见弹窗。静态 UIHostRegistry 仍保存 UI 定义，不作为动态资源仓库。入口自动保存监听解绑但不销毁借用的 Runtime／包库。
- 云端 real UIController / DOM 入口验证：双宿主订阅、重复挂载、部分失败和抛错清理、销毁后旧回调、同根新实例、共享局分别点击“返回游戏”、未授权保留工作台、迟到应用结果不重建。真实 Chromium 与 Windows 同口径复验单列，不用这组 DOM 测试冒充实机性能。


### e932e0c3 共享运行局复验修订

窗口不再拥有恢复开关，只持有一次性作者租约。共享运行实例按最后一份租约、当前运行意图及还有效的权威决定恢复；作者期显式停止不能被进入前的 running 覆盖。正式结束或普通替换先退役原局，旧窗口释放不能启动旧局或候选。只有明确的“续接当前测试”采用可以把合法的挂起转交给已发布的新局；新测试不会继承。

两宿主实测补齐返回、直接销毁、原先暂停、两个作者窗口、显式 stop、替换两种模式及生产退出回调顺序。检查幸存局真实帧增长，不把固定等待量作产品时限。原生 Chromium 复用原有作者包场景，正式替换后不再靠测试调用无归属的清除接口。
