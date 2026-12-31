# 1358–1361 交付｜等待负责人验收

**结论：1357 遗留的原生测试首错已关闭，首错之后的有效场景全部运行。未修改产品源码、数据库版本、Afterclass 和用户数据。**

- 1358：[[ai/initiatives/author-test-closure/scenario-audit|场景与旧断言迁移表]]；逐段列出首个错误之后每类业务去向、存储模式及旧入口替代。
- 1359：六个工作台/来源/设备相关场景；真实重载，EditorApplication 正式所有者、正式采用与失活来源拒绝、未选坏包的真实字节保持。
- 1360：原单一 2324 行浏览器测试改为 14 个具名场景、公用 Node 启动与结果收集、直接编译 tests 下的 TS。既有绑定及类型错误由 tsc 捕获。每组独立服务器、临时浏览器资料与库；失败不遮蔽其他组。现代场景用 openGameLibrary；低层容量及故意无效资料使用真实库/文件所有者，不冒称编辑器可写。旧数据库只用测试自建的 v1/v6/v7 资料；无用户库迁移。
- 1361：在本地独立清洁 clone，修订 `05837db5`，按锁文件 `npm ci --offline --no-audit --no-fund` 安装成功；干净检出未改变正式源码。以下日志均为同一修订的实际执行。

| 检查 | 结果 |
|---|---|
| 默认 npm test | 334 套：324 通过、0 失败、10 套条件跳过；1634 用例：1604 通过、0 失败、30 跳过、0 未归类 |
| 显式 Edge：author-pack-indexeddb.test.ts | 14/14 通过，0 失败、0 跳过（含旧互斥 authority 两支、真实 workbench reload、组织、Markdown、发行、正式文件事务、两种合成历史库、导入、容量） |
| 旧首错独立复跑 -t 'workbench reload' | 1/1 通过；其余 13 由名称过滤，不是失败 |
| 显式 Edge：adoption-indexeddb、author-integrated-buttons、author-persistence-isolation、author-receipt-native、neo-markdown-preview | 5 文件、9/9 通过 |
| 显式 Edge：neo-management-boundaries、neo-specialized-entity-pages、neo-spot-tags | 3 文件、3/3 通过 |
| tsc --noEmit | 通过 |
| check:schema、check:architecture | 通过 |
| task -- check、check:docs | 通过，文档错误 0 |
| check:regression-assets | 334 套跟踪、实际发现；默认全仓执行结果与 334 套计数吻合 |
| git diff --check 0c8c4cbc..05837db5 | 通过 |

默认跳过 30 中的 26 个原生用例已另用 Edge 实际运行并通过（14+9+3）；不把重复首错复验另计总数。剩余 4 个：author-version-readiness-probe 的两个专门 opt-in 性能探针（ARONA_VERSION_PROBE 未启用，本次不作性能全面专项）；current-base-export 的两个默认报告跳过项（日志确认 Windows 符号链接权限缺失，X1；未改变系统权限）。浏览器容量样本：3000 Story、100 Area、4 MiB 资产，冷索引 496 ms、缓存 0.0 ms、单文件写 22 ms，不作固定机器阈值。未执行全套视觉人工验收、也未执行独立性能测量探针。

## 旧行为与残余风险

- 旧管理页允许从未采用包进入文件工具的断言已按现行正式范围改为拒绝，采用成功后再从真实 UI 打开；原管理元信息仍可见。未扩大产品范围。
- 旧 Story 底部「资料关联」快捷按钮仅残留在 NEO 提前返回后的历史投影；以当前文档所载已采用包工作文件 → Story 的正式入口复验资料关联、跳转、返回、跨包书签、保存字节、ZIP 往返及损坏引用，全部通过。快捷按钮未恢复；旧不可达分支是否清理或新增入口留产品裁定。旧私有 Picker 箭头高亮语义也不冒称仍存在。保留现行 Navi 的查询、Escape、确认才写与失活候选拒绝。
- Extras 自由文本设置不再属于结构化 NEO 设置；用实际 affectionConfig 数值局部输入与正式取消/放弃模态证明草稿保留及关闭后不泄漏。未修改产品功能。
- 1348、1357 的真实来源、回执和历史隔离相关原生复验通过。旧版本夹具故障已关闭，不代表重构生产逻辑；本专项没有发现须修改产品的明确新故障。

日志位于本机 `.test-artifacts/1361-clean/.test-artifacts/`，文件名 `1361-clean-default-summary.json/log`、`1361-native-summary.json/log`、`1361-old-first-summary.json/log`、`1361-author-core-native-summary.json/log`、`1361-neo-source-native-summary.json/log`、`1361-static/results.txt` 和各静态日志。主仓工作树中其他 Afterclass 计划/索引并行修改原样保留，未暂存。

Git 检查点：fb1f4b98 计划；9fa9508a 场景审计；b7b0d3ee 工作台证据；42a0aec2 拆分和迁移；05837db5 整理与最终校验修订。交付文档不改变已验产品/测试内容。**停止于 1361，等待负责人验收。**
