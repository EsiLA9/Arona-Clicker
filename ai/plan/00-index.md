# 活动 Task

> 1341–1361 已交付待验收。[[ai/initiatives/neo-component-composition/README|1372–1374 NEO 组件调查与设计]] 仅开展 N01，工程治理仍暂缓。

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

## Afterclass · 夏莱领域漫游

[[ai/initiatives/afterclass-foundation/roaming|共同裁定与试玩路线]]。独立于编辑器退役，登记不改变 Focus 或施工授权。

### [[ai/initiatives/afterclass-foundation/README|R01 领域、视角与数据装配]]

| Task | 原型编号 | 交付 |
| --- | --- | --- |
| [[ai/plan/task-1281-afterclass-foundation|1281]] | R01-01 | 摸清原型状态与接入点 |
| [[ai/plan/task-1282-afterclass-foundation|1282]] | R01-02 | 追加夏莱领域入口 |
| [[ai/plan/task-1283-afterclass-foundation|1283]] | R01-03 | 定义世界、会话与老师视角 |
| [[ai/plan/task-1284-afterclass-foundation|1284]] | R01-04 | 链接四层声明与静态索引 |
| [[ai/plan/task-1285-afterclass-foundation|1285]] | R01-05 | 建立可重放的推进基础 |

### [[ai/initiatives/afterclass-selection/README|R02 四层选择与撤离]]

| Task | 原型编号 | 交付 |
| --- | --- | --- |
| [[ai/plan/task-1286-afterclass-selection|1286]] | R02-01 | 按有向边选择抽象活动 |
| [[ai/plan/task-1287-afterclass-selection|1287]] | R02-02 | 按附着关系选择场所 |
| [[ai/plan/task-1288-afterclass-selection|1288]] | R02-03 | 实例化地点与环境标签 |
| [[ai/plan/task-1289-afterclass-selection|1289]] | R02-04 | 确定性路由到根池 |
| [[ai/plan/task-1290-afterclass-selection|1290]] | R02-05 | 筛选和抽取池成员 |
| [[ai/plan/task-1291-afterclass-selection|1291]] | R02-06 | 维持池栈并分级撤离 |
| [[ai/plan/task-1292-afterclass-selection|1292]] | R02-07 | 串联推进和外部指令 |

### [[ai/initiatives/afterclass-playback/README|R03 剧情执行与自动漫游]]

| Task | 原型编号 | 交付 |
| --- | --- | --- |
| [[ai/plan/task-1293-afterclass-playback|1293]] | R03-01 | 接入被动入口和故事演出 |
| [[ai/plan/task-1294-afterclass-playback|1294]] | R03-02 | 一次行为只提交一次 |
| [[ai/plan/task-1295-afterclass-playback|1295]] | R03-03 | 调度自动播放与选择等待 |
| [[ai/plan/task-1296-afterclass-playback|1296]] | R03-04 | 接通夏莱首段可玩循环 |
| [[ai/plan/task-1297-afterclass-playback|1297]] | R03-05 | 处理前台抢占与正式离场 |
| [[ai/plan/task-1298-afterclass-playback|1298]] | R03-06 | 验收可恢复的自动漫游 |

### [[ai/initiatives/afterclass-resolution/README|R04 老师六维与行为判定]]

| Task | 原型编号 | 交付 |
| --- | --- | --- |
| [[ai/plan/task-1299-afterclass-resolution|1299]] | R04-01 | 确定老师的六维数值来源 |
| [[ai/plan/task-1300-afterclass-resolution|1300]] | R04-02 | 实现三档判定和贡献明细 |
| [[ai/plan/task-1301-afterclass-resolution|1301]] | R04-03 | 故事读取和复用多次判定 |
| [[ai/plan/task-1302-afterclass-resolution|1302]] | R04-04 | 区分行为失败和执行异常 |

### [[ai/initiatives/afterclass-items/README|R05 随机物品与持有生命周期]]

