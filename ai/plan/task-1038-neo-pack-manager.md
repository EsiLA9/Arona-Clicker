# Task 1038 · NEO 启用集与加载顺序及副本删除交互

状态：待验收

待负责人体验验收。

## 目标与入口

依赖 1037，最终联验含 1036。从设置进入高级编辑器，在 NEO 打开数据包管理。对照 src/ui/workspace/editor-datapack-management.ts 的 createWorkbenchDatapackManagement、renderTools、renderLanes 和详情区，沿用 editor-workbench.ts 的工具宿主、DatapackWorkspaceState、选择协调与 datapack-actions.ts。两种展示共享配置草稿、冲突检查、应用流程和删除服务。禁止另建包库、配置副本或独立删除路径。

## 界面与交互

- 保留工作台导航、工具栏、面板缩放。中栏标题沿用「启用集与加载顺序」，并列未启用与已启用列表，显示数量，已启用按真实加载顺序标序。沿用跨列拖放、列内排序、冲突核对、撤回和应用确认。过滤不能丢失隐藏选择。明确待应用与运行状态。
- 每行突出名称、版本、编辑或发行身份与来源。点击只选中，右栏显示记录详情与可用操作。切换视图保留选择、滚动和待应用修改。沿用现有复制、发行、编辑文件等入口与资格。覆盖空列表、长名称、同名多版本、加载和错误。
- 遵循 ai/guide/frontend-design-project-overlay、prototypes/gallery/entry.css 与 neo-story 最新裁定。属性行采用 .line 的间距、等半径圆角和 32px 控件。只读用颜色与统一悬停提示，创建后固定项末端用图钉 SVG。图标按钮具可访问名称。滚动区接共享 overlay 且解绑。普通字段沿用保焦点自动保存，名单仍须明确应用。
- 右侧危险操作与普通动作分区，仅本地副本提供删除，受限时解释原因。Entry 式对话框具标题栏、SVG 关闭、目标摘要、影响说明、取消与危险确认。等待中防重入，失败保留上下文，成功协调两列与详情，禁止自动选中同名副本继续执行。

## 验收

用 npm test 覆盖 tests/ui/workspace 下 advanced-editor-entry、editor-frame-geometry 及新增管理视图回归。浏览器以相同比例留存原管理器与 NEO 双列、详情、确认及失败态截图。跨视图拖动、撤回、应用、切换 base 后删除旧本地副本，刷新确认结果。验证取消、只读保护、滚动与焦点。保留损坏的未选副本完成 1036 改名回归。记录自动化与负责人体验验收的区别。

## 施工记录

- 已落盘：原 pack-management Tool Provider 同时供 NEO/原版调用，沿用唯一选择、启用集、加载顺序和删除服务，双列及详情使用共用 overlay；保留筛选隐藏选择，区分内置/编辑副本/发行副本、NEO 基本信息字段、真实危险操作区和原安全确认，元信息变更使用已有提交流程。1036、1037 已独立通过实际隔离 IndexedDB 与定向测试，见对应 Task。
- 上次停工前 `npm test -- tests/ui/workspace/neo-entry.test.ts` 一项通过、一项失败。失败在第80行：点选真实本地编辑副本后列表的 selected 状态已经变化，右栏 `.neo-pack-inspector` 仍不存在。明确根因：`src/ui/editor-application/workbench-view.ts:397` `refreshWorkbenchToolColumns` 仍按早期 NEO 空栏阶段无条件 `if (editorLayout.state.neo) return;`，阻断原包管理局部刷新入口。负责人此时明确暂停，未实施修复。后续取消过时阻断，仅放行实际已接入的 pack-management 工具，保持未接入类型空白；重新验证右栏、跨视图名单、过滤、取消与确认删除、重启和真实浏览器视觉。当时未验收。

## 本次恢复与核验

- 修复选择数据包后详情不出现：NEO 只放行已接入的包管理工具。选择只更新需要的栏目，保留名单节点和所选行焦点。过滤、切换经典/NEO 仍是同一记录、同一份待应用名单。旧视图比新版短时，返回可恢复被截断的阅读位置。
- 修复固定顺序的可选包无法启停：跨列使用启停资格，在同一列换序才检查排序资格。内置必选包的保护不变；文件管理的名称和作者只显示说明，不再提供注定会失败的写入按钮。
- 定向回归：9 文件 66 项通过；TypeScript 类型检查通过。联动改名的存储回归包含两个损坏的未选副本、作用范围和不写入其他记录。
- 实际入口：游戏设置 → 高级编辑器 → 数据包管理 → NEO。已在 Edge 独立配置以 1440×900 对照经典/NEO，点选同名记录、过滤、切换并恢复详情滚动、撤回草稿、通过实际列表拖放和应用确认两次替换 base，再取消删除、制造过期确认、重新核对后只删除测试副本，重载验证原件仍在。未读写日常存档。复跑：`node scripts/check-browser-adoption.mjs --neo-pack-manager`（用 `ARONA_TEST_CHROME` 指定浏览器）；截图与清单：`.test-artifacts/neo-pack-manager/result.json`。
- 跨 1036 联验亦已在真实 Edge 通过：保留两个同名损坏的未选副本，在已采用的编辑副本内打开 `base:story:schale_welcome`，于 NEO「更改 ID」确认引用并提交；查询证实新 ID 唯一、旧 ID 消失、两坏副本修订均未变化。截图 `06-rename.png`；运行上述命令时加环境变量 `ARONA_TEST_NEO_PACK_RENAME=1` 可复验。不把这个已采用副本的界面实测误作未启用副本也可从目录打开。
- 包管理已到可手工验收。请在右栏跟随点选、跨经典/NEO 保留名单后尝试撤回；删除体验应使用新建测试副本。以上不是负责人已签收，也不代表全仓或每种窗口大小已验证。
