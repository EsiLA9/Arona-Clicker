# Task 0939 · 正式内容、定义工厂与主题服务

状态：待验收

## 1. 任务目标与范围

把静态定义和运行中的内容使用分开，完成产品层剩余依赖收口。

## 2. 当前实现

content/def-factory、default-datapack、base-datapack-source、src/data 与 services/presentation 相邻但职责不同。

主责索引 0939 共 39 条。基准路径样本 `src/arona-clicker/content/affector-packs.ts`、`src/arona-clicker/content/base-datapack-source.ts`、`src/arona-clicker/content/def-factory/area.ts`。

## 3. 目标设计

静态内容、构造器、正式打包与玩家主题应用各有入口。内容只描述规则和资源，不能初始化运行对象。高内聚声明表允许保持规模。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。检查内容装载和按需消费，清理由导出聚合或主题默认值形成的反向环。核对基础数据、测试数据、作者主题与正式主题之间的边界。总结 Runtime 残余业务。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/runtime-composition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0938，只以本项实际消费的既有成果为前置。保持序列化格式、已采用内容身份、交易顺序、正式写入与可恢复语义。隔离测试存储。禁止为降低扇出改用万能依赖容器。

## 6. 验收标准

核对 current-base-export、现有主题测试、基础包启动与切换。保持内容标识、顺序和默认色不变，列出保留的大型声明和装配文件。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 检查内容装载和按需消费，清理由导出聚合或主题默认值形成的反向环。
- [x] 核对 current-base-export、现有主题测试、基础包启动与切换。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

- 内容实际入口核对：正式 app bootstrap / public app data 现在从 `content/default-datapack.ts` 直接消费打包 JSON 与 DEFAULT_INIT_ID，不再触发包含作者源、Story 及主题展示的全量 `content/index`；正式包注册由 `content/package-library`，作者静态 TS 到规范包由 `base-datapack-source`（规范声明顺序与资产映射保留），测试 `src/data/base/datapack` 直接从每个定义 owner 读取，旧 `src/data/test-datapack` 保留纯示例转发。`theme-showcase` 直接导入五个定义工厂，构造器无运行实例初始化。保留公开内容/定义工厂聚合作为数据 API，并保留服务聚合用于浏览器 guard 的 barrel negative control；正式内部消费不再沿该桶取运行对象。
- 原 `ColorSystem` 846 行中的纯 Legacy 主题 token/主色/声明贡献职责移至 `services/presentation/legacy-theme-rules.ts`（98 行）；真实 `theme-tree`/`selector-theme`/工作台外观/主题内容编辑器和 ColorSystem 均直连该规则，旧路径不再提供纯公式。Next 不走 Legacy 解算：`next-theme-input` 只做声明选择、`next-theme-content` 只编译作者声明/cache；`stored-theme-materialization` 共享已有用户主题引用基底与 raw 字段合并，保留 Next 的显式 reach 覆盖及 Legacy 旧材料化策略、不同来源资格与预览按需执行，绝非统一两套渲染器。
- `contracts/presentation/theme-input`、`theme-content`、`theme-runtime-commands` 成为协议 owner，直接 UI/Story 预览/ColorQuery/GameCommands 等消费者退出服务类型反向边。实体呈现只接 `EntityThemeReadPort`、作者主题只接 `ThemeSourceEditorPort`（raw Next 输入与 lazy Legacy 工厂保持原资格及时间点）。主题场景/session/图层应用仍由既有 ColorSystem 和真实 UI 生命周期 owner。ColorSystem 剩余 722 行：选中、展示、剧情临时、预览图层与所有权，以及色彩组/设计库存资格/写入入口仍需保持联动，本轮不机械拆散。大声明如 `gameplay-b-map-datapack` 1389 行属于静态地图定义、保留；Runtime 构造、内容采用、IO 与 checkpoint 由本组其他切片，Story/Map 后续组继续领域拆解。
- 保留同一 `theme-guard` 负控符号并改至真实新 owner，不减少断言；三条旧服务类型边退出，结构边界检查通过，静态 Next 禁止路径追踪结果 `paths: []`。最终 `current-base-export` 10 通过 /既有 1 跳过（内容 ID、规范顺序、资产、正式包启动验证）；`next-source` 6、`scope-document` 4、`palette-document` 3、`theme-independence` 3 全通过。两片合计 10 文件 47 测试通过 +1 既有跳过（含 0938）。本组最后成功 `tsc --noEmit`，无新增边界违规，未更改生成数据。
- 原生 Chromium：`--theme-control` 在真实 `/game` 启动、进入 selector/columns 后出现 CDP `-32603 Internal error`、甚至截屏失败，不算通过。`--theme-cold` 在本组现场及 b179 原始隔离基线（各自临时 profile 和本地端口 34741/34742）都由相同 `ColorSystem.selectorBaseTheme -> selectorBaseBackgroundView -> renderSelectorPage -> UIController.mount` 的 Legacy 先行保护抛错。真实源码在本组前后均保留该无条件 Legacy selector 背景调用，属既有冷启差距，不在本轮改产品行为。静态 guard 零路径不能替代浏览器强制冷启结论。
