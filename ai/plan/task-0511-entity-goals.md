# Task 0511 · 里程碑监听与成就

状态：待处理

## 交付与依赖

[高级编辑器实体分区与逐类编辑](../initiatives/workbench-entities/README.md) · 0510 后打通成就链。复用 0503 的分区描述和 0504 的文档生命周期。

规则 / 目标 → 成就、监听、里程碑。负责 `milestones`、`milestoneListeners`、`achievements`。

## 建设路径

依 contracts/datapack.ts 在规则下给三张平级表，默认展开成就。从 achievement.listenerId 到 listener.milestoneId 和 areaId 绘制可点关系，反向用实际引用查找，缺链也保留节点。

中栏成就编辑 title、clue、rewardDescription，监听编辑区域、里程碑与 then，里程碑编辑 condition。右栏把奖励描述与实际执行效果分开，允许跳 IAS。复用 0510 条件编辑，禁止改描述时改发奖。

## 接入与失败处理

在 /game 通过 EditorWorkbench 的 Explorer 提供左树，沿 Controller 的实例切换进入中栏。以 0493 成功装载范围为通用入口。普通包只读，编辑态按来源记录与修订写入工作副本。新建先明确可写包与类型，按表校验键和路径，提交成功后定位新项。列表筛选与折叠不修改数据。保留未展示字段，失效引用显示原键，0500 回填前复查类型和范围。切换时保存选中子项与输入现场，迟到结果不得更新新实例；冲突保留草稿并给出来源路径。硬保存与运行状态沿用 0494。

## 验收

导入 datapack-dev/area-achievement-demo，核对每类两条。从成就打开区域后返回，断开监听引用的夹具能定位错误并修复。比较保存差异只含目标字段，运行完成事实未被写入。

通过 npm test 运行相关行为回归，以实际来源重读结果核对写入边界。在 /game 记录可重放的操作、实际结果与未验项，负责人体验另记。
