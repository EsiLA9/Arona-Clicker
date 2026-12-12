# Task 0515 · 包级配置与扩展值

状态：进行中

## 1. 目标与范围

[高级编辑器实体分区与逐类编辑](../initiatives/workbench-entities/README.md) · 0504 后接单例写入。复用 0503 的分区描述和 0504 的文档生命周期。

数据包 / 选定包 → 包级设置。负责 `gearConfig`、`characterPersistConfig`、`affectionConfig`、`extras`。

## 2. 当前实现

entity-file-layout.ts 的四个固定路径用于实体布局，旧聚合包则在 JSON 分片内含多个顶层键。工作副本通过 editableWorkingFile、workingFileText 和 copies.write 读取与持久化。

## 3. 目标设计

从 Datapacks 记录详情新增设置树。沿 entity-file-layout.ts 的 configPaths 对应 gear.json、character-persist.json、affection.json、extras.json。目标键为记录加设置名，已有聚合工作文件以实际路径和指针更新，实体布局新建走 config/，不走 id 列表写入。

装备编辑 expItems 和 levelCost，角色持久化编辑 roster、gacha、equips、chatRead，好感编辑 expCurve、expBeyond、maxLevel，extras 按原有值类型逐键编辑。右栏显示来源、未声明和当前值差别，缺项仅在显式创建后写入。角色养成页可直达。

### 接入与失败处理

在 /game 通过 EditorWorkbench 的 Explorer 提供左树，沿 Controller 的实例切换进入中栏。以 0493 成功装载范围为通用入口，包管理另保留显式记录范围。普通包只读，编辑态按来源记录与修订写入工作副本。不存在的配置不能用另一包的同名对象补位。列表筛选与折叠不修改数据。保留未展示字段，失效引用显示原键，0500 回填前复查类型和范围。切换时保存选中子项与输入现场，迟到结果不得更新新实例；冲突保留草稿并给出来源路径。硬保存与运行状态沿用 0494。

## 4. 施工方案

以包记录和设置名打开独立标签。按实际分片定位对象，缺项仅在有实体布局时提供显式创建。保存比较原对象与最新对象，冲突保留原输入；仅覆盖目标键并 flush。

## 5. 依赖边界

复用数据包 Explorer 和 0502 标签。设置无实体 ID，不进入列表操作。禁止自动向只读包添加默认值。

## 6. 验收

用基础包 gearConfig、extras 和补建的两项单例验证。打开缺项后关闭零差异，清除可选字段不写默认值；同文件其他键保留。两个包各开同名设置，停用其中一个不改变另一个保存目标。

通过 npm test 运行相关行为回归，以实际来源重读结果核对写入边界。在 /game 记录可重放的操作、实际结果与未验项，负责人体验另记。

## 7. 工作项

- [ ] 以包记录和设置名打开独立标签
- [ ] 接入现有工作台并覆盖失败分支。
- [ ] 对照上述验收记录自动化与体验差异。

## 8. 施工记录

四项聚合设置回读通过，校验相邻表保留与过期目标拒绝。当前按 JSON 对象编辑，待细分字段控件和从养成页直达。浏览器与负责人待体验。
