# Task 0456 · M04-B 作者内容与运行应用交付索引

状态：进行中

本页跟踪派生 Task。施工者领取一个独立编号并在其正文登记进展。全部子项的交付证据以各 Task 和 [[ai/plan/m04-b-authoring-delivery-ledger|按消费者交付台账]] 为准。拆分前的完整规格、原裁定及实际施工记录保存在 [[ai/plan/record-0456-before-split|0456 拆分前记录]]。其中的旧版兼容、历史导入和待裁定口径已由下面的裁定更新。

## 仍有效的交付合同

- 作者操作统一从 `/game` 高级编辑器开始。包的原始留档、唯一可写工作副本与最近成功的运行快照承担独立职责。候选只是本次固定输入，Workbench 标签保存地址和视图状态。
- 文件可以保存语法错误和无法形成类型值的中间输入。结构化视图只编辑可定位的声明，应用只接收通过校验的固定组合。作者建议及目录由文件派生，游戏 Registry 由明确应用生成。
- 关闭时等待已固定修订的保存，按需全量重建并恢复页面内检查点。运行组合的持久化以整套成功应用快照为单位。部分继续沿用已实现规则。
- 现行交付只支持当前数据格式。历史草稿统一导入、三方合并、旧字段自动迁移和历史空 Click 豁免退出范围。仓库中的内容与夹具改成当前结构，错误来源给出位置和恢复入口。原始留档、当前工作副本恢复、当前格式运行回退和当前有效的旧 UI 消费者仍各自按合同处理。拆分不执行清档或删除本机资料。
- 已用工作副本的包只从文件写入。尚有当前消费方的旧控件按归属逐项接管，无法安全接管时使用只读或已有通用文件入口。局部热写、运行回填和增量构建暂停扩展。独立试播继续使用固定输入。

## 已有交付

0450–0455 已结项。0456 已经交付文件定位与修订写入、基础表单、防冲突的待修正输入、固定组合应用、应用失败整套回退、重启回读与未启用包保存失败的显式继续。最近的应用切片为 `6e6788a`，当时 6 个文件、128 项定向测试通过。这里登记已完成的成果，各子 Task 只承接可验证的剩余缺口。

## 施工顺序

1. **第一批直接开工。** [[ai/plan/task-0457-author-working-project-read|0457]] 从最终要使用的工作文件复用作者读取。[[ai/plan/task-0464-author-apply-finish|0464]] 收口现有运行入口。[[ai/plan/task-0479-author-legacy-write-guard|0479]] 核对已接管包的写资格。三个切片独立，`runtime.ts` 或 Controller 如发生重叠按实际改动协调。
2. **第二批建立可用的作者入口和公共写法。** [[ai/plan/task-0458-author-world-resource-open|0458]] 与 [[ai/plan/task-0459-author-story-directory-resource-open|0459]] 分别移交 World 和 Story／Directory 的打开；[[ai/plan/task-0460-author-search-reference-diagnostics|0460]] 接作者搜索、引用和诊断。[[ai/plan/task-0461-author-field-autosave|0461]] → [[ai/plan/task-0462-author-structured-field-conflicts|0462]] → [[ai/plan/task-0463-author-multi-file-commit|0463]] 逐项落地保存、复杂输入和跨文件提交。[[ai/plan/task-0465-author-click-validation|0465]] 处理已知规则差异，[[ai/plan/task-0480-author-current-format-only|0480]] 清旧格式解析，两项共触解析路径时先协调样本与切换。
3. **第三批按真实控件施工。** Story 四个节点/属性切片，Entry 三个切片，IAS 共用控件和四个专用切片，以及 Directory 命令。各自验收交给自己的 Task。旧写口隔离作为接管时的共同验收。
4. **第四批收尾。** [[ai/plan/task-0481-author-legacy-writer-exit|0481]] 根据调用与台账删除失去消费者的写路径。[[ai/plan/task-0482-author-game-browser-acceptance|0482]] 只做跨模块浏览器验收。发现缺口返给归属 Task 修复，再回验。

## 派生 Task

