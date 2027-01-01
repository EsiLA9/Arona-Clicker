# Task 1438 · U02-03 接入主题会话与局部失效

状态：待验收

## 1. 任务目标与范围

运行时换色能立即反映，退出后使用最新偏好。

## 2. 当前实现

src/ui/controller/next-theme-session.ts 比较颜色签名与表面输入；game-page-theme.ts 判断 Area、Spot、Enhancement、Variant 局部归属。

### StoryNode 现状与保留规则

- src/data-services/contracts/story-node-actions.ts 的 StoryThemeValue 由单个节点的 theme 动作提供。保留既有色组、色板、语义色和背景参数，不要求为一次性内容建独立资源。
- src/arona-clicker/services/story/story-node-presentation-host.ts 调用 ColorSystem.setStoryNodeTheme(runId, replayId ?? owner, value)。src/arona-clicker/services/progression/color-system.ts 中 null 表示全局会话流，不能当作所有学生会话通配符，更不能改写玩家全局偏好。
- 缺省或 ephemeral 以 runId 持有一份临时主题，同 run 后一次替换前一次，当前 owner 取最新有效来源。切流只改变可见来源，普通换句不清理。沿用 close 对结束 run 的幂等清理，随后按剩余有效来源重新取色。area、student 明确写入的持久槽继续独立处理。

## 3. 目标设计

把有效输入交给已有会话，变化签名覆盖基础主题链、色板和局部例外。只更新受影响的表面与后代，尊重 self、group、subtree。玩家切换偏好不销毁事件覆盖。

## 4. 施工方案

核对 prepare、commit、拒绝和销毁清理。接入 next-render-plan.ts 与现有前景保护；检查弹窗、切换工具、编辑预览的作用域隔离。

## 5. 依赖与施工边界

依赖 1437、1434。禁止将临时结果写入玩家主题或全局永久样式。 共同裁定见 [[ai/initiatives/play-theme/README|U02]]。

对照 U02 的优先级裁定。用同一玩家选择和局部主题分别测无 View、仅改栏位、只改一个角色、Story 临时替换。前三者未命中的字段来源保持不变。Story 按旧选择器处理未写项，禁止将其摊平为 View 补丁；退出后重算，验证期间更改的偏好。

## 6. 验收标准

夜间→停电→退出期间更换玩家配色，退出后显示最新选择；拒绝导航无闪变；同一共享色板修改后所有有效消费者刷新，其他文档不变；流节点和长按不断。

### 剧情回归

扩展 tests/engine/theme/next-source.test.ts 并经真实节点动作验证。全局流基础色 → 节点 A 临时换色 → 无动作节点保持 → 节点 B 再换色 → 切学生流不串色 → 返回仍为 B → 结束后直接回到当前基础色，不回到 A。再测同 owner 两个运行关闭最新者、重复关闭、提前终止、回放隔离与现有快照恢复。临时回收不得删除显式实体持久主题。无需增加新的播放阶段或存档字段。

## 7. 工作项

- [ ] 核验全局流、单节点 theme 动作和按 runId 默认回收，复用现有选择及关闭路径。

- [ ] 核对 prepare、commit、拒绝和销毁清理。
- [ ] 夜间→停电→退出期间更换玩家配色，退出后显示最新选择；拒绝导航无闪变；同一共享色板修改后所有有效消费者刷新，其他文档不变；流节点和长按不断。
- [ ] 记录改动入口、验证证据、未验项和下一步。

## 8. 施工记录

选择原层级不动，Init/Area 的新声明只在原 game 作用域参与，保留 Story/选择器/回放路径；现行 next-source 测试通过，新的 Story 收回旅程仍待专项。

本阶段 7 个相关测试文件 59 项通过；此前 Schema/作者格式 2 文件 9 项通过，组件输入与局部挂载 3 文件 47 项通过。待后续补齐工作项与联验，未代替负责人验收。

- 后续专项复验：实际 GameInstance 的 StoryNodePresentationHost.execute(theme) 与正式玩家解锁、activateTheme 验证 A→B 同 run 换色、无动作保持、跨 owner 不串色、两个 run 清理最新及重复清理、期间更改偏好，退出后显示最新选择。专项通过。正式 UI 真实多阶段节点播放、快照回放全面补验仍未覆盖。

- 续工闭环：新增实际作者 Story operation theme A→普通 Talklet→theme B→Talklet→结束，调用正式 GameInstance 播放连贯验证；另测真正 save/restore 临时主题到隔离 replay、原全局选择不被覆盖、显式 Area 持久槽不随临时 run 回收。通过。
