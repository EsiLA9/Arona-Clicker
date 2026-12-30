# 当前 NEO 接管检查点（非最终验收）

基于当前 main 的实际生产入口、独立浏览器与工作副本测试。本表与 `member-inventory` 一起用于 1223，不是产品运行时注册表。凡未明确证实的嵌套成员不计作完成，旧 UI 不作为新页面模板。

| 范围 | 当前有效入口与证据 | 不计作完成/待补 |
| --- | --- | --- |
| IAS | `neo-world-document` + `neo-world-pages` + `neo-world-rules`，从实际 Entry 抽取公共双栏/身份/引用；3实体13张 Edge 真实截图、归档 exact；进入效果、主线触发、条件/效果、调整次序及历史禁写通过 | 完整异常、断链、失败回执和跨实例综合组合；Theme/Preset/extra 的专用字段另核；改实体 ID / 复制明确另案 |
| Story / Entry | 原实际专页接统一普通双栏、引用与保存；Entry REPL 8测试；真 Chrome 未采用作者稿试播与依赖、返回原实例 | 需最终冷启动及全声明引用检查，旧 UI 不动 |
| 普通实体试点 | `neo-entity-pages` 以明确成员配置与专业子工具接通 Item/Tag；真实 0 价格、清除、父级选择与清除 | 专用属性的深层验证，不从一项字段写入推断整页完成 |
| 角色相关 | Character、Variant、NPC、CharaProfile 的部分真实字段；Gear 层级、费用与效果用公共工具；Favorite/UniqueWeapon/Traits 已有实际编辑入口。培养曲线专页真实 Edge 验证缺省、0、非法值、上限不截断、历史 | characters.bond，variants.progression（技能/装备槽/好感等）、favorite stages/unique stars 的全部成本/效果/解锁；培养复杂加成原样保留 |
| 经济 | Shop 分区与有限商品供给、库存、价格真实 shared payment editor；DropTable 列表、PassivePool 条件与循环防护；Gacha 专页正在验证完整来源及历史 | 商店 purchase、reveal、onPurchase；掉落复杂条件、被动池 tags、抽取运行语义和复杂动态表达式；Gacha 只按实际写入口验收 |
| 逻辑与索引 | Funclet、Milestone、MilestoneListener、TriggerDefs、Achievement、ResourceDefinition、Tag、StoryDirectory 的明确成员，Trigger 与 IAS 共用实际事件工具；资源顺序0 / 目录顺序12 实际回读；目录只改声明，不恢复浏览模式 | 非常量 Funclet 计算树、复杂动态效果、更多专业字段；Gameplay B 目前专页提供入口和真实图结构，场景/卡/单位全图候选编辑必须独立设计，不当 AreaMap 节点处理 |
| 表现 | 当前 Map/Pic/Enhancement/ColorEquipment 专页保持原有能力；共用字段和作者来源 | 色组/Theme/ThemeDesign 正在独立接实际数据结构，不重写玩家偏好；其它专业工具全量复核待做 |
| 配置 | 三份配置实际 Edge：缺省/非法/新增/清除，材料增删保留兄弟项；历史只读；同 Mod 未采用 B 写入不变更 A 与运行组合 | 最终共同门槛复验，不把浏览器自动回归代替负责人验收 |
| Markdown | 真 Chrome 未采用包实际 picker→持久保存，baseline保护、失败保留输入、返回原实例 | 文件和目录操作完整工具清单、诊断点击文件/字段需要最终逐项核验 |
| 来源错误 | pending provider 支持Neo，保持同一实例的 retry/close；workbench lifecycle 8测试；未接管声明明确提示，非空白或偷偷回退 | `supportsNeo` 是仍待接管的过渡边界，不移除全局选择 |
| 旧协议持久化 | 正式 /game 已经阻止旧 key 读写，实际新 Entry 可打开，原 key 保留；`persistence-consumers.md` 已完成真实消费者调查并发现当前未受理文本无提示丢失。独立现行修复真实 Edge 验证非法输入跨页、节点、实例、历史返回保留；组字、取消与明确放弃；12项独立回归通过 | 1222 自动审查阻断物理退役，用户明确本轮只查现行消费者/迁移缺口；不增跨浏览器重启的旧兼容。1223 不得绕开阻断，1224–1228 未开始 |

## 实际证据位置

### 所有 36 个声明根的真实入口（只证明打开）

隔离 Edge 逐个打开：25 个取自 Base 作者工作副本 (`neo-coverage-open-result.json`)，6 个取自实际已载入 gameplay/development 普通包 (`neo-coverage-other-result.json`)，其余 5 个使用与原仓库测试契约一致的新建最小合规作者声明 (`neo-coverage-fixtures-result.json`)。5 项分别为 storyDirectories / funcletDefs / favoriteItems / uniqueWeapons / traits，测试没有采用新工作副本或改变玩家状态。36 种均有实际非空页面，零 pageerror；三份单例配置另经真实 Edge 验证。这不证明所有成员已被完整编辑，也不证明全部历史/失效/保存场景。仍不得据此越过 1223 门槛。

- `.test-artifacts/neo-ias-baseline-1230/`：基准、最终全尺寸图、真实规则交互图、`implementation.json` 三实体归档对照。
- `.test-artifacts/neo-source-final.log`：A/B/C 来源独立与真实 Entry（3 files/12 tests）。
- `.test-artifacts/neo-management-final.log`：现行回执与主页面（6 files/29 tests）。
- `.test-artifacts/neo-entity-summary.json`：普通实体/统一成员写入专项（当前具体数随阶段重跑，以日志为准）。
- `.test-artifacts/current-neo-settings-result.json`、`current-neo-settings-*.png`：3配置、历史、未采用包实际浏览器。
- `.test-artifacts/neo-markdown-preview.log`：真实 Chrome 完整 Markdown 与 Story试播（1/1 end-to-end）。
- `.test-artifacts/neo-workbench-unavailable.log`：工作台不存在或未接管的返回、重试及明确反馈（8/8）。
- `.test-artifacts/neo-entity-actual-*.png`：实际 Edge 6张 Item、Gear、Shop，Item 名称持久保存及历史禁写。
- `.test-artifacts/neo-story-pending-fixed-result.json` 与对应截图：真实现行未受理原文保留，不修改正式声明。
- `.test-artifacts/neo-tool-final-summary.json`：16项真实维护工具与包报告的定向回归。

本表不得代替成员底表：每类业务页面仍需实际写入口、适用条件、事务归属、必要的负例和回读。未达到现行必需能力的门槛前不撤 NEO/旧模式开关。

## 2026-12-30 第二独立检查点

本表上段为首轮快照，不应当作最新全部事实。第二段已补齐大量复杂成员、Theme/Preset、真实跨页失败重试、Gameplay B 深层作者结构、角色能力与购买策略／揭示，详见 [[ai/initiatives/neo-editor-coverage/round2-handoff|第二检查点]]。1222 暂缓及1223门槛不变。

## 2026-12-30 第三独立检查点

前两段仅历史施工快照。后续实际修复与核验已进入 [[ai/initiatives/neo-editor-coverage/round3-handoff|第三检查点]]：IAS完整支付/同类功能/返回、共享动态表达式、专业养成与主题表现、原文件维护、普通未提交输入和关系精确来源。1222/1223门槛保持不变。
