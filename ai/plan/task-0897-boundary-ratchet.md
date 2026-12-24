# Task 0897 · 接入架构检查和增量约束

状态：待验收

## 1. 任务目标与范围

把增量治理放进现有工程命令，保证旧问题逐步减少且不会悄悄复发。

## 2. 当前实现

新增结构报告尚需与已有 check:architecture 配合，后续七组会连续改变图。

本项按跨文件调用链或大文件内部职责分片，与路径主责清单交叉核对。

## 3. 目标设计

建立渐进式约束。对新增值环、契约反向引用和越层依赖给出明确失败路径。既存混合环与体积异常按指纹追踪，大小本身只报警。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。把 0889 的分析接到已有命令，区分产品、测试与原型图。基线按稳定路径和边保存，迁出后删除旧豁免。用最小正反例验证检查，不默认自动接受新值。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/architecture-foundation/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0896，只以本项实际消费的既有成果为前置。沿用 scripts/check-architecture-boundaries.mjs 的已有保护，基础层不依赖产品实现。不得通过忽略内部引用或清空既有基线使检查通过。

## 6. 验收标准

运行 npm run check:architecture 与相应测试。能指出具体引入边和来源行，已消除的两个值环复发可被拦截，合法工厂与声明文件不会被误判。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 把 0889 的分析接到已有命令，区分产品、测试与原型图。
- [x] 运行 npm run check:architecture 与相应测试。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

已完成接入与自测，待负责人验收。

- 原 scripts/check-architecture-boundaries.mjs 的 Engine/Data Services、工作台、Map Projection、UI 端口和 rawGame AST 保护保留；叠加 scripts/architecture/ratchet.mjs 使用真实解析边、来源行和稳定指纹，不依赖产品实现。删除已经不存在的 engine/image 两旧转发豁免；与 0889 的完整历史基准分离的 scripts/architecture/ratchet-baseline.json 保存现存旧边。
- 值 SCC 一律阻断。在 b1796308 隔离基准直接调用 evaluateRatchet，恰好报告两条已知 value 循环并输出完整来源行路径，说明恢复原始环不能因历史基准而放行。当前施工工作树（935 产品文件、20 混合 SCC、0 值 SCC）npm run check:architecture 实际通过；额外警示 UI 混合环变化与大文件，未把警告当作行为失败。程序集和声明不被误判为值环。
- 运行 npm test -- tests/tooling/architecture-atlas.test.ts --maxWorkers=1（1 文件/3 用例通过）；运行 npm run report:architecture -- --compare ai/initiatives/architecture-foundation/baseline/atlas.json.gz --prune-ratchet，混合环旧指纹 640→543，14 条后续产品域旧反向引用豁免尚未消除。新的 Engine 反向边禁止复发。该显式命令只收缩旧豁免，不接受新增边；后续工程组每组完成后应再次执行。
- 未验项：全仓后续迁移尚未发生，混合 SCC 先作为复核提示；剩余旧反向边移出后需继续收缩基线，最终由 0958–0962 确定整体目标。
