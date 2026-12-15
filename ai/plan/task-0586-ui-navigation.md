# Task 0586 · World、收藏和跨工具返回

状态：待处理

## 1. 任务目标与范围

无挂载行也能定位正确声明并恢复原视图。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0540|审查 0540]]。

## 2. 当前实现

dev-navigation 的 World 行缺失场景已有失败，author-navi 的列表和 editor-return 不该各自保存 DOM 作为地址。

- `src/ui/development/dev-navigation.ts`
- `src/ui/workspace/author-navi.ts`，直接引用见 `src/ui/story-editor/controller.ts`
- `src/ui/workspace/editor-return.ts`，直接引用见 `src/ui/controller/controller.ts`

## 3. 目标设计

历史项保存来源、资源、视图意图、查询、展开与锚点。先查真实身份，再展开必要祖先，最后等待行可见。定位成功才推进历史，搜索历史和浏览栈分开。

World 补检索入口，收藏与开发跳转走同一导航命令。目标缺失显示失效，多解显示来源；取消或失败恢复原选择与滚动，异步结果受宿主代次约束。

## 4. 施工方案

撤掉按行标签文本猜选、找不到就选首行和历史路径双读。复用 0499–0500；收藏不隐式启用依赖包。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0561-engine-semantics|0561]]、[[ai/plan/task-0581-ui-document|0581]]、[[ai/plan/task-0584-ui-projection|0584]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0600-ui-accept|0600]]。

## 6. 验收标准

World 到 Story 再返回，含筛选隐藏目标、未挂载和加载失败三例。失效收藏不打开同名对象，快速返回不产生额外历史。

定向回归从 `npm test -- tests/ui/development/dev-navigation.test.ts tests/engineering-modularization/author-navi.test.ts tests/ui/runtime-editor/runtime-editor-world-browser.test.ts` 开始。

## 7. 工作项

- [ ] 统一地址解析与历史提交。
- [ ] 恢复异步返回和收藏失效行为。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
