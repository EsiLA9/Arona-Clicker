# Task 0597 · 真实帧的贡献、短路与来源检查

状态：待处理

## 1. 任务目标与范围

让作者从玩家可见数值或未触发事件追到当时使用的声明。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0540|审查 0540]]。

## 2. 当前实现

开发导航能打开内容，普通日志无法区分条件为假、被短路和根本没有采集。

- `src/ui/development/dev-navigation.ts`
- `src/ui/workspace/editor-review.ts`，直接引用见 `src/ui/runtime-editor/world-browser.ts`
- `src/ui/components/shared/toast.ts`，直接引用见 `src/ui/controller/controller.ts`

## 3. 目标设计

只消费 0571 的只读记录。按实例、内容修订、帧和调用序列固定所选事件，分别展示基值、各步输入输出、舍入与最终值。条件树标明已求值、未执行与记录缺失。

来源跳转携带当时的覆盖胜者与位置。版本变化后仍可读旧证据，只在唯一重定位时允许打开当前声明并注明变化。关闭、截断、淘汰分别告知原因。

## 4. 施工方案

在开发工具接一项真实设施产量和一次短路判定。复用诊断导航，删除展示层二次求值。随宿主释放订阅与选中记录，不永久持有旧实例。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0571-engine-trace|0571]]、[[ai/plan/task-0578-ui-hosts|0578]]、[[ai/plan/task-0591-ui-diagnostics|0591]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0600-ui-accept|0600]]。

## 6. 验收标准

对同一输入比较开关前后余额、随机游标和事件顺序。切包后旧帧不跳到同名新声明，连续开关后订阅回到基数，淘汰后不伪造零贡献。

定向回归从 `npm test -- tests/ui/development/dev-navigation.test.ts tests/engine/core/dev-log.test.ts` 开始。

## 7. 工作项

- [ ] 核对真实帧与界面逐步数值。
- [ ] 验证截断、修订变化和双实例切换。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
