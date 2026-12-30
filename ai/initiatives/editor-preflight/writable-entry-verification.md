# 1278 · 入口身份及六项可写补验

产品基线 bd3037a7；计划 072d26cf。独立 msedge headless 新浏览器上下文、独立本机 Vite 5690 /game，未连接用户现有浏览器/存储。实际完成已采用 Base 编辑副本 + 同名版本交换并应用两个开发样本包（area-achievement-demo、addition-test）。普通内置 gameplay-b 的同名版本交换被正式包管理拒绝（run2），不放宽保护；在正式采用的 Base 编辑副本中准备独立玩法地图作者声明 base:map:qa-1278，未把工作稿偷偷采用。其作为可写样本，原内置 map 另测只读。五类空缺作者声明亦用同一合成库准备，不碰仓库真实数据。

## 真浏览器证据：36 声明 + 3 配置

按当前 DATAPACK_LIST_FIELDS/SINGLETON_FIELDS 集合及明确样本键核对；调用 openAuthorDeclaration / settingDocumentSeed，检查 active 实例的 packHint、Provider 和实际目标键，无退回首选候选。右栏或中栏实际文本包含目标键（配置为 recordId），且可写组件均至少一个；当前工作副本 revision 与目录 editingMode 一并记录。Story provider 的独立 story 目标由 snapshot.target.kind 表达而非 table 字段；通用脚本诊断字段误显示 undefineds，不是入口错位，run3/4 实际状态为 kind:story、对应 ID 和当前来源。其余入口的表/目标均匹配。下表不是逐字段真实写入计数。

来源简称：

- B: `editing:b6321fed-4ffc-4cb6-8614-57cbe96411a3`
- A: `editing:a8ce04a4-a73c-4463-927d-d8dff2b565e4`
- T: `editing:4bf74872-6920-4b09-b1cd-f5f23c42ffba`

| 表/实际目标 | 预期及实际 owner | provider | revision | 现行可编辑控件数* |
| --- | --- | --- | --- | --- | --- |
| inits / base:init:schale_office | B / B | world | 1 | 10 |
| areas / base:area:schale_main | B / B | world | 1 | 10 |
| spots / base:spot:credit_printer | B / B | world | 1 | 16 |
| maps / base:map:qa-1278 | B / B | entity-document | 1 | 14 |
| areaMaps / base:area-map:abydos | B / B | entity-document | 1 | 20 |
| enhancements / base:enhancement:credit_system | B / B | entity-document | 1 | 17 |
| activeStories / base:activestory:shiroko_drink | B / B | story | 1 | 17 |
| passiveStories / base:passivestory:schale_briefing | B / B | story | 1 | 21 |
| stories / base:story:abydos_daily_committee | B / B | story | 1 | 5 |
| storyDirectories / base:story-directory:neo-qa | B / B | entity-document | 1 | 24 |
| items / base:item:energy_drink | B / B | entity-document | 1 | 14 |
| dropTables / base:droptable:abydos_field | B / B | entity-document | 1 | 2 |
| triggerDefs / base:trigger:first_credit_milestone | B / B | entity-document | 1 | 2 |
| milestones / area-achievement-demo:milestone:steady-credit | A / A | entity-document | 0 | 1 |
| milestoneListeners / area-achievement-demo:milestone-listener:steady-credit | A / A | entity-document | 0 | 4 |
| achievements / area-achievement-demo:achievement:steady-credit | A / A | entity-document | 0 | 8 |
| funcletDefs / base:funclet:neo-qa | B / B | entity-document | 1 | 2 |
| characters / arona | B / B | entity-document | 1 | 10 |
| resourceDefinitions / base:resource:credit | B / B | entity-document | 1 | 10 |
| pics / base:avatar(pic):hoshino | B / B | entity-document | 1 | 16 |
| charaProfiles / hoshino | B / B | entity-document | 1 | 22 |
| passivePools / base:passivepool:schale_root | B / B | entity-document | 1 | 6 |
| npcs / base:npc:ayane | B / B | entity-document | 1 | 4 |
| characterVariants / base:variant:arona | B / B | entity-document | 1 | 22 |
| cultivateCurves / base:cultivatecurve:standard | B / B | entity-document | 1 | 88 |
| colorGroups / base:colorgroup:schale-solid | B / B | entity-document | 1 | 8 |
| colorEquipments / base:colorequipment:schale-badge | B / B | entity-document | 1 | 10 |
| themeDesigns / addition-test:themedesign:observatory | T / T | entity-document | 0 | 4 |
| themes / base:theme:area-abydos_campus | B / B | entity-document | 1 | 20 |
| favoriteItems / base:favorite:neo-qa | B / B | entity-document | 1 | 6 |
| uniqueWeapons / base:unique:neo-qa | B / B | entity-document | 1 | 6 |
| traits / base:trait:neo-qa | B / B | entity-document | 1 | 4 |
| gears / base:gear:attack-hat | B / B | entity-document | 1 | 8 |
| gachaPools / base:gachapool:regular | B / B | entity-document | 1 | 8 |
| shops / base:shop:abydos-cafe | B / B | entity-document | 1 | 6 |
| tags / experimental | T / T | entity-document | 0 | 6 |
| gearConfig / gearConfig | B / B | entity-settings | 1 | 16 |
| characterPersistConfig / characterPersistConfig | B / B | entity-settings | 1 | 8 |
| affectionConfig / affectionConfig | B / B | entity-settings | 1 | 4 |

