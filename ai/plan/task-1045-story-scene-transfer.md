# Task 1045 · 剧情结构 · 可选场景、跨篇转移与会话恢复

状态：待处理

## 目标与交接

独立建立播放轨迹回归，和 1047 共享场景执行入口。生产切换与 1043、1048 核对入口和默认环境。

遵循 [[ai/initiatives/story-structure/README|剧情结构重构]] 的共同契约。涉及内容编辑、输入默认值或工作稿写回的部分须先由负责人在 [[ai/plan/task-1041-story-flow-review|1041]] 裁定。可先完成独立验证，不能以破坏现有编辑流或保留旧格式双读来提前交付。

## 当前入口

src/arona-clicker/services/story/story-node-player.ts 的 start、transfer、stack.pop 与作者确认分支控制游标。story-service.ts 的 prepareEntry、outputOwner、travelToStartArea 与 story-node-session.ts 决定场所和频道。isolated-story-preview.ts、story-playback-snapshot.ts 与恢复调用方也读取起始场景。

## 施工要求

1. Story.scene 可省略，有值时严格验证区域或角色变体。首篇优先采用声明，否则沿用当前请求环境。隔离试播无环境时由宿主提供预览默认值，不回写。
2. 所有真正的 insert、goto 和作者确认后转入，在目标首次输出前统一应用目标 scene。缺省继承，包括空篇。返回帧只存执行位置，goto 不追加帧且保留外层返回点。返回、重挂和恢复不得重新执行入场。
3. 协调实际场景、频道、输入占用、历史及定位展示清理。检查失败、目标不可用、拒绝、超限或过期输入不推进、不换场。演出场景本身不移动世界，显式世界动作单独处理。
4. 快照保存并恢复真正的当前场景、返回点与等待输入，区分重读、正式会话、嵌套子入口。停用必填 startContext 与 travelToStartContext 的旧场景决策，保留已明确迁移的真实移动效果。

## 验收与证据

- Location 的组织地点不决定演出空间，Affection 的变体不决定频道。移动目录前后对照正式播放、试播和恢复轨迹，正文资源 Init 与入口 Init 不同仍可播放。

- A 办公室 insert B 天台，B goto 无场景 C，C 返回 A 时仍在天台。C 声明角色空间则返回后仍在角色空间。中途保存重开与不重开轨迹一致。
- 覆盖空篇、嵌套插入、目标无场景、返回后显式换场、占用失败及重复输入。逐步核验场景、游标、频道、返回点、输出次数和世界位置。

通过 npm test 运行 story-isolated-preview.test.ts、story-press-resume.test.ts、story-presentation-session.test.ts，按上述边界补充回归。移交实际命令、结果、关键样例及未验证项。涉及作者字段时按 [[ai/guide/conventions/schema-sync]] 同步，禁止手改生成文件。

## 施工记录

已登记规格，尚未施工。
