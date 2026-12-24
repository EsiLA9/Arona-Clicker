# Task 0961 · 跨领域行为、性能与发布回归

状态：进行中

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

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 在隔离环境运行 npm test 完整回归、npm run check:architecture、类型检查与现有构建及受影响的 Schema 检查。
- [ ] 真实走一次游戏启动、购物、羁绊、世界切换、编辑三版本、预览及 Gameplay B。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

原始 b1796308 的完整独立结果与冻结候选 d047973b 分开复跑。浏览器真实购物/剧情/保存及未验项见 [[ai/initiatives/architecture-convergence/browser]]；前后性能及全体原始样本见 [[ai/initiatives/architecture-convergence/performance]]。最终正式回归仍在收尾，不提前写通过。
