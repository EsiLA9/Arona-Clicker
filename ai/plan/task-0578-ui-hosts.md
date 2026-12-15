# Task 0578 · 宿主唯一挂载与资源释放

状态：待处理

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

定向回归从 `npm test -- tests/ui/controller/ui-host-registry.test.ts tests/ui/controller/controller-events.test.ts` 开始。

## 7. 工作项

- [ ] 统一挂载与清理所有权。
- [ ] 覆盖重入、异常退出和双宿主。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
