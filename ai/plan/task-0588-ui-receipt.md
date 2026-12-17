# Task 0588 · 保存等待、关页与迟到结果

状态：待验收

## 1. 任务目标与范围

不再把同步受理误报为保存完成。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0542|审查 0542]]。

## 2. 当前实现

Story 手动保存可能在 flush 前返回 true，实体路径会等待队列，局部 inputs 清空并不等于文件已存。

- `src/ui/story-editor/controller.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/workspace/entity-workbench.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/workspace/pack-work-state.ts`，直接引用见 `src/ui/controller/controller-actions-datapack.ts`

## 3. 目标设计

本地输入表示未进入工作文件的视图文字。工作副本受理、等待落盘、正在核查、此修订已保存、写入失败/冲突与正式运行采用是不同事实。按钮用现有动作票据等待确切记录、会话、动作、尝试及请求修订的结果。未经核实的回复只复核同一动作，不把大于等于某个修订当成功，不因已看到更新修订而重放旧动作。

AuthorViewSave 只是视图观察租约，没有第二条写入队列。它按确切副本去重按键、跟随现有正式动作、重试声称可重试的确切票据；通知还需通过视图和输入代次。失效立即释放渲染回调，即使存储仍在核查。已受理的字节和现有持久化队列不因视图消失而取消。

关闭交给领域 Provider 提供本页保存计划。未提交的本页输入允许保存并关闭、仅放弃本页并关闭、取消；已经被包工作副本受理的内容不进入丢弃范围，关闭可保留工作稿。保存失败/未决/出现更新输入不会自动关闭。确切成功与同一活页/代次都成立才撤掉标签。该弹窗不是退出整个作者工作台，不触发构建/采用，也不丢掉同包其他标签。

## 4. 施工方案

Story/Entry 直接字段输入继续复用原受理与自动写入；明确保存不再以同步局部草稿恢复成功冒充本机持久化。World 直接字段接受后用同一回执服务显式保存，校验绑定、显示结果不晚到覆盖其他挂载。实体输入可能尚未受理，先走 0587 字段前提，再让本页持有的动作获得确切回执。无修改关闭不为本页创建新写入。旧响应不能刷新不是这页的状态。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0562-engine-write|0562]]、[[ai/plan/task-0581-ui-document|0581]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0589-ui-history|0589]]、[[ai/plan/task-0590-ui-adoption|0590]]。

## 6. 验收标准

等待 r2 时输入 r3，r2 成功或失败都不清 r3。双击保存只写一次。后台标签迟到不抢提示，冲突时取消关闭仍能编辑。

定向回归使用 `tests/engineering-modularization/author-view-save.test.ts`、`author-story-view-save.test.ts`、`r1-regressions-world-forms.test.ts`、`tests/ui/workspace/entity-document-close.test.ts`。原生浏览器验证独立记录。

## 7. 工作项

- [x] 让保存消费者按动作等待。
- [x] 覆盖关页与新输入交错。
- [x] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

限定在既有 PackWorkingCopies 写入授权下，而非正式 Game UI 写权限。定向测试覆盖已受理但未落盘、r2 成功/配额失败而 r3 仍可改可存、同动作反复点击、未知回复的同票据核查、关闭并重开不串状态、关闭取消与本页丢弃不动同包其他输入、保存并关闭必须等真实受理通知后的持久化凭据。同时覆盖实际 World、Item、Story、Entry 的服务入口；结果随冻结候选交付。

第四批补修（基线 `ceb96c5a`）：持久提交 Promise、动作、重试次数继续按确切副本去重。取消弹窗仅解除展示回调；同一个服务实例再次等待在飞的 r2 会重绑、立即收到当前保存/核查状态，并在同一原请求结束时收到确切终态。相同活页连续按键不增加存储提交。交付时仍核对副本、工作会话、观察者当前性；切至 r3 或销毁后不发布旧提示。已在旧版复现成功和配额失败时新观察均为空；补修后同夹具连同核查/显式重试、Item 真关闭→取消→切页→再次关闭、Story/Entry 的真实 Ribbon 与关页路径，共 3 个文件 9 项在 2 GiB 通过。原生浏览器联验记录见本批交付。
