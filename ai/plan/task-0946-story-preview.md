# Task 0946 · 剧情预览、只读目录与门面收尾

状态：待验收

## 1. 任务目标与范围

把剧情预览从正式实例中迁到独立用例，完成故事领域收口。

## 2. 当前实现

GameInstance.previewStoryWithContent 约 178 行，story-directory-view、story-authoring 与编辑器预览消费不同资料。

主责索引 0946 共 4 条。基准路径样本 `src/arona-clicker/contracts/runtime/story-authoring.ts`、`src/arona-clicker/contracts/runtime/story-presentation.ts`、`src/arona-clicker/contracts/story/story-query.ts`。

## 3. 目标设计

预览用例获得指定版本内容、独立执行环境与只读报告。目录和可见性投影只读，正式 GameInstance 与 StoryService 不承载预览业务。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。迁移构建、运行、诊断及释放步骤，接回 0924 的编辑入口和运行时工厂。清理跨模块直取大对象的残留，复核故事门面规模。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/story-domain-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0945，只以本项实际消费的既有成果为前置。保持剧情定义、正式与重读语义、回执、奖励、Flag 和存档格式。复用 0880 的事件身份校验，不能由 UI 决定领域资格。

## 6. 验收标准

author-preview-run-storage、目录与重读回归通过。预览取消或失败不污染正式进度、订阅和作者草案。给出独立运行与真实 UI 两侧证据。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 迁移构建、运行、诊断及释放步骤，接回 0924 的编辑入口和运行时工厂。
- [x] author-preview-run-storage、目录与重读回归通过。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

- 正式入口复核：0924 的 `StoryPreviewSession` → 原型 `GameCommands.createStoryAuthoringPreview` 或工作文件 `createWorkingStoryAuthoringPreview` → 应用 runtime 的来源租约 → `IsolatedStoryPreviewOwner`。`GameInstance.previewStoryWithContent` 的原 178 行完整构建/运行/投影/释放实现退出，只有读取采用版本/正式状态/当前作者快照的组装和 `new GameInstance` 工厂。`services/story/isolated-story-preview.ts` 实质接管隔离 sandbox 的内容绑定、图片注册、正式进度只读捕获、临时 Entry 与隔离 cursor、条件/场景/回放通道、历史输出与 Next/Legacy 视觉投影、订阅与关闭；不反向依赖 GameInstance，不写正式局。条件决定仍由 `StoryPreviewConditions` 与实际 StoryService 共享领域资格/播放规则（不由 UI 自判），正式 StoryService 不拥有 sandbox 创建/资源生命周期。
- 工作文件候选：原 Runtime 试播源图、固定工作 revision、已保存未打开依赖、选定声明版本、构建/链接、分析报告、上次可运行 receipt 的实际路径转入 `runtime/working-story-preview-preparation.ts`；独立 `ContentBuildLane` 由该 owner 持有与退出。保持 root + base 依赖遍历顺序、捕获时点、未提交输入只留在编辑器、只对真正有效当前行保存上次可运行记录。Runtime 仍拥有与正式内容采用共享的 `preparationSerial`、采用实例/运行版本及写入门禁租约、真实读取/发布作者记录能力，独立 owner 校验 record identity、版本 session、用户当前文档，晚到/撤销结果主动释放。候选已创建但 receipt/通知抛错也释放一次，不传播成可见孤立 session。正式游戏实例退出时关闭全部属于该来源的活跃候选；显式 close 幂等、读取空投影、旧输入拒绝。
- `StoryPackSource/StoryPackContent/TrackedStoryPreview` 移至 `contracts/runtime/story-authoring`，正式 UI/命令/候选消费直连，旧 giant runtime contract 不再持有这些 DTO。`StoryDirectoryCatalog/Document/Node/Entry` 与 `StoryContentTable/...` 移至 `contracts/story/story-directory-view` / `story-hierarchy`；数据服务的 `RegisteredStoryDirectory` 移至现有目录契约。实际 `buildStoryDirectory` 与 `read-model/story-directory-view` 的历史合并、排序、可见/重读条件不改；玩家 `runtime-ui-read-model` 本来已经对 query 结果 structuredClone，保留掉落历史/归档只读投影，不让 UI 写 registry。作者目录仍消费原 builder 和相同数据类型，没有复制第二份目录。
- 基线 5 文件/15 测试通过。施工后串行 7 文件/20 测试通过：真实 `r1-regressions-story-forms` 5（未采用的角色/场景与后改稿隔离、退出恢复 shell 与浏览身份），`next-story-workspace-directory` 3（历史占位、归档重读归位与跨 owner 回放不改真实位置），`story-preview-inspector-ownership` 3，`story-directory-mount` 1，`story-completion` 6，`author-preview-run-storage` 1，新增 `story-isolated-preview` 1（正式 GameInstance 对照、Next/Legacy 读取、回写失败与显式/来源销毁仅释放一次、失效输入）。另针对 `adoption-atomicity` 的 `organizes chosen declarations ... cold boots the exact adopted mix` 测试 1 通过（其余25为本次过滤而非失败），真实 IndexedDB 检查混合版本、冻结 B3 与后续 B4、未提交输入、候选后通知抛错释放一次、会话失效不可写过期 receipt/采用正式内容。新增测试直接调用真实生产 owner，不用模拟播放器。
- 结构检查通过，无新增禁止边界；本组共同拆分后的 GameInstance 约1642行、Runtime 3234行，保留正式装配、采用、存档/恢复与 Tick 职责；StoryService 的正式播放/结算/恢复由0940–0945验收。本组负责人独立完成真实 native `/game` 作者编辑器入口验收：用户从实际 Entry 打开试播，显示工作稿 `ENGINE-PROOF-B2`，关闭后正式 registry 仍为 B1、原 adoptionId 不变，0 未捕获异常。仅以已验证的这段路径为准，不声称整个浏览器脚本所有分支通过。待组负责人统一验收、提交。
