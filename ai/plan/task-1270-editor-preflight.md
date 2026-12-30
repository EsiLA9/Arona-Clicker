# Task 1270 · 核对可复现交接与任务状态

状态：待验收

## 1. 任务目标与范围

确认从提交本身可复现本机关键工作，独立收束测试资产与文档治理依赖。

## 2. 当前实现

47494f3a 的 HEAD 与本机工作树存在差异。5 个测试引用 frozen 夹具，另有归档、retire-work.mjs 和任务索引变更。1229–1232 的非标准状态已在立项时统一为待验收。

## 3. 目标设计与施工方案

逐个核对 area-travel-commit、gacha-settlement、story-press-resume、story-projection-golden、story-recovery-golden 的新旧路径、动态文件名和基准内容来源。核对归档 ZIP、归属、脚本及有效任务列表。仅在获准提交时按明确路径分批提交，不整仓暂存，不擅改冻结数据。

### 施工复核要点

47494f3a 工作树实查有 5 个测试改动及 fixtures/frozen 下 8 个未跟踪文件，含 sources.json 和动态读取的 0945-choice、0945-nested、0945-press。以开工时差异为准逐个核源，不重新生成期望值。1229–1232 已修正状态，复验即可。用 git ls-tree 核对目标提交包含调用方、资源与脚本，不能用工作树路径存在代替。

## 4. 依赖与施工边界

1262 交付后。遵循 [[ai/initiatives/editor-preflight/README|来源隔离与交接复验]]，禁止提前退役或修改用户原始存档。

## 5. 验收标准

列出精确文件及提交，确认测试不读取归档前目录。新检出无需本机未跟踪夹具；task-manager check 和 check:docs 同时通过。无提交授权则交付待提交清单，不宣称已复现。

## 6. 工作项

- [x] 核对可复现交接与任务状态
- [x] 记录实际修订、验证入口、结果及未覆盖项

## 7. 施工记录

2026-12-30 早期检查点 e31be5d8 已把 5 个测试及 8 个冻结资料登记进 Git。晚间从 a82017e2 独立检出并按锁文件 npm ci，发现主工作树的 337 个测试文件与检出的 333 个不一致；check:docs 因 neo-navi.test.ts 未被跟踪而失败。四份被旧 .gitignore 排除的测试（game-modal-appearance、field-trip-official-adoption、neo-navi、temporary-preview）逐个核对当前行为，本机定向 4 文件 9 项通过，无跳过；补充精确路径白名单并纳入提交。最终干净检出需再次核验。

最终独立检出 bd3037a7：8 个冻结资料全部已跟踪，337 个回归文件跟踪与 Vitest 发现一致；npm ci 从锁文件安装；任务索引和文档检查均通过。全仓 1590 通过、17 条件跳过、0 失败。未复制主工作树 node_modules 或冻结数据。
