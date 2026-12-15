# Task 0561 · 内容查询、反向引用与变更预览

状态：待验收

## 1. 任务目标与范围

让工作稿和运行视角都查询既有构建结果。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/task-0532|审查 0532]]。

## 2. 当前实现

施工前，作者侧索引和运行浏览器分别查目录、反向引用及候选。当前两边再经既有的链接结果，分别投影为工作稿和已采用报告。

- `src/data-services/authoring/authoring-project-index.ts`，直接引用见 `src/data-services/datapack/pack-release.ts`
- `src/data-services/authoring/reference-index.ts`，直接引用见 `src/data-services/authoring/authoring-project-index.ts`
- `src/data-services/registry/runtime-content-browser.ts`，直接引用见 `src/arona-clicker/runtime/runtime-game-instance.ts`

## 3. 目标设计

查询必须绑定 0558 报告身份或采用版本。按业务键查有效定义，按声明查物理来源，显式请求全部候选。结果携带覆盖解释、完整性、下一页凭据，缺失与未验证分开。

链接事实由 0557 唯一产生。重命名只计算目标变更、受影响引用、只读阻碍和预期值。弱文本命中仅提示。移动文件不重写逻辑引用，计划交 0562 执行。

## 4. 施工方案

引擎先接工作视角、Story 改名、正式采用视角与运行 Codex 静态引用。同一报告换页不重新编译，不按标题补选实体。全文分词、资源选择器和各高级编辑器的统一展示列由 0577 之后的前端任务负责。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0558-engine-compile|0558]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0576-engine-accept|0576]]、[[ai/plan/task-0585-ui-search|0585]]、[[ai/plan/task-0586-ui-navigation|0586]]、[[ai/plan/task-0587-ui-fields|0587]]、[[ai/plan/task-0589-ui-history|0589]]、[[ai/plan/task-0591-ui-diagnostics|0591]]。

## 6. 验收标准

同名双来源能分别查到，停用顶层后运行查询改变而工作查询仍可见。换版续页明确失效，重命名遇只读引用零写入，双向边可互查。

定向回归从 `npm test -- tests/engineering-modularization/{authoring-project-index,content-query,working-content-query,current-project-layout}.test.ts tests/engineering-modularization/engine-vertical/product.test.ts` 开始。

## 7. 工作项

- [x] 接通两种视角的同一查询入口。
- [x] 交付可检查、可拒绝的只读变更计划。
- [x] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

第一段已将工作台 ContentQuery 绑定到一次固定的来源向量和选择，复用 0557 的覆盖与绑定，不从查询分支回读文件或运行注册表。有效候选、同源声明、未选稿、绑定入边、声明提及、缺口、精确翻页与作废可独立验证。当前 Story 作者改名按钮先读取工作报告并显示实际计划，只通过 0562 提交同包的已核对文件差异；搬迁计划在不依赖组织控制文件时保留逻辑引用。发现外包引用、可变化的选择依赖、缺少物理地址或待修正输入时拒绝，不写一半。

- `npm test -- tests/engineering-modularization/content-query.test.ts tests/engineering-modularization/working-content-query.test.ts tests/engineering-modularization/authoring-project-index.test.ts tests/engineering-modularization/content-incremental.test.ts --maxWorkers=1 --reporter=verbose`：4 文件、20/20，包含真实 Runtime 的工作稿进入、精确改名回执、引用不随搬迁误改、外包阻断和迟到查询作废。尚不代表实例安装后视角和产品 Story 按钮的联合浏览器验收。
- 工作计划不承担组织侧控制文件重写、跨两个记录写入或把已存在歧义自动解释成可执行改名；此类输入有明确阻断原因。已有组织命令继续在 0562 同包提交写入，不另开旧作者实现。

第二段将活实例的查询绑定到宿主实际安装并持久采用的报告。已采用的作者文件使用提交的物理文件版本和包记录世代，查询不当成写许可；合并值来自已封存 Registry 安装材料，不重做覆盖。运行 Codex 的静态引用来自同一套报告，旧实例持有的 Codex 及翻页凭据在换代后不再返回旧内容。只有没有正式报告的独立测试宿主和真正的运行时增补规则能使用受限 Registry 投影。

- 产品联合测试用真实 ZIP 与独立应用实例，核对 r1/r2/r3 的物理路径、保存未采用不换查询、换代后旧页失效和另一个实例不受影响；通过 Codex 入口核对 Spot 的有效来源以及 Area 绑定。命令见后续 0576 验收任务。
- 终端 `datapack:layout find/refs` 已退出旧目录及反向扫描，改走只读内容查询。默认是声明视角；显式 `--effective` 选用真实依赖和顺序后才返回绑定入边，已用 ZIP→CLI 对照实跑 2（缺依赖）、0（真入边）、1（停用的旧参数）。
- 引擎交付包含同包 Story 改名和不触及逻辑引用的物理搬迁。其它资源的编辑器控件、统一 Navi 面板与更细前端诊断归 0577–0599。跨包改名持久化不是本任务承诺，不冒充已交付。
