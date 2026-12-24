# Task 0917 · 工具导航、目录与浏览实例

状态：待验收

## 1. 任务目标与范围

统一从目录点击到工具实例建立与位置恢复的链路。

## 2. 当前实现

editor-explorer-service、editor-directory、single-tree、browse-instance-manager 与 author-navi 共同处理目录及实例。

主责索引 0917 共 22 条。基准路径样本 `src/ui/workspace/author-bookmarks.ts`、`src/ui/workspace/author-navi.ts`、`src/ui/workspace/author-reference.ts`。关联验证样本 `tests/engineering-modularization/author-bookmarks.test.ts`、`tests/engineering-modularization/author-navi.test.ts`。

## 3. 目标设计

目录查询、展示实例、当前位置与返回历史分别有权威来源。多个筛选共用正式树，不重复构建平行目录。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。核对首次点击、加载中切换、搜索、重试、跨工具定位与返回。按请求和来源身份丢弃过期结果，分离数据构建与 DOM 行为。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/editor-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0916，只以本项实际消费的既有成果为前置。保留现有工程读写、三种版本、历史与工具跳转。测试使用隔离作者工程，不写真实工作稿。作者数据服务本身跨组交给 0933–0935。

## 6. 验收标准

大目录下首次点击能进入，旧响应不覆盖新页。不同筛选和同实体不同位置返回正确，现有 Explorer 行为回归通过。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 核对首次点击、加载中切换、搜索、重试、跨工具定位与返回。
- [x] 大目录下首次点击能进入，旧响应不覆盖新页。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

已完成跨工具导航实际链路改接与独立回归，待负责人验收。

- 保留 BrowseInstanceManager 为浏览记录/active-id/recency 权威、EditorExplorerService 为各类型正常与搜索展开、选中 placement/reveal 的权威，editor-directory、single-tree、editor-explorer-column、editor-explorer-nodes 仍消费同一结构缓存。未构造平行树或第二个实例管理器。
- Controller.rememberWorkbenchMove → EditorLocationHistory.rememberMove：比较实际 active-id、explorer type、placement、视图/折叠；未改变不新增历史。Controller.returnWorkbenchLocation 保留 provider prepare/transitionWorkbench 的事务和 focus/scroll 实际 DOM 恢复，临时 destination reveal 与原 Explorer 快照的条件恢复迁入 restoreEditorLocationExplorer；回滚仍按实际事务反向执行，只撤回本次 locate 的临时 marker 或选中，不覆盖用户之后的目标选择。关闭/更改 resourceKey 的旧实例明确拒绝，失效源、旧响应处理继续由现有 provider generation/source gate 保证。
- editor-return.ts 不再导入 UIController：capture/discard/restore 接受具体导航状态和 activeInit、当前主题、角色/地图/作战有效性、撤销临时主题能力。Controller 以显式 editorReturnActions 绑定实际查询、命令及导航状态；不是重命名宽 controller。原 shop 会话关闭、Map 来源恢复、失效时退回 Game 和服务主题继承均保留。跨工具返回位置与作者文档写入各自独立。
- 533657ef 隔离 baseline：author-view-save、author-editor-history、author-file-version-selection、author-diagnostic-review、editor-explorer-loading、dev-navigation-routing 共 6 文件 48/48 通过。施工后新增 editor-explorer-structure 的 placement/history/transaction rollback 反例，隔离样本 11/11 通过，原 100/1000 数据规模结构复用、搜索与焦点滚动仍过。综合回归在独立源码快照逐组执行（避免多个 Agent 的 .test-artifacts/latest.log 交错），最终结果另见本记录末尾。
- 未验项：实际大项目用户浏览器全链路仍待负责人体验；Story 目录 provider 解耦由 0921 接管，工作台绑定和文档注册生命周期由 0916 接管，未越界改其业务。

组末独立工作树快照回归：editor-explorer-loading 4/4（含旧响应位置保护）、editor-explorer-structure 11/11、dev-navigation-routing 7/7、r1-regressions-document-lifecycle 6/6（同一资源不同来源/实例、关闭失败保持挂载）。联合 13 文件共 96 通过／1 超时失败／1 跳过；超时为 0918 的完整 World+Story 写入及采用重启，非导航断言；原浏览器专项环境门控跳过。

0918 完整 World+Story 写入与采用重启超时用例在同一独立快照单独复跑，原阈值下 1/1 通过，详情见相邻 0918 施工记录。
