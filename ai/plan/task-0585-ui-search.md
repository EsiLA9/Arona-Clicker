# Task 0585 · 剧情全文、引用命中与循环定位

状态：待处理

## 1. 任务目标与范围

各入口进入同一份有序命中结果。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0541|审查 0541]]。

## 2. 当前实现

Story 工作台、Navi 与目录筛选需要不同视图，但同一关键词和来源下的目标不能各自推断。

- `src/ui/story-editor/controller.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/workspace/editor-directory.ts`，直接引用见 `src/ui/story-editor/controller.ts`
- `src/ui/workspace/author-navi.ts`，直接引用见 `src/ui/story-editor/controller.ts`

## 3. 目标设计

语义服务提供可定位声明，全文服务按内容修订建立故事和意群命中。范围、查询、来源及顺序定义结果集，循环游标属于当前实例。引用精确匹配不能退化为文本命中。

搜索命中视图默认全展开；全部故事沿用章节展开，根和命中行提示。目录命中按钮保留占位，悬停浅黄，点击才聚合。搜索历史与章节组织在原有流内切换。

## 4. 施工方案

接通 Story、意群、来源筛选和外部跳转。删除入口私有扫描与循环逻辑，沿用单树、Navi 和统一 Toast；保留用户明确要求的新实例入口。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0561-engine-semantics|0561]]、[[ai/plan/task-0584-ui-projection|0584]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0600-ui-accept|0600]]。

## 6. 验收标准

重复点击当前故事按序循环，回绕只提示一次。切换范围后不沿用旧游标，清空恢复普通展开。结果空、同名异包和换版后均不误跳。

定向回归从 `npm test -- tests/ui/story/story-editor-explorer-identity.test.ts tests/ui/story/story-editor-reference-navi.test.ts` 开始。

## 7. 工作项

- [ ] 统一结果身份与跳转次序。
- [ ] 验证两种树模式、计数和循环。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
