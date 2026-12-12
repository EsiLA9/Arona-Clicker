# Task 0504 · 物品首件与跨包实体文档

状态：进行中

## 1. 目标与范围

[高级编辑器实体分区与逐类编辑](../initiatives/workbench-entities/README.md) · 0503 后先跑通物品。

物资 / 物品 → 能量饮料。负责 `items`。

## 2. 当前实现

UIController.worldAuthoringSources 按装载记录和 copy.revision 建只读索引。普通记录从 getPackRecord 读取。BrowseInstanceManager.openTarget 能替换 blank 并回滚失败准备，projectTool 可按实例投影两栏。working-definitions 按路径与指针拒绝过期写。

## 3. 目标设计

以 base:item:energy_drink 打通首条链。扩展 editor-browse-instances.ts 的业务目标与 Controller.transitionWorkbench，准备成功才激活。沿 createAuthoringProjectIndex 的 recordId、revision 和 declaration 取来源。复用键含来源记录、表、原始键，修订和指针作校验，不能用标签标题或数组行号复用。首页显式进入才用 0502 的全局 blank，实体保留独立现场。

中栏编辑名称、说明、类型、稀有度、堆叠与有序 useEffects，右栏列来源、引用和当前效果详情。用 pack-working-definitions.ts 接 working-definitions.ts，普通 id 声明按目标路径唯一匹配，字段输入绑定实例和记录，切换前同步收取。新增调用现有实体文件路径规则，明确目标包，重复或路径冲突保留草稿。建立后续各表可复用的字段、列表选中、引用及错误定位组件，业务自行组织章节。

## 4. 施工方案

让物资 Explorer 从 authoringProjectIndex 枚举物品，普通包只读。用 openTarget 建立独立 tool 状态，表、包与原键组成复用键。字段草稿只归本实例；保存时重读目标，其他文件先保存可继续，目标冲突保留原文。由 changeWorkingDefinitions 写副本并等待 flush，失败单独提示。

## 5. 依赖边界

只用 0503 分区与 0517 transitionWorkbench；不改 Registry 和游戏状态。回归覆盖实际 PackWorkingCopies 与多次打开。

## 6. 验收

先写双包同 ID、A→B→A 迟到读取和打开失败回滚用例。两标签改同包不同文件，旧修订先重读比对目标，冲突保留两份内容，硬保存重开检查另一项未丢；新增同 ID 不覆盖。重放 0502 空白替换和关闭最后标签。

通过 npm test 运行相关行为回归，以实际来源重读结果核对写入边界。在 /game 记录可重放的操作、实际结果与未验项，负责人体验另记。

## 7. 工作项

- [x] 让物资 Explorer 从 authoringProjectIndex 枚举物品，普通包只读。
- [ ] 接入现有工作台并覆盖失败分支。
- [ ] 对照上述验收记录自动化与体验差异。

## 8. 施工记录

物品首件已通过工作副本跨文件写入、同键不同包、冲突与非法数组保留测试，entity-panel 通过真实 Controller 挂载及只读切换。tsc 无诊断。自动化 2 项通过；浏览器及负责人待体验。当前嵌套效果按 JSON 编辑，右侧为选中字段与引用，待 0505 加入逐行编辑。切换保存输入在标签内，关闭未提交输入的保护待补。

0518 为物品类型、稀有度和堆叠接入专用控件及提交值域，非法输入保留在标签内。关闭实体标签会询问是否放弃输入，取消不切换活动标签。Chromium 以已装载编辑包中的物品验证了来源定位、非法堆叠拒绝和合法值的磁盘修订回读。效果节点的专用控件仍随物资切片推进。

收尾期间从 Chromium 的物资目录复验。对已存在的 `story-materials:item:supply` 再提交创建会明确报告重复 ID，工作修订、活动标签和创建输入保持原样。`author-pack-indexeddb`、`entity-document` 与 `entity-panel` 共六项通过。下一步在真实持久化环境核对两标签分别保存同包不同文件、重开回读与失败现场。