| Task | 路线 | 交付切片 | 依赖概览 |
| --- | --- | --- | --- |
| [[ai/plan/task-0457-author-working-project-read|0457]] | P1a | 用工作文件读取物理声明与分片诊断 | 可直接开工 |
| [[ai/plan/task-0458-author-world-resource-open|0458]] | P1b-W | 从作者文件打开未启用的 IAS 资源 | [[ai/plan/task-0457-author-working-project-read|0457]] |
| [[ai/plan/task-0459-author-story-directory-resource-open|0459]] | P1b-S | 从作者文件打开 Story、Entry 和 Directory | [[ai/plan/task-0457-author-working-project-read|0457]] |
| [[ai/plan/task-0460-author-search-reference-diagnostics|0460]] | P1c | 让作者搜索、引用及诊断定位到源文件 | [[ai/plan/task-0458-author-world-resource-open|0458]]、[[ai/plan/task-0459-author-story-directory-resource-open|0459]] |
| [[ai/plan/task-0461-author-field-autosave|0461]] | P2a | 统一普通字段与 JSON 文件的自动保存 | [[ai/plan/task-0457-author-working-project-read|0457]] |
| [[ai/plan/task-0462-author-structured-field-conflicts|0462]] | P2b | 统一集合编辑、待修正输入与跨标签撤销 | [[ai/plan/task-0461-author-field-autosave|0461]] |
| [[ai/plan/task-0463-author-multi-file-commit|0463]] | P2c | 验收同包跨文件的复合提交与撤销 | [[ai/plan/task-0462-author-structured-field-conflicts|0462]] |
| [[ai/plan/task-0464-author-apply-finish|0464]] | R1 | 收口返回游戏的修订展示与失败处理 | 可直接开工 |
| [[ai/plan/task-0465-author-click-validation|0465]] | R2 | 统一普通 Click 文案的作者诊断和应用校验 | [[ai/plan/task-0457-author-working-project-read|0457]]、[[ai/plan/task-0464-author-apply-finish|0464]] |
| [[ai/plan/task-0466-author-story-operations|0466]] | E1a | 迁移 Story Operation 节点及动作列表 | [[ai/plan/task-0459-author-story-directory-resource-open|0459]]、[[ai/plan/task-0462-author-structured-field-conflicts|0462]]、[[ai/plan/task-0463-author-multi-file-commit|0463]] |
| [[ai/plan/task-0467-author-story-travel-nodes|0467]] | E1b | 迁移 Story Transfer 与移动节点 | [[ai/plan/task-0459-author-story-directory-resource-open|0459]]、[[ai/plan/task-0460-author-search-reference-diagnostics|0460]]、[[ai/plan/task-0462-author-structured-field-conflicts|0462]]、[[ai/plan/task-0463-author-multi-file-commit|0463]] |
| [[ai/plan/task-0468-author-story-click-options|0468]] | E1c | 迁移 Story Click 的选项及入口交互 | [[ai/plan/task-0459-author-story-directory-resource-open|0459]]、[[ai/plan/task-0460-author-search-reference-diagnostics|0460]]、[[ai/plan/task-0462-author-structured-field-conflicts|0462]]、[[ai/plan/task-0465-author-click-validation|0465]] |
| [[ai/plan/task-0469-author-story-inspector-presentation|0469]] | E1d | 迁移 Story Inspector 的表现与演出 | [[ai/plan/task-0459-author-story-directory-resource-open|0459]]、[[ai/plan/task-0460-author-search-reference-diagnostics|0460]]、[[ai/plan/task-0462-author-structured-field-conflicts|0462]] |
| [[ai/plan/task-0470-author-entry-activation|0470]] | E2a | 迁移 Entry 接取、重读与触发条件 | [[ai/plan/task-0459-author-story-directory-resource-open|0459]]、[[ai/plan/task-0460-author-search-reference-diagnostics|0460]]、[[ai/plan/task-0462-author-structured-field-conflicts|0462]]、[[ai/plan/task-0463-author-multi-file-commit|0463]] |
| [[ai/plan/task-0471-author-entry-outcomes|0471]] | E2b | 迁移 Entry 奖励、限制与后续动作 | [[ai/plan/task-0470-author-entry-activation|0470]] |
| [[ai/plan/task-0472-author-entry-passive-pools|0472]] | E2c | 迁移 Entry 抽取池成员管理 | [[ai/plan/task-0459-author-story-directory-resource-open|0459]]、[[ai/plan/task-0460-author-search-reference-diagnostics|0460]]、[[ai/plan/task-0463-author-multi-file-commit|0463]]、[[ai/plan/task-0470-author-entry-activation|0470]] |
| [[ai/plan/task-0473-author-ias-shared-controls|0473]] | E3 | 复用 IAS 的引用、条件与效果控件 | [[ai/plan/task-0458-author-world-resource-open|0458]]、[[ai/plan/task-0460-author-search-reference-diagnostics|0460]]、[[ai/plan/task-0462-author-structured-field-conflicts|0462]] |
| [[ai/plan/task-0474-author-init-business-fields|0474]] | E4a | 迁移 Init 的费用、入场效果与揭示 | [[ai/plan/task-0458-author-world-resource-open|0458]]、[[ai/plan/task-0460-author-search-reference-diagnostics|0460]]、[[ai/plan/task-0473-author-ias-shared-controls|0473]] |
| [[ai/plan/task-0475-author-area-topology-access|0475]] | E4b | 迁移 Area 的拓扑、进入条件与揭示 | [[ai/plan/task-0458-author-world-resource-open|0458]]、[[ai/plan/task-0460-author-search-reference-diagnostics|0460]]、[[ai/plan/task-0473-author-ias-shared-controls|0473]] |
| [[ai/plan/task-0476-author-spot-payment-upgrades|0476]] | E4c | 迁移 Spot 的支付和等级升级 | [[ai/plan/task-0458-author-world-resource-open|0458]]、[[ai/plan/task-0462-author-structured-field-conflicts|0462]]、[[ai/plan/task-0473-author-ias-shared-controls|0473]] |
| [[ai/plan/task-0477-author-spot-functions|0477]] | E4d | 迁移 Spot 的功能、揭示和卡池 | [[ai/plan/task-0458-author-world-resource-open|0458]]、[[ai/plan/task-0460-author-search-reference-diagnostics|0460]]、[[ai/plan/task-0462-author-structured-field-conflicts|0462]]、[[ai/plan/task-0473-author-ias-shared-controls|0473]] |
| [[ai/plan/task-0478-author-directory-commands|0478]] | E5 | 完成 Directory 资料与可恢复结构命令 | [[ai/plan/task-0459-author-story-directory-resource-open|0459]]、[[ai/plan/task-0460-author-search-reference-diagnostics|0460]]、[[ai/plan/task-0463-author-multi-file-commit|0463]] |
| [[ai/plan/task-0479-author-legacy-write-guard|0479]] | M2a | 封住已接管包的草稿、包库和热改写口 | 可直接开工 |
| [[ai/plan/task-0480-author-current-format-only|0480]] | M1 | 移除旧作者格式解析与自动迁移 | [[ai/plan/task-0457-author-working-project-read|0457]]、[[ai/plan/task-0479-author-legacy-write-guard|0479]] |
| [[ai/plan/task-0481-author-legacy-writer-exit|0481]] | M2b | 删除失去消费者的旧作者写路径 | 领域控件交付、0479、0480 |
| [[ai/plan/task-0482-author-game-browser-acceptance|0482]] | M3 | 验收高级编辑器的真实浏览器全链路 | [[ai/plan/task-0460-author-search-reference-diagnostics|0460]]、[[ai/plan/task-0463-author-multi-file-commit|0463]]、[[ai/plan/task-0464-author-apply-finish|0464]]、[[ai/plan/task-0465-author-click-validation|0465]]、[[ai/plan/task-0481-author-legacy-writer-exit|0481]] |

编号只表示登记顺序。每项在对应 Task 记录提交、真实消费者、采用的数据地址、验证、旧入口的去向及下一消费者。行为回归按读写、领域与应用就近组织，使用 `npm test -- <测试文件> --maxWorkers=1` 做定向验证。换人时从单个任务正文开始，蓝图用于定位相邻职责。最终验收完成后再关闭本索引。
