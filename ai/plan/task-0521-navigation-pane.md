# Task 0521 · 紧凑左栏、工具区与滚动归属

状态：待处理

## 1. 任务目标与范围

让列表占据主要高度，搜索、换视图和清除条件无需翻找。 见 [[ai/initiatives/workbench-navigation/README|Rail 与左栏导航裁定]]。

## 2. 当前实现

editor-explorer-column.ts 按 pane 拼接 tools、controls、filters 和 renderEditorDirectoryScroll。editor-directory-scroll.ts 封装 interaction/overlay-scrollbar.ts，entityPane 把新建表单拼进 list。

## 3. 目标设计

标题行展示当前范围及必要动作，只有多个业务视图才提供切换。下一行放搜索输入、清除、必要的提交与筛选按钮。高级条件默认收起，占正常流，按钮标生效数。窄栏保留搜索和清除，低频动作进入行内展开区。

## 4. 施工方案

1. 统一可见 pane 的布局，去除重复标题和占位空行。
2. 让宿主管理绑定、尺寸刷新、滚动恢复和释放。
3. 为新建等临时操作提供按需展开区，取消后还原锚点。

## 5. 依赖与施工边界

依赖 0519，配合 0520。限定左栏，保留地图画布和中右栏滚动语义。

## 6. 验收标准

用 tests/ui/workspace/content-columns.test.ts 补充 Explorer 实例检查。默认及窄栏无横向挤出，Hover 不改变内容宽度。展开条件、拖宽、折叠重开后末项仍可达。极矮时允许外层整体滚动替代内部滚动，避免嵌套抢滚轮。

## 7. 工作项

- [ ] 对照 /game 高级工作台实测并补齐场景样例。
- [ ] 让宿主管理绑定、尺寸刷新、滚动恢复和释放。
- [ ] 为新建等临时操作提供按需展开区，取消后还原锚点。
- [ ] 记录验证结果、未覆盖分支及交接位置。

## 8. 施工记录

待施工。
