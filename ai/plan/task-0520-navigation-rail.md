# Task 0520 · Rail 分组与关注内容切换

状态：待处理

## 1. 任务目标与范围

作者一眼分辨切换左栏和打开管理工具，常用目录一次点击可达。 见 [[ai/initiatives/workbench-navigation/README|Rail 与左栏导航裁定]]。

## 2. 当前实现

editor-workbench.ts 的 createEditorWorkbenchRail 顺序拼接 navigation 和 command。editor-workspace.ts 生成按钮，controller/controller.ts 局部调用 reflectEditorWorkspaceRail。

## 3. 目标设计

保留现有目录身份及顺序，目录连续排列，管理命令以间距或分隔线区分。图标统一占位、悬停给全名，只有当前目录有按下态。高度不足时目录区可滚动，当前项可见，工具不遮住末项。重复选择保留现场。

## 4. 施工方案

1. 按 0519 校对可达入口及图标。
2. 让初次渲染与局部反映共用同一注册描述，保留 documentOnly 排除。
3. 接通切换失败回退与专注布局恢复。

## 5. 依赖与施工边界

依赖 0519。保持管理工具原有开实例语义，不新增二级 Rail 或自动调整顺序。

## 6. 验收标准

以 r1-regressions.test.ts 的 pack-management、story 切换及 workbench-registration.test.ts 的新增提供者复测。未保存输入、活动标签和 Ribbon 不随目录切换改变。切换失败保留原按下态，专注退出恢复原目录。

## 7. 工作项

- [ ] 对照 /game 高级工作台实测并补齐场景样例。
- [ ] 让初次渲染与局部反映共用同一注册描述，保留 documentOnly 排除。
- [ ] 接通切换失败回退与专注布局恢复。
- [ ] 记录验证结果、未覆盖分支及交接位置。

## 8. 施工记录

待施工。