| Task | 原型编号 | 交付 |
| --- | --- | --- |
| [[ai/plan/task-1303-afterclass-items|1303]] | R05-01 | 区分原型、生成配置和物品实例 |
| [[ai/plan/task-1304-afterclass-items|1304]] | R05-02 | 受约束地组合物品 |
| [[ai/plan/task-1305-afterclass-items|1305]] | R05-03 | 发现并携带具体物品 |
| [[ai/plan/task-1306-afterclass-items|1306]] | R05-04 | 绑定物品目标与工具修正 |
| [[ai/plan/task-1307-afterclass-items|1307]] | R05-05 | 为潜在结束事件开放资格 |
| [[ai/plan/task-1308-afterclass-items|1308]] | R05-06 | 提交出售、赠送、归还和消耗 |
| [[ai/plan/task-1309-afterclass-items|1309]] | R05-07 | 容量反馈与物品恢复 |

### [[ai/initiatives/afterclass-companions/README|R06 学生偶遇与临时同行]]

| Task | 原型编号 | 交付 |
| --- | --- | --- |
| [[ai/plan/task-1310-afterclass-companions|1310]] | R06-01 | 筛选可遇见学生 |
| [[ai/plan/task-1311-afterclass-companions|1311]] | R06-02 | 分离在场与同行 |
| [[ai/plan/task-1312-afterclass-companions|1312]] | R06-03 | 提交加入与多人同行 |
| [[ai/plan/task-1313-afterclass-companions|1313]] | R06-04 | 接入协助和专属事件 |
| [[ai/plan/task-1314-afterclass-companions|1314]] | R06-05 | 离队与强制缺席 |

### [[ai/initiatives/afterclass-encounters/README|R07 跨场所经历与活动配置]]

| Task | 原型编号 | 交付 |
| --- | --- | --- |
| [[ai/plan/task-1315-afterclass-encounters|1315]] | R07-01 | 联合绑定物品和同行者 |
| [[ai/plan/task-1316-afterclass-encounters|1316]] | R07-02 | 实现跨地点识别和归还 |
| [[ai/plan/task-1317-afterclass-encounters|1317]] | R07-03 | 合并环境、工具与学生贡献 |
| [[ai/plan/task-1318-afterclass-encounters|1318]] | R07-04 | 按领域装配普通与庆典配置 |
| [[ai/plan/task-1319-afterclass-encounters|1319]] | R07-05 | 处理活动结束与指令冲突 |

### [[ai/initiatives/afterclass-interface/README|R08 三栏漫游表现与策划预览]]

| Task | 原型编号 | 交付 |
| --- | --- | --- |
| [[ai/plan/task-1320-afterclass-interface|1320]] | R08-01 | 整理 AreaHero 与控制入口 |
| [[ai/plan/task-1321-afterclass-interface|1321]] | R08-02 | 以消息表现漫游经历 |
| [[ai/plan/task-1322-afterclass-interface|1322]] | R08-03 | 展示随身物品详情 |
| [[ai/plan/task-1323-afterclass-interface|1323]] | R08-04 | 展示同行与参与反馈 |
| [[ai/plan/task-1324-afterclass-interface|1324]] | R08-05 | 制作只读预览与 DEV 干预 |

### [[ai/initiatives/afterclass-acceptance/README|R09 样例、恢复与综合验收]]

| Task | 原型编号 | 交付 |
| --- | --- | --- |
| [[ai/plan/task-1325-afterclass-acceptance|1325]] | R09-01 | 补齐夏莱两套可玩数据 |
| [[ai/plan/task-1326-afterclass-acceptance|1326]] | R09-02 | 复验十五步连续经历 |
| [[ai/plan/task-1327-afterclass-acceptance|1327]] | R09-03 | 故障、刷新与旧档回归 |
| [[ai/plan/task-1328-afterclass-acceptance|1328]] | R09-04 | 长跑、概率与成本核验 |
| [[ai/plan/task-1329-afterclass-acceptance|1329]] | R09-05 | 真实试玩与交接 |

## 退役后维护与调查

