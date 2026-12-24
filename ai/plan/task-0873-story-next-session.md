# Task 0873 · 统一剧情会话识别与页面分流

状态：待验收

## 1. 任务目标与范围

使渲染器、聊天内容、输入和资源使用同一个有效会话。

## 2. 当前实现

components/shared/app-shell.ts 的 StoryReplayState 兼容多种通道。controller/controller.ts 会恢复 isReplay 为 false 的通道。workspace/next-play-scene.ts 的 chatChannel 目前只取匹配通讯录的通道。

## 3. 目标设计

在现有场景解析处收敛普通会话、正式独立、真正重读、完成与失效的识别。明确 owner、context、通道、运行和可提交对象，分清内容更新和真正的场景替换。

## 4. 施工方案

比较 controller-events.ts、controller/next-theme-session.ts 与 workspace/foreground-interaction.ts 的职责。复用当前查询和既有状态，供分流、内容、事件校验和主题取用。处理重复事件、同通道换 run、同学生不同通道及 owner 为空。切换过程中一次提交一致的场景，旧异步结果不得复活。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-story-presentation/README]]。接续 0872。不把 isReplayPresentationActive 的前台阻断语义直接当作重读标识。已有页面未接好时保持保护条件，后续分批开放。

## 6. 验收标准

扩展 tests/ui/workspace/next-play-scene.test.ts 与页面选择用例。普通、正式独立、重读、已完成、错配、缺失和过期均有断言，错配不能把输入转交其他聊天。

## 7. 工作项

- [x] 使渲染器、聊天内容、输入和资源使用同一个有效会话。
- [x] 扩展 tests/ui/workspace/next-play-scene.test.ts 与页面选择用例。普通、正式独立、重读、已完成、错配、缺失和过期均有断言，错配不能把输入转交其他聊天。

## 8. 施工记录

有效会话统一由 story-presentation-session.ts 投影，区分普通、正式独立、重读、不可用。通道、运行代次、人物、地点和输入许可共同决定可推进对象；无效通道不退回普通 Click。页面选择、初次渲染、局部刷新、主题取值、场景判断共享投影；实际游戏和存档位置不受演出地点覆盖。会话矩阵 tests/engineering-modularization/story-presentation-session.test.ts 8/8（普通/正式/重读、失效/错人物/错运行、完结、同通道地点及运行变化），证据 .test-artifacts/story-next-session-matrix.log。实际 Base 羁绊卡片与区域/学生重读首次 3/3，.test-artifacts/story-next-0873-75-first.log。
