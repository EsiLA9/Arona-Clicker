# Task 1048 · 剧情结构 · Base 平铺内容、样例与工具链切换

状态：待处理

## 目标与交接

分两阶段交接。1048-A 必须在 1042 前完成只读清点，输出真实内容样例与待裁定项，不等待新契约。1048-B 在 1042–1047 契约稳定及涉及的 1041 项获准后执行数据联切。A 完成时不得将整个任务标为已完成。

遵循 [[ai/initiatives/story-structure/README|剧情结构重构]] 的共同契约。涉及内容编辑、输入默认值或工作稿写回的部分须先由负责人在 [[ai/plan/task-1041-story-flow-review|1041]] 裁定。可先完成独立验证，不能以破坏现有编辑流或保留旧格式双读来提前交付。

## 当前入口

本次立项读取 src/arona-clicker/content/base-pack/content.json，含 46 篇正文、42 个入口、0 条显式目录声明，42 个入口各有一个 availableInits 成员。核对最新工作树，不能把数量硬编码为未来限制。content/story/story-hierarchy.ts 的 baseStoryHierarchy 与 authored-story-catalog.ts 还提供章节、排序和覆盖逻辑。

## 施工要求

### 1048-A · 只读清点

1. 按 ID 列出 Story 的可选资源 Init、复用入口和演出；另列 Entry 的唯一世界线、起始正文、实际唤起路径、必需参数、旧分类、建议可用目录和证据。清点空章、硬编码层级、外部池、样例与 ZIP 工厂。不可按文件、旧表、前缀或旧分类机械转换。
2. 核对 theme_showcase 复用 schale_tea、白子旧 side 分类的好感推送与星野同级多入口。区分真实角色、等级条件、前篇条件和可选子目录。随机日常内容不能简单归入 Location，列出无法覆盖的案例交 1042、1043 裁定，不自行扩充类型。

3. 分列唤起专用参数、独立 triggerCondition 原树、系统限制、请求来源、求值及补发时机、行为与奖励。区分字段缺省和显式值。向 1043 提交各方式的默认值建议与反例。以下两组作为改写前后逐项比对基线。

| 入口（Base 短名） | 独立事实 |
| --- | --- |
| shiroko_rooftop_invite | 白子等级型 Lv.1，并且 triggerCondition 要求 hasReadStory(base:story:shiroko_drink_invite) 等于 1。保留原条件组，不改为前篇完成型 |
| schale_tea | schale_office，随机权重 2、可重复，首次奖励青辉石 15、重复 5 |
| theme_showcase | theme_showcase，随机权重 1、可重复，无完成奖励。与上一行共用 base:story:schale_tea，资源 Init 为 schale_office |

### 1048-B · 正式改写

1. 保持 Base 平铺。Story 不写业务目录，保留合理的资源 Init。只为有实际组织用途的章节和自建子目录声明 storyDirectories。每个入口按选定唤起方式填写必要参数并校验位置。好感变体写一次，默认直接归入对应角色。保留独立条件组中的等级或阅读要求；不生成角色包装与等级目录。新建建议不得覆盖既有权重、布尔值和奖励。
2. 手工改写正文、入口、工厂、池、引用、场景与演出数据。保留同篇双入口、千禧年危机片段、星野邀请和既有条件奖励。旧数据没有新演出设定时不得擅自添加。删除旧表合并、路径兼容和旧字段回填，不提供迁移开关。
3. 通过仓库生成命令同步 Base 产物与 Schema，复核导出、ZIP 导入、开发包和全新启动。使用 node scripts/sync-base-datapack-bundle.mjs --write 同步 Base，并执行 npm run check:schema 与类型检查。禁止直接修改生成 Schema、历史快照或用户浏览器副本。

## 验收与证据

- 对比源声明、生成 Base 和 ZIP 回读，白子的等级型与独立已读条件同时存在，两个世界线的入口持有同一正文 ID 且只存在一份正文定义。核对上表逐项无损。

- 对迁移前后逐 ID 核查，报告增加、合并、拆分或移除原因。无悬空引用及隐式生成的作者目录。
- 用相同内容的单文件、多文件、改文件名 ZIP 比较归属、目录顺序与玩法。移除声明后引用应报错，不能因目录文件仍在而恢复。

通过 npm test 运行 current-schema.test.ts、authoring-current-format.test.ts、story-projection-golden.test.ts、r1-regressions-file-persistence.test.ts，按上述边界补充回归。移交实际命令、结果、关键样例及未验证项。涉及作者字段时按 [[ai/guide/conventions/schema-sync]] 同步，禁止手改生成文件。

## 施工记录

1048-A 已完成：见 [[ai/initiatives/story-structure/content-inventory|内容清点与旧规则对照]]，基线 1d318f71。1048-B 尚未联切，任务整体仍待处理。
