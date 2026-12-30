# Task 1275 · 按新来源规则重建回归样本

状态：待验收

## 1. 任务目标与范围

按当前准入要求更新相反的旧预期，完整保留隔离、失败和历史保护。

## 2. 当前实现

author-unadopted-source、neo-world-deletion-fence、neo-world-author-relations、旧 1249、1259、1261 样本曾依赖未采用作者包。

## 3. 目标设计与施工方案

构造已加载可编辑 A、库内同 Mod 未加载 B、已配置未采用 C、已加载依赖 D，以及 A 的未采用字段改动。对比冷开、尝试越界、成功换包、失败换包、重新进入；同时观察文件字节、运行 Registry、实际读取与索引。

### 施工复核要点

先列旧断言→替代场景→保留保护的对照表。只替换允许未加载整包进入编辑器的前提。需要 B 可写的场景先正式采用 B，再修改其尚未采用的字段。保留独立事务失败、冲突取消、回执归属、历史精确只读、旧键零操作及运行状态不变断言。采用前后分别取基准，不把主动采用造成的变化误算为编辑副作用。

## 4. 依赖与施工边界

1272–1274。遵循 [[ai/initiatives/editor-preflight/README|来源隔离与交接复验]]，禁止提前退役或修改用户原始存档。

## 5. 验收标准

未加载拒绝与已加载成功必须成对出现。未采用的工作稿可保存，未加载的整包不可编辑。重做试播、导出、导入后正式采用再打开。禁止删断言、跳过原风险或修改测试期望来掩盖回归。

## 6. 工作项

- [x] 按新来源规则重建回归样本
- [x] 记录实际修订、验证入口、结果及未覆盖项

## 7. 施工记录

2026-12-30 阶段检查点，接续 3eeb671e。样本调整与保留的约束如下。

| 原场景 | 现行样本 | 必须保持 |
| --- | --- | --- |
| 未采用的同 Mod 副本直接进入编辑器 | author-unadopted-source 正式切换 A、B，另留未采用 C | 未加载拒绝、同记录未采用工作稿可保存、切回恢复 |
| 包库内任意两个编辑包切换诊断 | pack-maintenance-entry 与 author-maintenance-tool 正式采用两个不同 Mod，保留未采用同 Mod 副本作反例 | 入口与查询一致、旧挂载释放、布局不变 |
| 未采用的旧草稿触发保存冲突 | r1-regressions-adoption-failures 在存储层等待建立副本 | 保存失败保留输入并阻止采用 |
| 地图引用以当前修订即时模拟 | neo-map-node-edit 固定工作稿快照后推进修订 | 旧索引拒绝改名与删除，新索引核验外部引用 |

全仓 tsc --noEmit 通过。中途全量 resume1275 为 1582 通过、7 失败、18 跳过。地图和两项维护工具样本已修复。Story 两项历史就绪等待单跑通过，未改断言或超时。最终复跑命令如下。

    node node_modules/vitest/vitest.mjs run author-version-provider-targets.test pack-maintenance-entry.test author-maintenance-tool.test neo-map-node-edit.test --maxWorkers=1

四文件 15 项通过，无跳过。另跑包准入、关系、IndexedDB 与文件持久化 15 项通过，Chromium 一项未运行。日志在本机 .test-artifacts 下，见 resume1275-summary.json、checkpoint1275.json、targets1275.json、pack1275.json。

待续项包括默认并发下 Story 就绪稳定性、试播与导出再导入正式采用的浏览器链路、旧入口及完整场景对照。current-base-export 两项建链接遇到 EPERM，保留原测试。尚未在最终修订全量复验，不签收 1275 或启动退役。

最终干净检出 bd3037a7 全仓 337 文件、1607 项，1590 通过、17 条件跳过、0 失败/0 worker 错误；Edge 1276 两项另显式执行 2/2。下午 Story、维护工具、地图回归已在完整全量中通过；之前两项 Windows junction EPERM 本次也未复现。真实 /game 先阻止未采用 B，再采用、修改、一次事务失败、保留候选、重试、历史、试播、导出，独立 profile 导入并正式采用后回读精确字节，均通过。
