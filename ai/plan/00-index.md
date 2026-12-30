# 活动 Task

> 最新前置为 [[ai/initiatives/editor-preflight/README|1270–1280 来源隔离与退役前复核]]。仅正式采用的记录可进入编辑器。1280 交付后停止，1263 另需负责人明确授权和正常审批。

## NEO 独立运行与旧编辑器集中退役

以 acf4bda9 为交接基线。先验证、再分离、最后集中退出。清单只表示施工顺序，不改变 Focus 或授权。各 Task 正文为状态依据。按 [[ai/guide/task-workflow]] 维护。

| 专题 | Task | 顺序 |
| --- | --- | --- |
| [[ai/initiatives/neo-acceptance-baseline/README|NEO 现行验收基线]] | 1229–1233 | 先建基线 |
| [[ai/initiatives/author-edit-lifecycle/README|作者输入与局部编辑生命周期]] | 1234–1241 | 确定输入与局部事务 |
| [[ai/initiatives/author-persistence-isolation/README|现行作者文件持久化独立]] | 1242–1249 | 1242 可先查，实施接 1241 |
| [[ai/initiatives/neo-service-consolidation/README|NEO 组件与业务页面收束]] | 1250–1256 | 与生命周期并行，按任务汇合 |
| [[ai/initiatives/editor-retirement-readiness/README|统一退役前的独立验证]] | 1257–1262 | 1249 和 1256 后独立复核 |
| [[ai/initiatives/editor-preflight/README|编辑器来源隔离与退役前交接复验]] | 1270–1280 | 1277 后并行补验 1278、1279，1280 硬停止 |
| [[ai/initiatives/editor-unified-retirement/README|旧编辑器集中退役与最终验收]] | 1263–1269 | 1280 复核通过及另获授权后集中执行 |

先做 1229–1233。1234–1241 与 1250–1256 可并行，1252 需 1238，1253 需 1239，1256 需 1241。1242 可先只读调查，1243 需 1241。1246 和 1247 可并行。1249、1256 汇入 1257。独立核验完成前不删除旧协议或强制切换。

### 既有事实与未决风险

- 三轮检查点为 69f290de、cf919469、acf4bda9。原记录有 36 类声明入口和 3 类配置，最后一次记录为类型通过、14 文件 41 项定向通过、Chrome 综合 2 项通过。没有全仓通过结论。覆盖入口不能推出每个成员均能编辑。
- 重点复查多阶段未确认输入、局部表达式、失败回执与删除引用保护。Story 普通非法输入已有保护，不从零重写。角色培养、Gameplay B、表达式和主题在后两轮有补充，早期缺口须逐项校正。未用的主题扩展与通用改 ID、复制等不扩入本期。
- 原 1222 曾因移除恢复调用、清空挂起状态及把 Story 持久化改为空操作可能影响现行保存而被自动审批拒绝。继续暂停该动作，不重试原补丁、不绕过。1262 只交付证据；1263 必须在职责已独立、拟议动作获准后方可动手。拒绝则停止受影响操作并记录完整原因。
- 不要求恢复旧草稿或保留原版视觉，不清除用户原始材料。正式验证使用隔离端口与测试副本，不影响玩家存档、其他工作树改动和 Afterclass。日志按修订与任务分存，关键结果回填正文。永久文档、代码与测试不得依赖活动任务文件。

### 历史证据定位

原 1169–1228 和六组资料已按人工停止归档，未代签通过。原 1222–1228 的职责由 1263–1269 接续。按 [[ai/archive/README|归档说明]] 使用 npm run archive:docs -- read 加以下包内路径。仅在需要追溯时读取，现行源码优先。

- ai/initiatives/neo-editor-coverage/round3-handoff.md、同目录 current-coverage.md 和 persistence-consumers.md
- ai/initiatives/editor-capabilities/member-inventory.md 与同目录 layers.md
- ai/plan/task-1222-neo-editor-coverage.md
- 本机另有 .test-artifacts/neo-editor-evidence-round3-20261230.zip，缺附件须重建证据。

## 执行清单

