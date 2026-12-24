# Task 0940 · 入口资格、选择与内容绑定

状态：待处理

## 1. 任务目标与范围

使每一条剧情入口资格和候选来源都能在启动演出前独立解释。

## 2. 当前实现

story-entry-selection、story-entry-reaction-mount、story-availability-delivery-mount 与 content/story 的 Entry、池和目录相连。

主责索引 0940 共 22 条。基准路径样本 `src/arona-clicker/content/story/authored-story-catalog.ts`、`src/arona-clicker/content/story/stories.ts`、`src/arona-clicker/content/story/story-abydos-main.ts`。关联验证样本 `tests/engineering-modularization/passive-story-rng.test.ts`、`tests/engineering-modularization/r1-regressions-entry-pool.test.ts`。

## 3. 目标设计

资格判定、候选收集与实际抽取有明确界线。纯查询不会推进随机流或消费资格，入口可在无 UI 条件下测试。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。追主动、被动池、区域到达和羁绊卡入口。提取共享过滤与权重规则，保留合法跳过条件的特定入口和递归保护。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/story-domain-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0939，只以本项实际消费的既有成果为前置。保持剧情定义、正式与重读语义、回执、奖励、Flag 和存档格式。复用 0880 的事件身份校验，不能由 UI 决定领域资格。

## 6. 验收标准

passive-story-rng、r1-regressions-entry-pool 与典型跨目录样本验证顺序、资格、权重和同种子结果。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 追主动、被动池、区域到达和羁绊卡入口。
- [ ] passive-story-rng、r1-regressions-entry-pool 与典型跨目录样本验证顺序、资格、权重和同种子结果。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
