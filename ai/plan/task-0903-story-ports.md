# Task 0903 · 剧情、聊天、通讯录动作契约

状态：待处理

## 1. 任务目标与范围

让会话输入与资料浏览各自持有正确身份，避免一次局部替换触发错误命令。

## 2. 当前实现

controller-actions-story、controller-actions-contacts 与 story-presentation-session.ts 读取普通及隔离会话。

主责索引 0903 共 5 条。基准路径样本 `src/ui/controller/controller-actions-contacts.ts`、`src/ui/controller/controller-actions-story.ts`、`src/ui/workspace/story-presentation-session.ts`。关联验证样本 `tests/engineering-modularization/story-presentation-session.test.ts`、`tests/ui/workspace/next-story-input-ownership.test.ts`。

## 3. 目标设计

分出当前会话事实、输入提交、会话导航与展示反馈。运行身份从同一权威投影取得，聊天组件不拥有全局导航状态。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。逐个改接卡片、重读、快速推进、选项与切换学生。将非通讯录交易动作交还所属领域。复用已实现的事件与令牌保护。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/ui-contract-separation/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0902，只以本项实际消费的既有成果为前置。本组处理契约和消费者，宿主内部执行职责留给第三组。保留现有游戏命令、可见性与回执，禁止把宽对象改名再转交。

## 6. 验收标准

同通道更换 run、跨学生、重读、旧按钮与取消均不串线。next-story-input-ownership 和 story-replay-confirmation 覆盖真实绑定。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 逐个改接卡片、重读、快速推进、选项与切换学生。
- [ ] 同通道更换 run、跨学生、重读、旧按钮与取消均不串线。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
