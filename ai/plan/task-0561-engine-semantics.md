# Task 0561 · 内容查询、反向引用与变更预览

状态：待处理

## 1. 任务目标与范围

让工作稿和运行视角都查询既有构建结果。归属 [[ai/initiatives/engine-pipeline/README|管线与接口裁定]]，对应 [[ai/initiatives/module-health/reports/task-0532|审查 0532]]。

## 2. 当前实现

createAuthoringProjectIndex 自建目录与引用表，运行浏览器另有查询路径。

- `src/data-services/authoring/authoring-project-index.ts`，直接引用见 `src/data-services/datapack/pack-release.ts`
- `src/data-services/authoring/reference-index.ts`，直接引用见 `src/data-services/authoring/authoring-project-index.ts`
- `src/data-services/registry/runtime-content-browser.ts`，直接引用见 `src/arona-clicker/runtime/runtime-game-instance.ts`

## 3. 目标设计

查询必须绑定 0558 报告身份或采用版本。按业务键查有效定义，按声明查物理来源，显式请求全部候选。结果携带覆盖解释、完整性、下一页凭据，缺失与未验证分开。

链接事实由 0557 唯一产生。重命名只计算目标变更、受影响引用、只读阻碍和预期值。弱文本命中仅提示。移动文件不重写逻辑引用，计划交 0562 执行。

## 4. 施工方案

用 Story、Operation 和资源选择器替换各自遍历。删除查询时重新编译、按标题选首项及页间悄悄换版。全文分词与显示排序归前端。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0558-engine-compile|0558]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0576-engine-accept|0576]]、[[ai/plan/task-0585-ui-search|0585]]、[[ai/plan/task-0586-ui-navigation|0586]]、[[ai/plan/task-0587-ui-fields|0587]]、[[ai/plan/task-0589-ui-history|0589]]、[[ai/plan/task-0591-ui-diagnostics|0591]]。

## 6. 验收标准

同名双来源能分别查到，停用顶层后运行查询改变而工作查询仍可见。换版续页明确失效，重命名遇只读引用零写入，双向边可互查。

定向回归从 `npm test -- tests/engineering-modularization/authoring-project-index.test.ts tests/data/runtime-content/runtime-content-browser.test.ts` 开始。

## 7. 工作项

- [ ] 接通两种视角的同一查询入口。
- [ ] 交付可检查、可拒绝的只读变更计划。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
