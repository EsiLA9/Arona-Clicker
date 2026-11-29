# docs-830/02-data-and-state/datapack-and-registry — Datapack 与 Registry

本文回答：声明式内容如何成为 Runtime 可查询的定义。

## 内容进入运行时

```text
Datapack 定义 → 包应用计划 → Registry 校验并合并 → 领域服务查询定义
```

Datapack 汇集角色、世界、剧情、经济等内容定义。应用装配创建 `PackageLibrary`，由它拥有底层 `PackManager`、包记录、已接受配置和串行快照写入。整库替换在启动恢复阶段完成。Settings 和 Workbench 读写应用持有的 `PackConfigurationSession` 草案，各自保存展示选择。应用确认锁从接受确认开始，覆盖进度保存与 Runtime 切换。已应用的运行内容和包库快照落盘分别回报。`Registry` 校验有效定义和引用，并提供按 ID 查询的表和关系索引。实现入口为 `src/app/runtime-bootstrap.ts`、`src/data-services/datapack/package-library.ts` 与 `src/arona-clicker/services/runtime/pack-configuration-session.ts`。

```mermaid
flowchart LR
  PACK[Datapack] --> PM[PackManager]
  PM --> RT[AronaClickerRuntime]
  RT --> REG[Registry]
  REG --> SVC[Engine 与领域服务]
```

## 边界

- Datapack 描述可装载内容；它不负责执行游戏行为。
- Registry 管理已装载定义与查询索引；具体规则由 Engine 或领域服务消费。
- Runtime 协调启用包、校验和重载，使包选择与当前 Registry 保持一致。

## 装载阶段

1. `GameInstance.init()` 创建候选 `Registry`，按启用顺序预检整组 Datapack 和地图引用。
2. 正式初始化时，`Registry.load(datapack)` 校验当前包与已加载定义之间的引用，再把各定义表合并入 Registry。
3. 全部包加载后，Runtime 再统一核验角色、商店、标签、地图等跨包引用，并把已装载定义交给数值、效果、触发和领域服务。

Registry 是运行期查询表，不是内容编辑器或存档。定义一般通过 Registry 的类型化表和索引查找；玩家进度则保存在 PlayerState，不能把包内定义的变化当成玩家状态更新。

## 一个包从选择到生效

假设玩家在包库中启用一个已安装包，包记录存在并不意味着它已经进入游戏：PackManager 先确定启用集和顺序，检查依赖与冲突；Runtime 再为候选定义建立 Registry 并校验。只有应用成功后，新的定义和图片资源才成为运行时内容。草案配置的预校验失败不会改变正式启用集；reload 失败时，应用流程尝试恢复此前运行时快照，且不提交草案启用集。

`tests/data/datapack/pack-manager.test.ts` 的“草案校验失败时不改变正式启用集”和“草案应用 reload 失败时保留旧正式启用集”分别覆盖这两种情况。诊断时应区分：**包已安装、包被选中、定义已成功应用**是三个不同状态；具体加载失败信息从 PackManager 校验和 Runtime 应用结果查起。

| 数据类型 | 例子 | 主要消费者 |
| --- | --- | --- |
| 世界定义 | Init、Area、Spot | `InitService`、`SpotService`、可见性系统 |
| 业务定义 | 角色、商店、卡池、剧情入口 | 对应领域服务 |
| 引擎声明 | Funclet、Affector、Trigger | Engine 与 Runtime 反应器 |

主要源码：`src/data-services/contracts/datapack.ts`、`src/data-services/datapack/pack-manager.ts`、`src/data-services/registry/registry.ts`、`src/arona-clicker/runtime/runtime.ts`。相关测试见 `tests/data/datapack/pack-manager.test.ts`、`tests/engine/runtime-content/registry.test.ts`。

继续阅读：[[startup-and-runtime]]、[[state-and-events]]。
