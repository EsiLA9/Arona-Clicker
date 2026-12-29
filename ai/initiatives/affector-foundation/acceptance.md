# Affector 基础统一与即时获得：施工验收记录

## 实际范围

- 单工作树 main；规格与追加裁定先保存于 `c161da16`，不向远端推送。不混入随后独立编写的 1123–1146 文档或其索引变更。
- 新作者声明按普通 Affector / 可选共同条件组合区分，旧 Bundle、旧 Trigger 和限时系统保持原有读取与执行语义。
- 编辑器的时机不是新的运行时监听器。新立即奖励仅正数资源和物品，写入已有宿主 pickupEffects、useEffects、effects，真正成功操作在原事务内结算。
- 入口与授权来源分开；仅既有明确、已揭示的入口共享同目标落点授权，不增设节点、Reveal、地图激活或任意跨包追加字段。
- Base 迁移：16 个强化拥有旧规则（含全能基建、野外后勤两个多项组合）、5 个色彩装备，正式分发目录 22 文件（含 manifest）。合法现有单项、Extra 及玩法数值不另行重置。

## 证据

| 范围 | 实际运行结果 |
|---|---|
| 纯类型规范化、索引、正确/非法数据、ZIP、Schema | 定向 20/20 与 23/23（有重合）；正式 Schema 生成及检查通过 |
| 核心 Affector、逐项有效性、命令差分、数值与限时 | 4 文件 23/23 |
| 即时授予、掉落、剧情明确 addItem 的事务入口、库存满栈、最后一件消费、购买回执重放、非递归奖励、必要失败回滚 | 2 组 21/21 |
| 正式 Base 中许可证样例、共同条件和独立条件、两张到一张、同目标双来源、读档无重发、星图布局及 0567 存档 | 5 文件 25/25 |
| 整合定向回归（engine/effects、authoring/schema、内容查询、即时奖励、商店、实体面板、Lobby） | 22 文件 121/121 |
| 最后版本：真实旧版持有者限时迁移，剩余帧恢复、到期后持续贡献尚存；组内有效项与编辑器重绘重绑回归 | 3 文件 15/15 |
| 发布 Base/开发包 | `npm run datapack:export-base -- --check`、`npm run check:development-packs` 通过 |
| 真实 Chrome 159，独立 33742 端口/资料目录 | 现有入口无许可不可进入，获得许可证 A 后正常点击子图，B 接替 A 保持，撤 B 自动回主图；0 未捕获 JS 异常 |
| 真实 Chrome，独立 34649 端口/资料目录 | NEO 编辑普通持续流、切换为获得后即时奖励且旧字段清除、再增加持续服务权限，自动保存并切换实体再打开。正式 runtime ZIP 导出、导入解析往返数据相同；同包在 Chrome 中真实 GameInstance 首次获得 +10、开启主题权限、读档不重发，消费后累计 +35 且撤出权限；正式 saveAndApply 已采用同份普通包，Registry 内容吻合。仅 favicon.ico 404，不是 JS 异常 |

浏览器验收脚本 `scripts/check-browser-affector-atlas.mjs`、`scripts/check-browser-adoption.mjs --neo-affector-proof` 与 `scripts/browser/neo-affector-proof.mjs` 已纳入本轮。证据保存于本机 `.test-artifacts/affector-atlas-native-result.json`、四张 `.test-artifacts/affector-atlas-*.png`，及 `.test-artifacts/neo-affector/result.json`、三张对应截图。未复用用户浏览器/存档。

文档检查（314 Markdown、0 错误）、架构边界检查（原有 review 提示）及 git diff --check 通过。Base/开发包检查首次通过；并行浏览器验收时重复检查遇到 Windows Vite 缓存 EPERM，未删除用户正使用的缓存。

## 尚需负责人手验

- 全仓 TypeScript 检查仍因历史测试的四份本机缺失 baseline JSON（travel-fault、gacha-prefix、story-press、story-projection-golden）及三项衍生隐式 any 报错。未增加 src 类型错误；本轮不补写历史证据，也未将全仓回归描述为通过。
- 定向用例与原业务测试重叠，不能相加宣称全部不同用例数量。未执行全量 npm test。
- 本轮 UI 构建适用于宿主已有成功操作。不新增通用交互成功事件，也不承诺任意旧非奖励 Effect 可在新的奖励表单修改；不支持项仍保留。
- 新旧限时绑定仅在同一真实所有者、旧签名有效且等价声明唯一时通过；复杂或无法证明的旧规则保留原件，不猜配、不擅自清空存档。
