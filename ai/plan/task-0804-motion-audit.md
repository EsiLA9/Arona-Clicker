# Task 0804 · 实查 Next 组件、Hover 信息与 Legacy 回退路径

状态：待验收

## 1. 任务目标与范围

输出能指导后续施工的组件与信息清单，并选择真实验证路径。

## 2. 当前实现

从 src/ui/workspace/game-page-renderers.ts、next-play-scene.ts、next-area-refresh.ts、next-area-visual.ts 查到 controller.ts、next-area-page.ts、next-game-hud.ts 与相应 CSS。核对 tooltip-detail-spot、tooltip-enhancement、contacts.ts。

## 3. 目标设计

按 HUD、左右栏、主图、经典流、按钮、浮层列出真实拥有者、颜色来源、绘制槽、更新触发、保留条件、Hover 独占信息和实际回退。区别现存问题与未来需求。

## 4. 施工方案

用同一局走聊天→区域→设施→返回、旅行、换肤、记录、强化与通讯录。对照原型 ripple.ts 和 view-topology.ts，追查提交前旧画面是否已被改写。把精简矩阵和截图索引写入本组附文，后续按行动使用。

## 5. 依赖与施工边界

调查先行，不大改 CSS。给出首选实现和放弃其他方案的具体原因。

## 6. 验收标准

清单覆盖每条路径、可复现异常和目标任务编号。明确一条真实换图换色路径及一条局部动作，指出长 Hover 的替代入口。

## 7. 工作项

- [x] 输出能指导后续施工的组件与信息清单，并选择真实验证路径。
- [x] 核对第 6 节的可观察结果，记录证据及未覆盖情况。

## 8. 施工记录

已将实际源码追踪、组件矩阵及真实入口写入 [components.md](../initiatives/next-ui-motion/components.md)。基线 2f3caa4c，隔离正式 /game、Chrome 159、1418×902、DPR1：聊天、Area、设施、旅行、真实黄配色预览、图鉴、强化与通讯录旧版往返，共 16 图，`.test-artifacts/game-motion-before.json/.log`。确认三栏同局保留，真旅行无统一波；右栏设施未见长 Hover，而中栏旧 mini-card 与 Legacy 强化的完整 Hover 仍是重要信息来源。旧版图鉴与其他回退不强制波。0820 之前依各组正式迁移清单保留相应旧入口。
