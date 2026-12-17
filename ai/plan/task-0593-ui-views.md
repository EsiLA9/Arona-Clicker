# Task 0593 · 角色事实与来源上下文投影

状态：已施工，待第四批整体验收

## 1. 任务目标与范围

同一角色在联系人、区域和详情中身份一致，显示权限各自正确。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0540|审查 0540]]。

## 2. 当前实现

character-workspace 组合聊天和详情，routeToStoryContext 又按来源选择返回目标。

- `src/ui/components/character/character-workspace.ts`，直接引用见 `src/ui/workspace/workspace-renderer.ts`
- `src/ui/controller/controller-events.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/presentation/presentation-service.ts`，直接引用见 `src/ui/components/character/contacts.ts`

## 3. 目标设计

以世界、内容版本、角色和观看上下文读取已获准的只读事实。身份、基础头像与别名来源可共用，聊天记录、区域可见性和专属动作由对应投影决定。

先过滤不可见事实再交模板；主题变更仅重算展示，切世界清理旧投影。跳转携带原宿主和来源，命令仍由领域重新判定。

## 4. 施工方案

合并重复基础字段读取，不合并不同上下文的可见性政策。移除模板直接写状态、按展示名找角色与隐式全局返回目标。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0579-ui-dispatch|0579]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0600-ui-accept|0600]]。

## 6. 验收标准

双宿主显示同角色，切主题、撤销别名、世界变化和卸载一路后另一处正确。隐藏事实不进入 DOM 或提示，返回原聊天位置。

定向回归使用 `npm test -- tests/ui/character/player-character-facts.test.ts tests/ui/controller/ui-host-lifetime.test.ts tests/engineering-modularization/r1-regressions-story-forms.test.ts tests/engineering-modularization/story-completion.test.ts tests/engineering-modularization/map-step.test.ts --maxWorkers=1`；旧文档所列的两个文件在施工基线不存在。

## 7. 工作项

- [x] 接通共享角色事实和受限视图。
- [ ] 第四批联合路径复验：从来源宿主进出后恢复实际焦点与回看位置。
- [x] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

- 角色事实投影位于 `src/ui/presentation/character-facts.ts`。它对当前运行读口解析明确 ID，区分原型与具体差分，并通过现行 Registry 的差分赢家读取来源。它每次读取当前世界，不持有跨世界内容缓存；装备颜色、差分颜色和基础头像由同一条只读路径决定，纯名称读取不解析图片。作者仍经原来源限定的声明目录访问完整数据，不把原始作者快照当成游戏视图。
- 联系人、对话标题及培养详情只接受已拥有角色；场景中明确出现的身份可读名字及基础头像，但不会因此读出私人描述。剧情自由题署和临时显示名不再被用作搜索键，不会给同名文字配上其他人的头像；显式 ID 和精确旧 ID 仍可定位。地图角色标签经通用名称投影，头像沿已授权地图成员读取。Story 开场确认及位置提示读取同一事实，而已有会话/返回路由不被替换。
- 未解锁表现选项的玩家查询只发布 `{ available: false }`，不是带隐藏 ID/原始标签的完整选项。模板绘制无命令目标的锁定占位；作者可明确发起临时表现，退出仍由原剧情/区域/Init 的生命周期释放。
- 真实双宿主和独立实例由新增 DOM 回归按当前 UI 入口挂载，复验自由署名、未持有、隐藏 ID/名称/描述、临时别名与撤销、一处销毁后另一处更新、另一世界始终隔离。原生浏览器跨工具返回和实际焦点留待第四批联合验收。本任务未增加人物揭示规则、旧格式适配层或公共表现引擎。
