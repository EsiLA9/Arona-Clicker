# Task 0718 · Gallery 角色、物资、表现与规则样例

状态：待验收

## 1. 任务目标与范围

让四组资源共用轻量查看器，以跨表追踪、修改和返回验证组件。每张表至少一个可打开实例。

[立项与分组](../initiatives/gallery-workspaces/README.md) · [实例片段](../initiatives/gallery-workspaces/fixtures.json) · [打开样册](../initiatives/authoring-components/gallery/index.html)。下文 Gallery 路径相对 ai/initiatives/authoring-components/gallery，契约相对 src/data-services/contracts。

## 2. 当前实现

catalog.js 已有内容索引、通用详情和选择回填，entry-selector.js 有选择与取消。契约从 character-variant.ts、character-progression-def.ts、chara-profile.ts、shop.ts、drop-table.ts、gacha-pool.ts、color.ts、common.ts 与 datapack.ts 查。触发器、函数和效果包分别见 src/engine/types/trigger.ts、expression.ts 与 src/engine/contracts/affector.ts。

## 3. 目标设计

| 入口 | 目录和中栏 | 右栏与反查 |
| --- | --- | --- |
| 角色 | 原型下展示变体，档案按同角色键定位。曲线、装备、爱用品、专武、特质可独立查看 | proto 指原型，curve 指曲线。progression 与 owner 交叉核对。档案 avatars[].pic 指图片 |
| 物资 | 物品、掉落、商店、招募。局部商品展开数量和物品选择，掉落列出范围与权重 | entries[].offer.itemId 和掉落 itemId 汇聚到零件。members 与 featured 指变体 |
| 表现 | 图片使用样册占位，资源显示 label，标签显示名称，色组显示色样，主题和配色装备展示摘要 | colorGroupId 同时反查夏日变体与配色装备。图片反查档案。文字同名不连边 |
| 规则 | 强化显示层数，函数展示参数，触发器与效果包给只读摘要。成就显示标题 | achievement.listenerId → listener.milestoneId、areaId。里程碑与监听仍有各自实例 |

变体、装备等列表没有真实归属时保留表级入口。样例未提供的数据写“未模拟”。不为构成完整图而捏造业务关系。

## 4. 施工方案

从 0716 的表登记补字段名称、类型和目标。复用现有卡片、下拉、标签与反查。先贯通零件三处反查，再做桃井、规则和表现。修改数量只收正整数，取消不写，确认后刷新所有打开视图。复杂表达式留摘要。

## 5. 依赖与施工边界

依赖 0716，联查的 IAS 入口由 0717 提供。不恢复旧商店独立页，不执行交易、抽卡、效果或函数。 保持离线、内存编辑与样册视觉语言。产品源码、实际包、引擎与 Gameplay B（MapRun、Operation）均不接入。

## 6. 验收标准

打开仓库补给，将维修包数量从 2 改为 3，再输入 0，拒绝并可恢复。零件反查仍指装备配置、商品与掉落。夏日桃井能查到招募池和色组。社团教室 → 夏日招募 → 夏日桃井，重复打开仍为同一实例。首映在即可返回千禧。逐表核对实例、失效按钮与取消。

用本地浏览器操作并记录入口、结果与未验项。登记和文档分别运行 npm run task -- check、npm run check:docs，检查 git diff --check。项目测试统一经 npm test。

## 7. 工作项

- [x] 补齐四组通用实例与字段映射
- [x] 接通引用和局部编辑
- [x] 检查逐表可达性、失败恢复与反查

## 8. 施工记录

接手 dd51a699。新增 resource-fields.js，角色、物资、规则与表现共用样册字段和引用面板。商品和掉落的选择与数量通过整组校验后一起回填。强化和色组可暂存与取消。补充备用接线及双色样本，重建离线脚本。包配置归组显示，试走延续等概率模拟。未接入交易、效果执行或 Gameplay B。

Edge 在本地 Gallery 逐项打开 Kivotos-R 的 40 个通用资源、千禧 IF 的 35 个通用资源。维修包 2 改 3、非法 0 被拒、整组取消、切换物品后反查更新、掉落上下限、招募变体去重、头像占位与反查、爱用品双向核对、双色应用、首映在即回到千禧均通过。原剧情试走、索引、F2、滚动条、等高顶栏、已有表单及适用世界筛选通过。负责人体验待验收。
