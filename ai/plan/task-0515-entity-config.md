# Task 0515 · 包级配置与扩展值

状态：待处理

## 交付与依赖

[高级编辑器实体分区与逐类编辑](../initiatives/workbench-entities/README.md) · 0504 后接单例写入。复用 0503 的分区描述和 0504 的文档生命周期。

数据包 / 选定包 → 包级设置。负责 `gearConfig`、`characterPersistConfig`、`affectionConfig`、`extras`。

## 建设路径

从 Datapacks 记录详情新增设置树。沿 entity-file-layout.ts 的 configPaths 对应 gear.json、character-persist.json、affection.json、extras.json。目标键为记录加设置名，已有聚合工作文件以实际路径和指针更新，实体布局新建走 config/，不走 id 列表写入。

装备编辑 expItems 和 levelCost，角色持久化编辑 roster、gacha、equips、chatRead，好感编辑 expCurve、expBeyond、maxLevel，extras 按原有值类型逐键编辑。右栏显示来源、未声明和当前值差别，缺项仅在显式创建后写入。角色养成页可直达。

## 接入与失败处理

在 /game 通过 EditorWorkbench 的 Explorer 提供左树，沿 Controller 的实例切换进入中栏。以 0493 成功装载范围为通用入口，包管理另保留显式记录范围。普通包只读，编辑态按来源记录与修订写入工作副本。不存在的配置不能用另一包的同名对象补位。列表筛选与折叠不修改数据。保留未展示字段，失效引用显示原键，0500 回填前复查类型和范围。切换时保存选中子项与输入现场，迟到结果不得更新新实例；冲突保留草稿并给出来源路径。硬保存与运行状态沿用 0494。

## 验收

用基础包 gearConfig、extras 和补建的两项单例验证。打开缺项后关闭零差异，清除可选字段不写默认值；同文件其他键保留。两个包各开同名设置，停用其中一个不改变另一个保存目标。

通过 npm test 运行相关行为回归，以实际来源重读结果核对写入边界。在 /game 记录可重放的操作、实际结果与未验项，负责人体验另记。
