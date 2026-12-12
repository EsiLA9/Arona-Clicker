# Task 0505 · 掉落商店与招募池

状态：进行中

## 1. 目标与范围

[高级编辑器实体分区与逐类编辑](../initiatives/workbench-entities/README.md) · 0504 后接入三类列表。复用 0503 的分区描述和 0504 的文档生命周期。

物资 / 掉落表、商店、招募池。负责 `dropTables`、`shops`、`gachaPools`。

## 2. 当前实现

entityPane 通过 documentFields 启用物资表。ShopDef 的 sections 与 entries 以 sectionId 关联，DropTableEntry 用 min/max/weight，GachaPoolDef 的 rates 和 members 是两张独立列表。现有 entity-panel 仅覆盖物品。

## 3. 目标设计

从 contracts/drop-table.ts、shop.ts、gacha-pool.ts 向物资 provider 增加三个同级类型。掉落表中栏按原序展示 entries、guaranteed 与 maxRolls，商店按 sections 组织 entries 并保留未归组项，招募池并排显示消耗、rates 与 members。

右栏随行切到掉落项参数、商品定价或成员详情。显示货币和角色的实际来源，跳转与替换分开。保留 dupRewards，按各自定义区分权重和概率，禁止自动归一化或按显示排序写回。

### 接入与失败处理

在 /game 通过 EditorWorkbench 的 Explorer 提供左树，沿 Controller 的实例切换进入中栏。以 0493 成功装载范围为通用入口。普通包只读，编辑态按来源记录与修订写入工作副本。新建先明确可写包与类型，按表校验键和路径，提交成功后定位新项。列表筛选与折叠不修改数据。保留未展示字段，失效引用显示原键，0500 回填前复查类型和范围。切换时保存选中子项与输入现场，迟到结果不得更新新实例；冲突保留草稿并给出来源路径。硬保存与运行状态沿用 0494。

## 4. 施工方案

新增三表的中栏字段序和逐项编辑。条目序号使用源数组下标，右侧保留所属分区、权重或成员信息。保存将修改合并到原数组，由 saveEntity 进行同源重读和 flush。

## 5. 依赖边界

只改声明，不执行商店购买和随机抽取。无对应分区的商品保留，保底、重复奖励和原有扩展字段完整回读。

## 6. 验收

用 basic_field_reward、abydos-cafe、regular 分别改一行并重开，逐项比较未编辑行、顺序与重复奖励。筛选后修改第二个可见项命中原条目，缺角色显示原键并可修复。

通过 npm test 运行相关行为回归，以实际来源重读结果核对写入边界。在 /game 记录可重放的操作、实际结果与未验项，负责人体验另记。

## 7. 工作项

- [ ] 新增三表的中栏字段序和逐项编辑
- [ ] 接入现有工作台并覆盖失败分支。
- [ ] 对照上述验收记录自动化与体验差异。

## 8. 施工记录

接入掉落、商店和招募池。中栏按原序逐行编辑 JSON，商品展示分区。entity-files 4 张真实表经 flush 重读一致。待补领域级选择器、逐项错误定位和成员跳转。 浏览器集中到 0516，负责人待体验。