*可编辑输入、选择、显式 edit 模式或条件编辑入口计数，非字段数量；39 个入口均在可写记录上挂载，并有编辑控件，6 类真改值；另外 1 个只读实机对照，1 个未采用拒绝反例。未逐项实写 33 个其他入口的全部字段。

## 六组真实写入

每组打开实际文档、使用控件输入/条件编辑/Navi，等待 workingCopies 保存状态与真 IDB author-receipts，读取 author-pack head、author-revision、author-file 原始文件值和回执；关闭该浏览实例再打开，冷重载整个 /game 再打开验证相同实体文件。没有使用工作副本命令替代这六笔业务编辑。

| 表/字段 | 前 → 后 | 文件 | head/rev/fileRev | 实际 receipt batch | 重开/冷读 |
| --- | --- | --- | --- | --- | --- | --- |
| maps.name | 废墟调查 → 废墟调查 QA1278 | maps/base%3Amap%3Aqa-1278.json | 1→2 / 1→2 / 1→2 | 6a4a9ae7-0771-4c76-91f9-a5089fa81eb8 | 通过 |
| milestones.condition | 6 → AND(7) | 01-achievements.json | 0→1 / 0→1 / 0→1 | 8e428d06-1633-45bc-96ab-6d032bc070b5 | 通过 |
| milestoneListeners.milestoneId | area-achievement-demo:milestone:steady-credit → area-achievement-demo:milestone:archive-fragments | 01-achievements.json | 1→2 / 1→2 / 1→2 | a1530081-de13-4772-925e-093ba72196bf | 通过 |
| achievements.title | 慢慢积起的补给 → 慢慢积起的补给 QA1278 | 01-achievements.json | 2→3 / 2→3 / 2→3 | 328e7f2c-33e9-43c2-bdb0-28728e9d2856 | 通过 |
| themeDesigns.name | 观测站夜色 → 观测站夜色 QA1278 | 04-records.json | 0→1 / 0→1 / 0→1 | 83da500b-386b-4d8b-a30c-2f2766d71a8f | 通过 |
| tags.name | 实验内容 → 实验内容 QA1278 | 04-records.json | 1→2 / 1→2 / 1→2 | e118afea-990e-4098-9768-a12186ec99f3 | 通过 |

- 里程碑的原条件是“累计自动生产”>=6；改阈值为7时编辑器以单叶 AND 规范化写回，其目标、比较符、引用保持原样。run5 的测试初始预期未包含 AND，实写已有成功但不计通过；修正针对业务语义的断言后 run6 完整通过。
- 同 Mod 未采用编辑副本 `editing:9603c21a-5745-4318-aac2-a68920ef6a04`：openAuthoringWorkingView 拒绝，未创建工作副本，openAuthorDeclaration=false，未获取访问权。
- 正式采用普通只读包 gameplay-b@1.0.1：真实打开 gameplay-b:map:ruins-field-trip，entity-document 名称控件 disabled。
- 所有六笔前后各实体 Registry 查询相同（合成 map 未被采用故前后均不存在运行定义）；整个正式运行采用来源、原内置 map、worldProgressId、activeInit 在写入及冷读取后保持不变。浏览器 pageerror 零，最终六笔无失败。

## 日志、复跑与未验收

本机 .test-artifacts/preflight-1278/verify.mjs（依赖上一轮同一目录记录的 neo1261-harness.mjs 及入口样本 JSON）是复跑脚本；根目录运行 node .test-artifacts/preflight-1278/verify.mjs。run6.log、final-result.json、.test-artifacts/neo1278-r6-result.json 留存证据；截图 .test-artifacts/neo1278-r6-written-*.png、neo1278-r6-readonly-builtin-map.png。脚本早期 run1 刷新未及时出现新包卡片，run2 合法禁止互换内置 gameplay-b，run4 测试证据收集器因 blob.text 异步后 IDB readonly transaction 已关闭而失败；均保留记录，run6 一次完整端到端通过；无修改产品以修复脚本。仅测试本轮实际范围，不重跑 1277 全仓，无人工美学验收，无集中退役。
