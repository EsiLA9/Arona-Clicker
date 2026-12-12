# Task 0510 · 强化触发与效果定义

状态：待处理

## 交付与依赖

[高级编辑器实体分区与逐类编辑](../initiatives/workbench-entities/README.md) · 0504 后接嵌套规则。复用 0503 的分区描述和 0504 的文档生命周期。

规则 / 强化、触发器、效果包、函数定义。负责 `enhancements`、`triggerDefs`、`affectorPacks`、`funcletDefs`。

## 建设路径

从 fragment-parser.ts 对应定义与 runtime-content-reference-rules.ts 的引用点接入。中栏强化分价格、自动应用、效果和包引用；触发器按 on、condition、once、effects 排列；效果包按 entries 与 capabilities 排列；函数按声明参数及主体编辑。

右栏跟随当前条件或效果路径，显示类型、参数和引用去向。条件组与效果数组保留嵌套顺序，变更分支前说明将移除的字段，允许取消。未知分支保留原值并可回源；预览不执行触发或函数。

## 接入与失败处理

在 /game 通过 EditorWorkbench 的 Explorer 提供左树，沿 Controller 的实例切换进入中栏。以 0493 成功装载范围为通用入口。普通包只读，编辑态按来源记录与修订写入工作副本。新建先明确可写包与类型，按表校验键和路径，提交成功后定位新项。列表筛选与折叠不修改数据。保留未展示字段，失效引用显示原键，0500 回填前复查类型和范围。切换时保存选中子项与输入现场，迟到结果不得更新新实例；冲突保留草稿并给出来源路径。硬保存与运行状态沿用 0494。

## 验收

以 credit_system、first_credit_milestone、user-theme-editor 和合法函数夹具各改一处。深层错误定位到分支，取消切型后值不变，保存再读保持顺序，游戏资源未改变。

通过 npm test 运行相关行为回归，以实际来源重读结果核对写入边界。在 /game 记录可重放的操作、实际结果与未验项，负责人体验另记。
