# Task 0858 · 记录刷新与浏览恢复验收

状态：待验收

## 1. 任务目标与范围

保证实时统计更新不干扰玩家浏览。

## 2. 当前实现

next-records-page.ts 有 refreshNextRecordsSummary 和 refreshNextRecordsPage。tests/engineering-modularization/records-update-wave.test.ts 涉及页面更新行为。

## 3. 目标设计

数字变化仅更新对应摘要，受影响分类才刷新条目。保留当前对象与各栏滚动，失效时提供明确回退。

## 4. 施工方案

梳理原刷新选择器、图鉴弹窗刷新和新三栏绑定，清除已替换的单页结构依赖。补分类定位、活动更新与旧会话隔离回归。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-records/README]]。接续 0857。对照原记录页统计与完整图鉴，保持 Legacy 调用和新页互不干扰。

## 6. 验收标准

滚至长列表中段后触发真实变化、切分类再返回、换主题及重新进入。无回顶、重复操作或资料泄漏，留对照截图。

## 7. 工作项

- [x] 保证实时统计更新不干扰玩家浏览。
- [x] 滚至长列表中段后触发真实变化、切分类再返回、换主题及重新进入。无回顶、重复操作或资料泄漏，留对照截图。

## 8. 施工记录

共用既有 retained refresh 与绑定生命周期，按当前分类取投影，只 patch 变化 DOM；按分类/范围/对象记忆三个滚动区，离开释放委派。真实 Controller 既有 Next/Legacy 正常路径波处理均通过（每轮一次 read、无变化无节点 mutation、实际数值原文本节点、旧行身份/焦点/滚动、插入、退役 owner 无后续读）。专项自动化证据 .test-artifacts/next-records-tests.log / .json；浏览器联调由当前组末统一采证。


两尺寸实图 game-system-final-02-records.png、02-achievements.png、02-characters.png、14-compact-records.png（同前缀）。成功采用新会话后记录选择重新核实，实际仍有合法交易分类与回执。
