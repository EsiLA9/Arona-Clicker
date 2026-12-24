# 架构基线、值环与基础层边界

## 预期结构与结项依据

从两个可复现的值环切入，同时处理混合图中的基础层大环。最终应用外壳只接收页面决议，GameNumSystem 负责构建次序，投影可使用构图能力，构图只依赖节点规则与失效能力。契约、基础值、表达式读取、效果执行、数据验证的依赖始终指向必要的更小协议。

- 全仓指标可在本机复跑。静态值边、纯类型边、重导出和动态边分别可追踪。保留与原始 917 文件口径的可比视图，另给完整清单。
- 类型图重塑以真实 SCC 和回路证据决定先后。基础层的公共出口供外部使用，内部叶子直达所属定义。高扇入本身无需整改。
- 生产约束与审查提示分开。两个已知值环在本组内消失，构建和投影调用顺序不变。新检查必须能在反例上失败，在合法样本上通过。

## 施工边界

沿用 scripts/check-architecture-boundaries.mjs 的已有保护，基础层不依赖产品实现。不得通过忽略内部引用或清空既有基线使检查通过。

先读 [[ai/initiatives/architecture-foundation/night-run|夜间施工总纲]]，按 [[ai/initiatives/architecture-foundation/coverage|TS 主责清单]] 的编号核查。正文给出最终责任和验收场景。允许自主调查后调整私有结构与切分粒度，保留稳定对外行为。完成后继续 [[ai/initiatives/ui-contract-separation/README|UI 状态、页面协议与最小能力]]。

## 模块切片

- [[ai/plan/task-0889-ts-atlas|0889 · 全仓 TS 清单、依赖基线与可复跑审计]]
- [[ai/plan/task-0890-shell-direction|0890 · 应用外壳与页面选择解除值环]]
- [[ai/plan/task-0891-num-direction|0891 · GameNum 构建、投影与失效解除值环]]
- [[ai/plan/task-0892-engine-contracts|0892 · Engine 协议与工厂的反向引用]]
- [[ai/plan/task-0893-engine-evaluation|0893 · 表达式、Extra 与读取依赖分层]]
- [[ai/plan/task-0894-engine-execution|0894 · 效果、事件、可见性与 Tick 边界]]
- [[ai/plan/task-0895-engine-design|0895 · 主题计算与统计基础能力]]
- [[ai/plan/task-0896-data-contracts|0896 · 数据声明、Registry 与验证职责]]
- [[ai/plan/task-0897-boundary-ratchet|0897 · 接入架构检查和增量约束]]
