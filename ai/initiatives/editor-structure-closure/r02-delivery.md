# R02 交付（1381–1387，待人工验收）

## 裁定、移动与保留

基线 `8be1a00a`；1381/1383 调查已提交 `d0668641`，完整职责与证据见 [[ai/initiatives/editor-structure-closure/r02-first-audit|R02 第一批调查]]。本轮负责人仅授权 1382、1384–1387，不进入 R03。

| Task | 实际交付 |
| --- | --- |
| 1382 | `9e80c290`：`story-editor/editor-dialog.ts` 移至 `components/shared/editor-dialog.ts`，入口改为 `openEditorDialog`，直接消费者和类型、浏览器脚本统一，不留重导出。原 `.story-editor-dialog` 更名 `.editor-dialog`，两条宽度/overscroll 规则移至 `neo-document-shared.css`；后者由 `utilities/surface-styles.ts` 静态 import，Story 的私有 CSS 仍懒加载。未改变 modal appearance、默认滑条、显式关闭、关闭回焦、用户操作和原业务面板 class。已更新可定位的视觉约定文档。|
| 1382 | `workspace/author-navi-query.ts` 拥有 NaviRow、storyNaviRows、naviResults、linkedStoryNaviResults；不再依赖 Modal 或 DOM。按原实现分段逐字比对（统一换行）相等。候选构建、来源/依赖、重复项、排序、专业全文匹配及行身份未改动。原 `author-navi.ts` 仅装配独立弹窗、键盘与选中确认绑定。共享 chooser 未重写。组织与诊断生产入口仍直接调用装配。 |
| 1384 | 复核未证实五个控制器重复拥有作者文件或持久化权。不删现行协调、转发/专业实现，不做形式拆分。对旧 Story 选择器保留范围见下节。未修改生产逻辑。 |
| 1385 | 隔离真实 Chrome 和 DOM/来源测试，逐项核对生命周期及失效护栏；未发现可复现产品缺陷，不新增全局生命周期框架。 |
| 1386 | 保留现行用户行为/输入/引用/文件事务断言；旧结构测试按其覆盖层限定证据，不将测试名当作当前入口证明。新测试实际使用 ModalManager，以公共编辑弹窗验证显式关闭、初始及返回焦点与浮动滑条释放。 |
| 1387 | 在长期维护文档 `docs/docs-830/07-tooling/runtime-editor-and-project-checks.md` 中补充独立可读的职责定位、普通字段、引用、多选、实体、专业工具/局部节点、Provider 与图片读写路径和建议验证；更正两处视觉语言文档入口。 |

### 为什么没有进一步删除 Story 选择器（1384、1386）

* `story-editor/document-projection.ts:127–169,183,215–237,277,308` 在正式 Entry 的 current/history 来源投影都提供统一 Navi（history 不借当前 index），当前写绑定仅可写时安装。`controller.ts` 常设 naviModal；`view.ts` 创建 Neo Entry columns。`authoring-view.ts:180–186` 的旧关联附件以及 `working-entry-fields.ts:16–25` 的直接 select 要求调用者未提供 Navi。正常可写 Entry 未见这条生成链。
* 但 `authoring-view.ts:104–115,166–170` 的非文件回退仍可能呈现通用 data-story-reference，来源不可定位时可能只显示错误。专业结构 `working-entry-outcomes.ts:56–85` 的 branchGuards/followUps/conditionalRewards 确实会生成通用引用输入。通用 `reference-navi.ts`、`binding-preview-reference.ts`、本地 Flag、专业查询与实际 Story 区域绑定仍有真实职责。历史读模式的 `controller.ts:432–469` 虽不写，仍装配可浏览的引用和事件阻断。
* 旧 `linked-story-combobox.ts`、`linked-story-navi.ts`、`linked-story-attachment.ts` 的正常入口已失去；其低层 fallback contract 和特殊状态下的全部可达性尚未完整回证，保留其专用状态、样式、绑定和测试（并非宣布仍是正式主入口）。不因名字像 Classic 就删通用抽取；不写空函数/早退。未来只有明确移除低层 fallback contract 且经 current/history/失源/非文件/专业结构证明之后，才有依据一起退出专属链。此处是保守裁定，不是要求继续无限调查。
* `author-linked-story-navi.test.ts` 名字虽旧，实测生产 data-nv-key/storyId、快选、综合树、取消/IME、原位刷新、歧义、失效来源和一次写入；必须保留。`author-navi.test.ts` 前两项保护真实查询语义，第三项 linkedStoryNaviTree 是旧低层装配断言；`historical-entry-identity.test.ts` 第一项是手工旧 select 只读派生测试，第二项仍测试生产身份投影。它们仍随保留的接口运行，但不能用前述旧 DOM 断言宣称正式历史 Entry 已验收。专业后续引用等由 `r1-regressions-entry-pool.test.ts` 回归。当前没有被安全证明无任何价值的断言，未删测试、未调整执行顺序或放宽断言。改 query 测试仅跟随实际 import，脚本 selector 跟随新公共 class。

## 1385 生命周期证据

