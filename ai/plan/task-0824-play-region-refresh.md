# Task 0824 · 收拢 Area、强化与通讯录的局部刷新职责

状态：待验收

## 1. 任务目标与范围

让公共刷新入口只调度实际变化的区域，组件的结构、差异判断与补丁规则放在相邻位置。降低修改一张卡片时需要同步修改的文件数。

## 2. 当前实现

调查 src/ui/workspace/next-area-refresh.ts 的 refreshNextAreaPage、updateRegion、patchAreaSections、patchRightLedger、patchEnhancementRow、patchContactRoster、patchUnit 与 bindingShape。对照 components/world/next-area-page.ts、next-area-enhancements.ts、components/character/next-contacts-page.ts 和 controller.ts 的 projectMountedNextPage。

## 3. 目标设计

Controller 保留业务门控、挂载身份、变更分发与资源提交。组件侧负责真实模板、稳定键、数值补丁和必要的局部结构替换。共享代码只保留已有实际共性，如按键复用、替换前释放、绑定新增节点。区分事实更新、选择变化和结构变化。优先避免生成不需要的目标 HTML。没有可靠身份时允许在最小边界重建。

明确实时 DOM 的归属：图片栈和局部色彩由视觉会话维护，聊天由经典流维护，用户操作产生的展开态、焦点、文字选择和滚动不应随无关数值刷新丢失。结构变化时卸载旧动作、提示或浮层，不能让旧闭包继续指向其他实体。

## 4. 施工方案

先列渲染入口和各补丁对应模板。按 Area 主图与详情、设施与强化、联系人三条路径逐步移动规则，保持每一步可测。复查 patchEditorDOM 对受管节点与 details 的实际影响。只将确实重复的逻辑共享，子区域与控制器之间只传所需数据。为 0825 留下按学生 ID 命中的入口。

## 5. 依赖与施工边界

不要改编辑器 DOM 行为或引入新框架。现有稳定、低频的整段渲染可以保留。参照 next-area-facility、next-area-page-integration、next-contact-visual、next-contacts-page-integration 测试。

依赖 0821～0823 与 0827。局部补丁不能抢在原生旧视图捕获前替换内容；保护本轮临时名称和真实事件绑定，完成后恢复正常节点归属。

## 6. 验收标准

同一局分别更新余额、切换强化、展开详情、切学生、移除聚焦对象。未变化节点引用保持，刷新不触发额外绑定或图片解码；结构变化时无过期操作，仍走原命令。记录改动一张卡片需要触及的位置以及剩余通用判断的理由。

## 7. 工作项

- [x] 梳理组件结构和补丁的对应关系
- [x] 按消费者收拢更新职责
- [x] 核对保留节点、真实输入和退出清理

## 8. 施工记录

已在 0827 原生 View Transition 的版本上收拢局部刷新职责。此次没有恢复暂停候选中的旧动效实现。

- `src/ui/workspace/next-area-refresh.ts` 仅负责场景、区域、事实更新或聊天的投影分发。角色名单、Area/设施/强化具体差异分别由相邻的 `components/character/next-contact-region-refresh.ts`、`components/world/next-area-region-refresh.ts` 负责；模板仍是实际控件的唯一来源。
- `workspace/next-region-patch.ts` 保留必要共性：按真实动作身份（包含根按钮）核对、按受管图片槽保留已有内容、节点替换前解除浮层与旧绑定，插入后绑定。局部滚动和焦点保位只在同场景适用，跨场景恢复由 0821 的 Controller 负责。
- 更新图库常驻等级、名称、说明、产出不交换大卡；揭示归属、卡片结构和合法动作变化时回到最小必要区域投影。强化展开、通讯录主题折叠及原聊天线程不由普通数值刷新重建。
- 原生转场中的 `view-transition-name` 是暂时的显示状态，局部补丁仅恢复仍存在的同一物理节点上的属性与优先级。目标场景未提交时仍由原生 Controller 的 pending 规则决定何时投影、颜色与图片何时提交，不在局部刷新层引入第二套转场。
- 0825 真正长名单/进度测试核对了节点引用、真实招募触发的结构回退及原生名称保留；视觉专项核对无关图片仍复用已准备资源。整组真实 /game 回归和浏览器验收由 0826 统一记录。
