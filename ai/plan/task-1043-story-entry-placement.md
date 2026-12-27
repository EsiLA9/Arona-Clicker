# Task 1043 · 剧情结构 · Entry 唤起参数与合法目录、Story 资产边界

状态：待处理

## 目标与交接

依赖 1048-A 和 1042。入口决定允许怎样被唤起，并以该方式和必需参数限定可用目录。向 1044、1046、1048-B 交付唤起方式、必填参数、合法位置、默认选择、失效诊断的对照表。

遵循 [[ai/initiatives/story-structure/README|剧情结构重构]] 的共同契约。涉及内容编辑、输入默认值或工作稿写回的部分须先由负责人在 [[ai/plan/task-1041-story-flow-review|1041]] 裁定。可先完成独立验证，不能以破坏现有编辑流或保留旧格式双读来提前交付。

## 当前入口

src/data-services/contracts/story-entry.ts 的 StoryEntryBase 混用 availableInits、catalog、directoryPlacements 和 owner。story-node.ts 在正文保存 initId 和路径。src/arona-clicker/services/story 下 story-entry-eligibility.ts、story-entry-selection.ts、story-effect-binding.ts、story-service.ts 与 isolated-story-preview.ts 均消费入口信息。

## 施工要求

1. 正式 Entry 具备唯一 initId、storyId、明确的唤起方式和唯一有效归属。核对主动请求、随机抽取、好感推送、入口卡、跟进等现有链路，区分唤起方式和外部请求来源。逐种规定必填、可选及互斥字段，允许一类唤起匹配多个合法位置。拒绝缺项和旧方式残留。
2. 好感唤起必须指定完整 variantId。等级型必填等级，前篇完成型必填目标正文，互斥校验。角色只填一次，按 initId 和该变体直接解析所属角色目录；默认直属，不另填目录角色或等级。可选 directoryId 只引用该变体分支的自建子目录。取消细分即回到角色直属。其他类型按对照表校验，不能一律套用好感规则。
3. 校验顺序为确定唤起方式和参数、解析合法位置、检查所选位置。编辑器、导入、加载和发行使用一致规则。更换方式、变体或 Init 时重验，旧子目录失效则给出新位置预览，未确认不得丢弃原稿。目录本身不能反推或改写规则、权重、冷却、奖励、频道和场景。保留现有请求的明确资格与豁免。
4. Story 不持有目录归属。可选 initId 只组织包内资源，可跨 Entry 世界线复用，不决定启动资格。入口展示、条件与奖励归 Entry，正文保存演出和行为序列。移除多位置、路径和按旧表名猜测归属的分支。交接 Entry 表与 ID 方案及池、请求、条件、工厂、引用的改接清单。

### 唤起时机与额外资格

5. 保留独立的 triggerCondition（ConditionGroup）。普通候选必须同时满足当前 Init 等系统约束、所选唤起约束和额外条件组。未配置额外条件时该项通过。保留组内 AND、OR、嵌套与真实引用。无效条件须诊断，不能当作未填写。切换唤起方式只替换专用参数，独立条件原样保留并重新校验。
6. 核对 story-entry-selection.ts 的 isReadyStep、随机候选和前篇完成后的推送路径，以及 story-entry-eligibility.ts 的正式启动校验。区分「等级型且要求已读 A」与「A 完成时尝试且要求等级达标」。分别列出首次求值、条件后满足、重进游戏、冷却和是否补发的行为。保留明确的强制请求、重读和试播边界，不能把候选通过等同于立即启动。
7. 按唤起方式登记参数适用性、必填项、新建建议、缺省语义、保存方式及显式覆盖。覆盖权重、重复、冷却、重读、中断和奖励。权重 1、等级 1 仅作创建建议候选。不得用缺省值覆盖已有 false、合法的 0 或显式设置。不得将额外条件中的前篇引用自动转换成唤起方式。

## 验收与证据

- 同一 Story 由不同 Init 的两个入口引用，各自只在合法世界线出现。改变目录优先级、父级和名称不改变抽取资格、权重或奖励。
- 星野需求由 Lv.5 改为 Lv.7 不移目录。改为前篇完成时替换专用参数并保留额外条件。拒绝在同一唤起分支混填等级与前篇专用参数；允许另一项出现在独立条件组。校验缺变体、缺门槛、跨变体挂载和绕过 UI 的导入。
- 白子 shiroko_rooftop_invite 保持等级型 Lv.1，额外要求已读 base:story:shiroko_drink_invite。其他约束满足且本次可检查时，等级不足或未读任一项成立均不入选，仅两者满足时通过。覆盖两种达成顺序、空条件、嵌套 OR 和导出重读，核对触发时机没有改变。
- 无目录正文可隔离试播，不能新增正式入口。

通过 npm test 运行 story-entry-eligibility.test.ts、story-isolated-preview.test.ts、r1-regressions-entry-pool.test.ts，按上述边界补充回归。移交实际命令、结果、关键样例及未验证项。涉及作者字段时按 [[ai/guide/conventions/schema-sync]] 同步，禁止手改生成文件。

## 施工记录

已登记规格，尚未施工。