| Task | 目标 |
| --- | --- |
| [[ai/plan/task-1330-editor-maintenance]] | 核实并清理旧 Runtime 表单残留 |
| [[ai/plan/task-1331-editor-maintenance]] | 定位并修复开发包漂移 |
| [[ai/plan/task-1332-editor-maintenance]] | 核实 Navi 依赖环与公共控件边界 |
| [[ai/plan/task-1333-editor-layer-audit]] | 建立五层职责与端到端样本清单 |
| [[ai/plan/task-1334-editor-layer-audit]] | 调查引擎采用、运行隔离与权限归属 |
| [[ai/plan/task-1335-editor-layer-audit]] | 调查作者文件、修订及持久化边界 |
| [[ai/plan/task-1336-editor-layer-audit]] | 调查编辑命令、导航与输入生命周期 |
| [[ai/plan/task-1337-editor-layer-audit]] | 调查公共 UI 组件、样式和挂载职责 |
| [[ai/plan/task-1338-editor-layer-audit]] | 逐页核对 NEO 组合与独立实现 |
| [[ai/plan/task-1339-editor-layer-audit]] | 反查大型模块及测试对实现的约束 |
| [[ai/plan/task-1340-editor-layer-audit]] | 交付重复实现清单与分批整改建议 |

## 作者来源与版本正确性

| Task | 目标 |
| --- | --- |
| [[ai/plan/task-1341-author-source-correctness]] | 复现异步恢复与正式采用切换竞态 |
| [[ai/plan/task-1342-author-source-correctness]] | 在恢复草稿最终受理前复核授权 |
| [[ai/plan/task-1343-author-source-correctness]] | 核查组织、冲突处理与基线恢复的异步写入 |
| [[ai/plan/task-1344-author-source-correctness]] | 明确当前与历史文档的读取上下文 |
| [[ai/plan/task-1345-author-source-correctness]] | 修正普通及专业实体页的历史引用 |
| [[ai/plan/task-1346-author-source-correctness]] | 核验历史图片、Navi、目录与跨声明跳转 |
| [[ai/plan/task-1347-author-source-correctness]] | 稳定只读依赖的项目缓存身份 |
| [[ai/plan/task-1348-author-source-correctness]] | 综合复验来源隔离、历史准确性与缓存收益 |

## 编辑管理与文件操作收束

| Task | 目标 |
| --- | --- |
| [[ai/plan/task-1349-author-command-consistency]] | 调查编辑命令与实际受理路径 |
| [[ai/plan/task-1350-author-command-consistency]] | 验证跨实例异步保存反馈 |
| [[ai/plan/task-1351-author-command-consistency]] | 收束保存回执与错误归属 |
| [[ai/plan/task-1352-author-command-consistency]] | 按差异接入 Story、World、Entity 与 Markdown |
| [[ai/plan/task-1353-author-command-consistency]] | 核对普通成员修改语义 |
| [[ai/plan/task-1354-author-command-consistency]] | 调查特殊实体与文件定位 |
| [[ai/plan/task-1355-author-command-consistency]] | 收束重复的字段提交与冲突处理 |
| [[ai/plan/task-1356-author-command-consistency]] | 沉淀编辑命令与文件服务开发约定 |
| [[ai/plan/task-1357-author-command-consistency]] | 新增成员实验与综合复验 |

## 作者文件与工作台测试收尾

| Task | 目标 |
| --- | --- |
| [[ai/plan/task-1358-author-test-closure]] | 盘点原生存储测试职责与失效调用 |
| [[ai/plan/task-1359-author-test-closure]] | 迁移工作台恢复、采用与包管理场景 |
| [[ai/plan/task-1360-author-test-closure]] | 分离现行作者文件验证与历史库测试 |
| [[ai/plan/task-1361-author-test-closure]] | 复验原生场景并重建全仓基线 |

## NEO 组件调查与设计

| Task | 目标 |
| --- | --- |
| [[ai/plan/task-1372-neo-component-composition]] | 逆向盘点生产控件与实际消费者 |
| [[ai/plan/task-1373-neo-component-composition]] | 对照四类页面的交互分叉与专业边界 |
| [[ai/plan/task-1374-neo-component-composition]] | 提出真实组件样册与首批复用方案 |
