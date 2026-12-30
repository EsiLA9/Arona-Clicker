# 当前 NEO 接管检查点（非最终验收）

基于当前 main 的实际生产入口、独立浏览器与工作副本测试。本表与 `member-inventory` 一起用于 1223，不是产品运行时注册表。凡未明确证实的嵌套成员不计作完成，旧 UI 不作为新页面模板。

| 范围 | 当前有效入口与证据 | 不计作完成/待补 |
| --- | --- | --- |
| IAS | `neo-world-document` + `neo-world-pages` + `neo-world-rules`，从实际 Entry 抽取公共双栏/身份/引用；3实体13张 Edge 真实截图、归档 exact；进入效果、主线触发、条件/效果、调整次序及历史禁写通过 | 完整异常、断链、失败回执和跨实例综合组合；Theme/Preset/extra 的专用字段另核；改实体 ID / 复制明确另案 |
| Story / Entry | 原实际专页接统一普通双栏、引用与保存；Entry REPL 8测试；真 Chrome 未采用作者稿试播与依赖、返回原实例 | 需最终冷启动及全声明引用检查，旧 UI 不动 |
| 普通实体试点 | `neo-entity-pages` 以明确成员配置与专业子工具接通 Item/Tag；真实 0 价格、清除、父级选择与清除 | 专用属性的深层验证，不从一项字段写入推断整页完成 |
| 角色相关 | Character、Variant、NPC 已有部分真实字段；Gear 层级域校验、Favorite/UniqueWeapon/Traits 等有实际编辑入口 | 成长、角色档案组、好感上限、装备完整成本与效果、各类深层引用 |
| 经济 | Shop 分区、DropTable 基础列表、PassivePool 组合检查与循环保护 | 实际商品供给、价格/库存、支付、奖励、概率的完整实机及复杂行为；Gacha 独立检查 |
| 逻辑与索引 | Funclet、Milestone、Achievement、ResourceDefinition、Tag、StoryDirectory 的部分字段；资源顺序0 / 目录顺序12 实际回读；目录仅编辑声明而不恢复独立浏览模式 | Trigger、Listener 专业动作、Funclet 复杂计算/参数与真实地图语义等仍核验 |
| 表现 | 当前 Map/Pic/Enhancement/ColorEquipment 专页保持原有能力；共用字段和作者来源 | 色组/Theme/ThemeDesign 正在独立接实际数据结构，不重写玩家偏好；其它专业工具全量复核待做 |
| 配置 | 三份配置实际 Edge：缺省/非法/新增/清除，材料增删保留兄弟项；历史只读；同 Mod 未采用 B 写入不变更 A 与运行组合 | 最终共同门槛复验，不把浏览器自动回归代替负责人验收 |
| Markdown | 真 Chrome 未采用包实际 picker→持久保存，baseline保护、失败保留输入、返回原实例 | 文件和目录操作完整工具清单、诊断点击文件/字段需要最终逐项核验 |
| 来源错误 | pending provider 支持Neo，保持同一实例的 retry/close；workbench lifecycle 8测试；未接管声明明确提示，非空白或偷偷回退 | `supportsNeo` 是仍待接管的过渡边界，不移除全局选择 |
| 旧协议持久化 | 正式 /game 已经阻止旧 key 读写，实际新 Entry 可打开，原 key 保留；现行职责另见专项消费者调查 | 1222 自动审查阻断物理退役，用户明确本轮只查现行消费者/迁移缺口；1223 不得绕开阻断，1224–1228 未开始 |

## 实际证据位置

- `.test-artifacts/neo-ias-baseline-1230/`：基准、最终全尺寸图、真实规则交互图、`implementation.json` 三实体归档对照。
- `.test-artifacts/neo-source-final.log`：A/B/C 来源独立与真实 Entry（3 files/12 tests）。
- `.test-artifacts/neo-management-final.log`：现行回执与主页面（6 files/29 tests）。
- `.test-artifacts/neo-entity-summary.json`：普通实体/统一成员写入专项（当前具体数随阶段重跑，以日志为准）。
- `.test-artifacts/current-neo-settings-result.json`、`current-neo-settings-*.png`：3配置、历史、未采用包实际浏览器。
- `.test-artifacts/neo-markdown-preview.log`：真实 Chrome 完整 Markdown 与 Story试播（1/1 end-to-end）。
- `.test-artifacts/neo-workbench-unavailable.log`：工作台不存在或未接管的返回、重试及明确反馈（8/8）。

本表不得代替成员底表：每类业务页面仍需实际写入口、适用条件、事务归属、必要的负例和回读。未达到现行必需能力的门槛前不撤 NEO/旧模式开关。
