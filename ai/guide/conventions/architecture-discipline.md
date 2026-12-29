# ai/guide/conventions/architecture-discipline — 架构边界

> 本文回答：功能跨层实现时，应保持哪些稳定的依赖与状态边界。

## 稳定边界

- 产品业务状态写入集中经 `StateMutationService`；Engine 只依赖最小写入 Port，不依赖 AronaClicker 服务实现。
- 跨系统联动优先通过 EventBus、Trigger、Effect 或 Affector 契约连接，避免在组合门面集中硬编码业务反应。
- 新增运行时事件时登记 `EVENT_CATALOG`，并核对发布者与订阅者。
- 新机制优先由 Datapack 声明；改变 Schema 字段后同步生成的编辑器协议。
- UI 组件消费 `GameReadModel` / `UIContext`；用户命令经 Controller 与 `GameCommands` 进入产品 Runtime。
- 新状态字段先确定 global、per-Init snapshot 或 per-Init current 的生命周期归属。
- 基础 `src/data-services/` 不反向依赖 UI、产品内容、测试数据或旧存档实现。
- 存档结构改动不编写迁移兼容层；按项目清档策略处理版本不兼容。实际删除用户存档需要对应授权。

帧数由 `src/arona-clicker/state/state-mutation-service.ts` 的 `enterFrame` 在工作稿内推进。`src/engine/system/tick-system.ts` 的 `settleSequential` 校验当前帧并结算生产。

## 检查入口

- `npm run check:architecture`：静态检查基础层 import 边界。
- `npm run check:docs`：文档路径与路由检查，不判定语义新旧。

系统职责和 Runtime 组合见 [[system-composition]]。

## 变更时核对的行为

- 玩家界面改**显示内容**先看页面 renderer、局部刷新与返回位置；改**玩家动作**从页面实际绑定追到窄命令。不要把整个 UIController 再传进字段、卡片或渲染器。不同页面共用的接口不能反向导入这些页面的实现。
- 作者工具先判断读取的是基线、上次可运行版本还是当前工作稿；切换查看来源不改变持久化内容。预览使用独立会话。关闭、撤权、失败保留草案均从实际持有者处理，并测试迟到的旧操作。
- 正式引擎先区分“准备结果”和“提交”。交易和发奖只在原提交点生效，随机数的消费顺序、失败状态和回执都属于产品行为。地图规划器不能兼作存档校验器。
- 工程入口：八组结构与例外（[[ai/archive/README|归档]] `initiatives-20261229/architecture-convergence/architecture-report.md`）、按路径找负责人（[[ai/archive/README|归档]] `initiatives-20261229/architecture-convergence/file-coverage.md`）。新增模块先查相邻真实消费者；量化指标用于发现新耦合，不是压短代码或引入统一服务定位器的理由。
