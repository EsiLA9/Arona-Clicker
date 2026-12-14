# ai/plan — 当前施工

任务状态见各 Task 正文或 `npm run task -- overview`。立项与原型设计见 [[ai/initiatives/README|Initiative 入口]]。

| Task | 下一步 |
| --- | --- |
| [[ai/plan/task-0544-audit-synthesis]] | [按真实后果排序，先处理事务正确性](../initiatives/module-health/reports/summary.md) |
| [[ai/plan/task-0543-audit-tooling]] | [恢复可复现测试，分开旧页面与协议寿命](../initiatives/module-health/reports/task-0543.md) |
| [[ai/plan/task-0542-audit-editor-write]] | [区分受理、落盘与应用，核对旧回调的目标修订](../initiatives/module-health/reports/task-0542.md) |
| [[ai/plan/task-0541-audit-editor-ui]] | [保留单树和异步填充，拆开投影与结构失效](../initiatives/module-health/reports/task-0541.md) |
| [[ai/plan/task-0540-audit-game-ui]] | [购物失败保留购物车，错误码在展示层翻译](../initiatives/module-health/reports/task-0540.md) |
| [[ai/plan/task-0539-audit-ui-host]] | [保留过期丢弃，归并两处有效性判断](../initiatives/module-health/reports/task-0539.md) |
| [[ai/plan/task-0538-audit-sessions]] | [保持会话版本和随机语义独立](../initiatives/module-health/reports/task-0538.md) |
| [[ai/plan/task-0537-audit-story]] | [完成记录与通知失败分开恢复](../initiatives/module-health/reports/task-0537.md) |
| [[ai/plan/task-0536-audit-economy]] | [同币种费用合计后再授权，单抽异常需保护余额](../initiatives/module-health/reports/task-0536.md) |
| [[ai/plan/task-0535-audit-world]] | [把无写入预检移到训练重置前](../initiatives/module-health/reports/task-0535.md) |
| [[ai/plan/task-0534-audit-engine]] | [保留同资源聚合与重入防护，先测失效扫描](../initiatives/module-health/reports/task-0534.md) |
| [[ai/plan/task-0533-audit-authoring]] | [保留按包排队，清单可避免二次解码](../initiatives/module-health/reports/task-0533.md) |
| [[ai/plan/task-0532-audit-content]] | [先修 Area 反向索引，再讨论装载复用](../initiatives/module-health/reports/task-0532.md) |
| [[ai/plan/task-0531-audit-application]] | [区分发现、恢复、启用和应用，补订阅释放](../initiatives/module-health/reports/task-0531.md) |
| [[ai/plan/task-0530-audit-inventory]] | [按运行值与类型边分别复核依赖](../initiatives/module-health/reports/baseline.md) |
| [[ai/plan/task-0529-navigation-single-tree]] | 补全施工规格 |
| [[ai/plan/task-0528-navigation-closure]] | 补全施工规格 |
| [[ai/plan/task-0527-navigation-narrative]] | 补全施工规格 |
| [[ai/plan/task-0526-navigation-entities]] | 补全施工规格 |
| [[ai/plan/task-0525-navigation-patch]] | 补全施工规格 |
| [[ai/plan/task-0524-navigation-projection]] | 补全施工规格 |
| [[ai/plan/task-0523-navigation-filters]] | 补全施工规格 |
| [[ai/plan/task-0522-navigation-nodes]] | 补全施工规格 |
| [[ai/plan/task-0521-navigation-pane]] | 补全施工规格 |
| [[ai/plan/task-0520-navigation-rail]] | 补全施工规格 |
| [[ai/plan/task-0519-navigation-inventory]] | 补全施工规格 |
| [[ai/plan/task-0516-entity-journeys]] | 汇合各域与 0499、0500、0501 |
| [[ai/plan/task-0515-entity-config]] | 0504 后接单例写入 |
| [[ai/plan/task-0514-entity-colors]] | 0503、0504 后接局部样片 |
| [[ai/plan/task-0513-entity-presentation]] | 0504 后补齐特殊键写入 |
| [[ai/plan/task-0512-entity-operations]] | 0504 后建六表夹具 |
| [[ai/plan/task-0511-entity-goals]] | 0510 后打通成就链 |
| [[ai/plan/task-0510-entity-rules]] | 0504 后接嵌套规则 |
| [[ai/plan/task-0509-entity-growth]] | 0508 后接培养关系 |
| [[ai/plan/task-0508-entity-characters]] | 0504 后建立角色树 |
| [[ai/plan/task-0507-entity-world]] | 复用 0484 并接两类地图 |
| [[ai/plan/task-0506-entity-story]] | 先复核 0492 目录现场 |
| [[ai/plan/task-0505-entity-economy]] | 0504 后接入三类列表 |
| [[ai/plan/task-0504-entity-document]] | 0503 后先跑通物品 |
| [[ai/plan/task-0493-authoring-pack-loaded-scope]] | 已验证停用、迟到读取与失败回退，等待体验验收 |
| [[ai/plan/task-0494-authoring-pack-work-state]] | 已验证保存、运行、恢复与固定发行输入，等待体验验收 |
| [[ai/plan/task-0495-authoring-pack-release-build]] | 已验证文件筛选、依赖投影与普通态 ZIP 往返，等待体验验收 |
| [[ai/plan/task-0496-authoring-markdown-files]] | 已验证 Markdown 纯文本 CRUD、双窗口冲突和归档往返，等待体验验收 |
| [[ai/plan/task-0497-authoring-file-organization]] | 已验证 Story 资料关联、发行标注和原子移动，等待体验验收 |
| [[ai/plan/task-0498-authoring-content-groups]] | 已验证意群筛选、成员定位和归档往返，等待体验验收 |
| [[ai/plan/task-0500-authoring-navi-search]] | 已验证共用查询、键盘切换、Entry 回填和意群阶段，等待最终布局验收 |
| [[ai/plan/task-0501-authoring-pack-round-trip]] | Chromium 已验证同一作者包的保存、运行与发行重导入，等待产品顺序走查 |
| [[ai/plan/task-0492-advanced-editor-workbench-enhancements]] | 通用交互已施工，Story 目录 A/B 试点暂缓 |
| [[ai/plan/task-0486-game-package-management-pipeline]] | 核对完整 `/game` 首链和分片包往返 |
| [[ai/plan/task-0487-author-file-session-and-conflict]] | 核对详情中的首次保存、跨窗口冲突和恢复 |
| [[ai/plan/task-0488-author-declaration-index]] | 核对大包摘要、单文件更新和跨包引用 |
| [[ai/plan/task-0489-story-package-file-consumers]] | 核对 Story、Entry、Pool 与 Directory 的实际详情入口 |
| [[ai/plan/task-0490-game-package-file-layout]] | 核对空包、新建实体和撤回删除 |
| [[ai/plan/task-0491-package-candidate-build]] | 核对分片 ZIP 与正式应用组合 |
| [[ai/plan/task-0485-authoring-pack-owns-files]] | P01–P11 已提交，真实存储自动化通过，正式浏览器交互验收归 0482 |

[[ai/plan/other-work/task-index|其他 Task 与资料]]

[[ai/plan/advanced-editor-content-inventory|高级编辑器内容与控件调查]] · 交互设计底稿

[[ai/plan/game-data-member-inventory|游戏实际数据成员核对]] · 当前包契约、内置数据与旧 Schema 对照

[[ai/plan/game-data-editor-factory-study|游戏数据编辑工厂单位调研]] · 相同结构提取与逐项覆盖
