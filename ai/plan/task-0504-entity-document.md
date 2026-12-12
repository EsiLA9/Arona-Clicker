# Task 0504 · 物品首件与跨包实体文档

状态：待处理

## 交付与依赖

[高级编辑器实体分区与逐类编辑](../initiatives/workbench-entities/README.md) · 0503 后先跑通物品。

物资 / 物品 → 能量饮料。负责 `items`。

## 建设路径

以 base:item:energy_drink 打通首条链。扩展 editor-browse-instances.ts 的业务目标与 Controller.transitionWorkbench，准备成功才激活。沿 createAuthoringProjectIndex 的 recordId、revision 和 declaration 取来源。复用键含来源记录、表、原始键，修订和指针作校验，不能用标签标题或数组行号复用。首页显式进入才用 0502 的全局 blank，实体保留独立现场。

中栏编辑名称、说明、类型、稀有度、堆叠与有序 useEffects，右栏列来源、引用和当前效果详情。用 pack-working-definitions.ts 接 working-definitions.ts，普通 id 声明按目标路径唯一匹配，字段输入绑定实例和记录，切换前同步收取。新增调用现有实体文件路径规则，明确目标包，重复或路径冲突保留草稿。建立后续各表可复用的字段、列表选中、引用及错误定位组件，业务自行组织章节。

## 验收

先写双包同 ID、A→B→A 迟到读取和打开失败回滚用例。两标签改同包不同文件，旧修订先重读比对目标，冲突保留两份内容，硬保存重开检查另一项未丢；新增同 ID 不覆盖。重放 0502 空白替换和关闭最后标签。

通过 npm test 运行相关行为回归，以实际来源重读结果核对写入边界。在 /game 记录可重放的操作、实际结果与未验项，负责人体验另记。
