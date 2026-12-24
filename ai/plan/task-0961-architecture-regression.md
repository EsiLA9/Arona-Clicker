# Task 0961 · 跨领域行为、性能与发布回归

状态：待验收

## 1. 任务目标与范围

从集成、性能与真实交互三方面确认全仓迁移没有引入行为倒退。

## 2. 当前实现

前组已有交易、演出、UI、编辑器、恢复与作战的定向结果，tests/engineering-modularization 等还提供跨域与性能样本。

主责索引 0961 共 15 条。关联验证样本 `tests/engine/story/story-test-fixtures.ts`、`tests/engineering-modularization/author-device-preset.test.ts`。

## 3. 目标设计

形成可复跑的整体验收。分别报告软件行为、构建、架构、性能和真实浏览器结果，不能把测试通过代替交互证据。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。在隔离环境运行 npm test 完整回归、npm run check:architecture、类型检查与现有构建及受影响的 Schema 检查。按环境使用临时输出目录。对照启动、局部刷新、编辑查询、保存恢复和地图计划，保持相同数据与采样条件。失败时定位并修复本批回归后复跑。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/architecture-convergence/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0960，只以本项实际消费的既有成果为前置。检查基于全批实际最终工作树。保留原始口径与新增精确口径，注明差异。禁止凭局部抽查宣称全仓验证通过。

## 6. 验收标准

真实走一次游戏启动、购物、羁绊、世界切换、编辑三版本、预览及 Gameplay B。记录命令、版本、样本、用时、未覆盖与风险。无可靠基准时禁止宣称性能提升。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 在隔离环境运行 npm test 完整回归、npm run check:architecture、类型检查与现有构建及受影响的 Schema 检查。
- [x] 真实走一次游戏启动、购物、羁绊、世界切换、编辑三版本、预览及 Gameplay B。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

已做正式基线、首轮候选、关键恢复补修后标准全量、额外启用原生 Chromium 的全量及同机器的交错性能对照。对首轮真正的剧情游标入口回归作了产品修复；对两窗口 Markdown 保存用实际本地/远端字节和 head 证明冲突无覆盖。**全部启用的原生联合回归**（测试提交 `586b7aca`，产品与 `24f720a5` 完全相同）：251 套中 251 通过、0 失败、0 整套跳过；1209 项中 **1208 通过、0 失败、1 跳过**；0 未捕获异常、无 OOM，880.39 秒。 类型、构建、Schema、架构、数据包同步通过；原生 Gameplay B Map 进退已验，非 Map 的 Operation 原生仍未验。完整结果、未证和跑法见 [[ai/initiatives/architecture-convergence/verification]]。
