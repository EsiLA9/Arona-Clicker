# Task 0591 · 从诊断定位到修复预览

状态：待验收

## 1. 任务目标与范围

能从错误定位到原声明，并知道修改会影响谁。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0542|审查 0542]]。

## 2. 当前实现

检查栏、恢复树和资源请求都要处理坏文件、未生效定义与只读来源。

- `src/ui/workspace/editor-review.ts`，直接引用见 `src/ui/runtime-editor/world-browser.ts`
- `src/ui/workspace/editor-recovery-tree.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/workspace/editor-resource-request.ts`，直接引用见 `src/ui/controller/controller.ts`

## 3. 目标设计

按编译报告展示阶段、规则、影响范围和来源链。选择错误优先定位具体字段，语法错误打开可修复原文，缺依赖提供来源解释而非制造空对象。

显示有效绑定与其他候选，重命名前列出将改字段、只读阻碍与未确认的文本命中。用户确认后按一个变更集提交，换版强制重新预览。

## 4. 施工方案

复用 0561 与 0587，接通引用选择、恢复和重命名，删除按中文错误猜目标、按路径写第一项和本地重建引用图。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0561-engine-semantics|0561]]、[[ai/plan/task-0587-ui-fields|0587]]、[[ai/plan/task-0589-ui-history|0589]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0597-ui-inspect|0597]]、[[ai/plan/task-0599-ui-extension|0599]]。

## 6. 验收标准

坏稿可打开，覆盖来源可切换，取消零写入。修复后新报告清除旧错误，旧回调不会回填，批量修改能一次撤销。

定向复验使用 `tests/ui/workspace/author-diagnostic-review.test.ts`、`tests/engineering-modularization/{content-query,working-content-query,author-editor-history,current-project-layout}.test.ts`；其中坏稿从已挂载包详情按钮真实进入，回读作者文件，检查重复字段的定位、迟到报告以及取消和过期提交都不写入。

## 7. 工作项

- [x] 按报告定位到字段或原文。
- [x] 交付带权限与版本检查的修复预览。
- [x] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

包管理详情的「内容诊断」使用现有 `openWorkingContentQuery`，保留启用草案作为该报告的绑定选择。报告同时显示诊断阶段、规则、原始来源与关联候选，区分实际生效、冲突、覆盖来源和不可确认。每批诊断继续用现有结果分页；改名选单限定当前记录的前 100 条 Story，更多声明继续使用既有 Story 工具。仅打开报告不会编辑文件；诊断数据在调用诊断查询时才生成，不给普通全文搜索和运行视图付出额外解析代价。

定位携带包记录、记录 epoch、文件修订 token、路径和 JSON Pointer；只在已证明是原文件时打开现有工作文件界面。合法位置选中精确 JSON 内容，损坏语法保留可编辑原文，不猜测同名字段、替代来源或相邻文件。只读和不完整来源只显示其可证信息。异步回调由视图归属和请求代际共同约束。

已接通现有 Story 安全改名计划，另支持为当前生效 Entry 的结构化缺失 Story 引用选择唯一可验证的目标。预览显示原值、后值、文件和字段，未确认零写入。只有同一份报告和同一份工作修订可以确认，复用带 file token 和原值的抽查、一次工作副本写入及共享撤销；跨记录写入、未知旧值、组织记录未校验、自由文本等不会被自动重写，不另建缓存或历史。表单中损坏的输入仍可通过工作文件修复，不把不完整报告当成已通过构建。

验证：云端 Node 2 GiB、单 worker 定向 5 套 20 项通过，TypeScript 与架构门禁通过。Chromium 131 用真实 IndexedDB，在工作台包管理（夹具用 DOM 选择记录）以可信鼠标点击「内容诊断」和「定位原文」，找到正确坏文件与原字节文本、工作副本未变、无未捕获异常；挂载回归另外覆盖正确字段选区、活动 Entry 修复预览、取消零写入、过期拒绝、保存后单步撤销、旧报告迟到。未把挂载夹具等同于 Windows、Android 或真实浏览器的完整修复/撤销链。