| Task | 下一步 |
| --- | --- |
| [[ai/plan/task-1229-neo-acceptance-baseline]] | 统一三轮交付与缺口清单 |
| [[ai/plan/task-1230-neo-acceptance-baseline]] | 核实声明成员与单例配置写入能力 |
| [[ai/plan/task-1231-neo-acceptance-baseline]] | 追踪五层职责与真实组件复用 |
| [[ai/plan/task-1232-neo-acceptance-baseline]] | 对照 Entry 体验 IAS 与强化 |
| [[ai/plan/task-1233-neo-acceptance-baseline]] | 建立可重放的功能和测试基线 |
| [[ai/plan/task-1234-author-edit-lifecycle]] | 盘点输入持有者与丢失路径 |
| [[ai/plan/task-1235-author-edit-lifecycle]] | 明确编辑状态和离开规则 |
| [[ai/plan/task-1236-author-edit-lifecycle]] | 保护普通字段、非法值与中文组字 |
| [[ai/plan/task-1237-author-edit-lifecycle]] | 统一复杂弹窗的确认与取消 |
| [[ai/plan/task-1238-author-edit-lifecycle]] | 收束嵌套集合及父子编辑 |
| [[ai/plan/task-1239-author-edit-lifecycle]] | 统一切页、导航、关闭与放弃 |
| [[ai/plan/task-1240-author-edit-lifecycle]] | 接通各文档的未提交输入检测 |
| [[ai/plan/task-1241-author-edit-lifecycle]] | 浏览器复验多阶段编辑 |
| [[ai/plan/task-1242-author-persistence-isolation]] | 逐个核实保存调用与返回值 |
| [[ai/plan/task-1243-author-persistence-isolation]] | 分离视图记忆、文件保存与旧恢复职责 |
| [[ai/plan/task-1244-author-persistence-isolation]] | 核对保存受理、修订与回执归属 |
| [[ai/plan/task-1245-author-persistence-isolation]] | 收束自动保存、失败重试与冲突 |
| [[ai/plan/task-1246-author-persistence-isolation]] | 验证 Story 与 Entry 的文件保存独立性 |
| [[ai/plan/task-1247-author-persistence-isolation]] | 验证 Runtime 与世界实体的文件保存独立性 |
| [[ai/plan/task-1248-author-persistence-isolation]] | 覆盖启动、卸载与异步中断 |
| [[ai/plan/task-1249-author-persistence-isolation]] | 独立证明现行保存不依赖旧协议 |
| [[ai/plan/task-1250-neo-service-consolidation]] | 复核公共组件的实际依赖方向 |
| [[ai/plan/task-1251-neo-service-consolidation]] | 统一身份区、主栏页签与文档动作 |
| [[ai/plan/task-1252-neo-service-consolidation]] | 收束集合、支付与表达式工具 |
| [[ai/plan/task-1253-neo-service-consolidation]] | 统一引用选择、关系和返回 |
| [[ai/plan/task-1254-neo-service-consolidation]] | 划清主题、表现与图片预览职责 |
| [[ai/plan/task-1255-neo-service-consolidation]] | 独立样式加载与挂载释放 |
| [[ai/plan/task-1256-neo-service-consolidation]] | 跨消费者视觉与交互验收 |
| [[ai/plan/task-1257-editor-retirement-readiness]] | 清点退役对象与残存消费者 |
| [[ai/plan/task-1258-editor-retirement-readiness]] | 核查正式启动与全部可见入口 |
| [[ai/plan/task-1259-editor-retirement-readiness]] | 独立验证当前工作流与保存风险 |
| [[ai/plan/task-1260-editor-retirement-readiness]] | 全仓回归与过期断言审查 |
| [[ai/plan/task-1261-editor-retirement-readiness]] | 隔离环境冷启动与完整作者旅程 |
| [[ai/plan/task-1262-editor-retirement-readiness]] | 汇总退役范围、依赖与放行结论 |
| [[ai/plan/task-1270-editor-preflight]] | 核对可复现交接与任务状态 |
| [[ai/plan/task-1271-editor-preflight]] | 统一已加载包的编辑器准入规则 |
| [[ai/plan/task-1272-editor-preflight]] | 收紧工作副本读取、索引与缓存 |
| [[ai/plan/task-1273-editor-preflight]] | 封闭导航、资源与旧实例的越界入口 |
| [[ai/plan/task-1274-editor-preflight]] | 统一实体删除的引用保护 |
| [[ai/plan/task-1275-editor-preflight]] | 按新来源规则重建回归样本 |
| [[ai/plan/task-1276-editor-preflight]] | 稳定浏览器专项启动与失败诊断 |
| [[ai/plan/task-1277-editor-preflight]] | 在干净检出中复验并重新裁定退役条件 |
| [[ai/plan/task-1278-editor-preflight]] | 补验六类可写样本与全部入口身份 |
| [[ai/plan/task-1279-editor-preflight]] | 核对旧协议消费者与现行职责 |
| [[ai/plan/task-1280-editor-preflight]] | 核定退役清单与保留行为 |
| [[ai/plan/task-1263-editor-unified-retirement]] | 核准并退出旧作者协议 |
| [[ai/plan/task-1264-editor-unified-retirement]] | 核签正式工作台单一路径 |
| [[ai/plan/task-1265-editor-unified-retirement]] | 移除 NEO 模式开关与白名单 |
| [[ai/plan/task-1266-editor-unified-retirement]] | 删除旧投影、恢复路由与重复绑定 |
| [[ai/plan/task-1267-editor-unified-retirement]] | 清退旧样式与资源入口 |
| [[ai/plan/task-1268-editor-unified-retirement]] | 收束测试、依赖约束与开发指引 |
| [[ai/plan/task-1269-editor-unified-retirement]] | 全量回归与正式交接 |
