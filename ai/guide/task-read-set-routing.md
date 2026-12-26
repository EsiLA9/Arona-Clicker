---
scope: ai-protocol
authority: routing
read_when:
  - 任务领域未知或跨越多个领域时选择 Read Set
  - 编写或审查 Task
  - 为 Task 核对会改变方案的源码事实
avoid_when:
  - 需要机制正文或源码实现细节
related_modules:
  - documentation
  - ai-context
---

# task-read-set-routing — 任务 Read Set 路由

> 本文回答：**如何按具体任务选择必要的文档、源码和验证入口。**
> 已知领域直接从 [[AGENTS]] 进入对应上下文包；本文只为未知、跨领域或需要正式 Read Set 的任务决定下一站。领域细目只在对应包维护。旧版文档及其历史快照已删除，不作为当前 Read Set。

## 按问题选择资料

从要核实的行为出发，查看目标实现、直接调用方和相关测试。未知关系用 [[ai/guide/galhcg-project-map]] 定位。涉及多个领域时合并相关子题，按证据缺口扩大范围。跨模块协作见 [[system-composition]]，启动装配见 [[startup-and-runtime]]。

文档与实现冲突时核对真实调用，区分当前行为和预期设计。授权内可解决的问题直接处理，只有影响结果且无法从现有证据判断的选择才提请裁定。追溯历史时按 [[ai/archive/README]] 按需读取，避免解压到 Vault。

## 任务路由

下表列出候选检查，按 [[ai/guide/conventions/testing]] 分级选择。

| 任务 | 下一站 | 按影响选择的验证入口 |
| --- | --- | --- |
| 引擎机制 / 新增子系统 | [[docs/docs-830/00-INDEX|00-INDEX]] 选 Engine 主题；生产链见 [[ai/guide/context-packs/production]] | 定向测试、类型检查；触及数据服务边界时检查架构 |
| PlayerState / 状态分层 | [[state-and-events]]、[[save-system-and-recovery]] | 状态定向测试、类型检查 |
| 实体字段 / 枚举 / Datapack Schema | [[ai/guide/context-packs/datapack-schema]] 中命中的子题 | Schema 生成与相关定向测试、类型检查 |
| 生产 / GameNum / Affector / Trigger | [[ai/guide/context-packs/production]] 中命中的子题 | 生产 / Effect 定向测试、类型检查 |
| 角色 / 抽卡 / 培养 / 通讯录 | [[ai/guide/context-packs/character]] 中命中的子题 | 角色域定向测试、类型检查 |
| 已有控件的局部 CSS 或文案 | 直接定位目标规则和使用处 | 核对差异 |
| 游戏内 UI / 主题 / 表现 | [[ai/guide/context-packs/ui-presentation]] 中命中的子题 | UI 定向测试；按 [[ai/guide/conventions/testing]] 选择浏览器验证 |
| 世界线 / Init / Spot / Lobby / 存档 | [[ai/guide/context-packs/world-lifecycle]] 中命中的子题 | 生命周期 / 存档定向测试、类型检查 |
| 文档维护 / 上下文治理 | [[ai/guide/conventions/doc-maintenance]] | `npm run check:docs`、`git --no-pager diff --check` |
| 玩法需求、原型讨论与 Task 规划 | [[ai/initiatives/README|Initiative 入口]]、[[ai/guide/task-workflow]]；按事实问题选择领域包 | 核实会影响方向的事实，按本轮授权决定交付 |

表中“类型检查”指 `npx tsc --noEmit`。涉及作者输入协议或架构边界时，执行对应工程规范要求的检查。