| 场景 | 实证与资源所有者 | 结果 |
| --- | --- | --- |
| 实际 NEO 切标签、退出/重进和关闭 | 真 Chrome `author-pack-indexeddb.test.ts` 的 workbench reload、scoped package settings、organization and cross-instance bookmarks；DOM `workbench-registration`、`r1-regressions-document-lifecycle`、`entity-document-close`、`entity-document-views`、`content-columns` 验 provider 注册、失败挂载回滚、恢复、后台关闭不重挂、重复绑定只一次。 | 通过 |
| A/B 持久化、迟到回执、重试 | 真 Chrome `author-persistence-isolation.test.ts` 两个独立 profile，A 原包 saved revision 1/head 1、B failed revision 2/head 2，外部冲突取消/解决，重试、撤销、历史只读、Entry 未确认 Navi、Init IME、实际冷重载均通过。物理事务接受与页面观察解除分离。DOM `author-editor-history` 验迟到动作和历史隔离。 | 通过 |
| Navi 嵌套、重复进入和过期选择 | 真 Chrome organization 流程、Entry Navi 单/多选；DOM `neo-navi` 检查原选择保持、取消不写、去重、来源 revision 变化拒绝、旧候选失效。源码 `components/shared/navi.ts:175,321,417–427` quick surface 与 chooser 通过 AbortController 结束绑定、观察及目录资源。独立 `openAuthorNavi` 保持父流程与预览/写入分离。 | 通过 |
| Story 挂载与试播释放 | DOM `story-directory-mount`、`story-preview-inspector-ownership`；`story-editor/region-binding.ts:73–79` abort/release；`preview-session.ts:45–52,153` 清计时器，迟到预览对象不接管当前视图。 | 通过定向 |
| Map 画布与迟到读 | DOM `neo-area-map.test.ts` 13 项，重绑 wheel 仅作用一次、pointer 取消、源变化后迟到历史引用拒绝；`neo-area-map.ts:111,168` stopCamera/tools.dispose。未宣称全图所有输入由真实浏览器逐一测。 | 通过定向 |
| Pic 资源与导航 | DOM `pic-gallery.test.ts` 3 项保留目录节点/局部缩略图、导入；`pic-gallery.ts:99` signal 断开 IntersectionObserver、MutationObserver 和 tracked；`pic-preview.ts` 精确 copy/epoch/revision 和存活护栏。此路径实际 `data-services/datapack/pack-parser.ts:49` 生成 data URL 而非 Object URL，不能为了资源回收指标强建 revoke 队列。 | 通过定向 |
| 同 Mod 与读取失效 | DOM `author-content-session`、`author-unadopted-source`、`author-world-entity-sources`、`author-source-coalescing`，正式 A/base 向量在仅配置 C/同 Mod B 时保持，成功 adoption 才换；历史不能用当前候选或路径，真实 host 重用固定修订。 | 通过 |
| 公共弹窗与滚动 | DOM `host-owned-portals` 新用例实际 openEditorDialog；旧 modal 不许 Esc/背景关、显式关闭后释放浮动条并返回原焦点。`overlay-scrollbar` 验工具带/实例条/重复绑定与资源释放。 | 通过 |

测试以本轮改动直接相关的生产入口及条件为范围；浏览器使用隔离数据与独立 profile，并未操作用户日常资料。余留：未在真实 Chrome 中逐项拖拽每一种 Map/Pic 专业子工具、统计每种 Observer/Timer/Object URL 实际数量或压力测试；没有完整视觉截图比对、键盘扩展与全仓测试。这些是 R02 定向证据，不是 R03 干净检出和最终验收。

## 检查结果（各组有重复测试，不能直接相加为唯一用例）

- 1382 查询/选择：6 文件 31 项（author-navi、author-linked-story-navi、author-roundtrip、neo-navi、author-diagnostic-review、story-search-behavior）全部通过。
- 公共弹窗/专业表达式/条件：3 文件 17 项全部通过（host-owned-portals、neo-value-expression、neo-condition-dialog）。
- 1385 DOM 与来源两组：10 文件 52 项 + 6 文件 45 项全部通过，真实 Chrome 2 文件 4 项全部通过；同一 Chrome 文件中其余 11 场景用显式筛选排除，并非失败后跳过。日志分别为 `.test-artifacts/r02-lifecycle-{dom,source,browser}.log`。
- 类型检查 `tsc --noEmit` 和架构边界检查通过。架构检查仍有历史混合 SCC 及大型文件 review-only 警示：Navi/directory、map layers/workspace、Affector/effect、Story neo-reference/relations、neo-area-map/inspector。此轮没有改这些边的用途，不以警示为由扩大任务范围。

- 1386 旧层/实际结构联合回归：`tests/ui/workspace/historical-entry-identity.test.ts` 2 项与 `tests/engineering-modularization/r1-regressions-entry-pool.test.ts` 5 项通过。

## 交接给 Planner

R02 现有结构已足够清楚，新弹窗公共职责不依赖 Story，纯候选查询可单独维护；管理对象继续各持不同事实。建议进入下一批正式验收前，负责人优先复验一个普通字段、StoryEntry Navi、多选以及非 Story 专业弹窗。R03（1388–1391）的全仓/正式基线与干净检出仍需另行授权，未执行。不接受本轮定向结果充当全仓通过。

未修改引擎、作者声明/Schema、玩家数据、存储协议和 Afterclass；不删除用户工作副本，不推送远端。工作树仍含与本批无关的未提交归档、规划及其它并行内容，保留原状。1387 完成后硬停止，待负责人验收。

文档及计划检查：`npm run task -- check`、`npm run check:docs`（174 份 Markdown，0 错误）通过。两阶段提交使用现有 main、按范围暂存；R02 第一批 `d0668641`、1382 `9e80c290`，当前交付文档和 1384–1387 记录随后作为独立检查点。
