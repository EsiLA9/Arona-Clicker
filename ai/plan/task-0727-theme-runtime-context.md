# Task 0727 · 接入游戏主题来源与显示上下文

状态：待验收

## 1. 任务目标与范围

让新管线获得当前应显示的主题和所属 Init，区分现实游戏、虚拟场景、选择页与编辑预览。

归属 [[ai/initiatives/theme-switch/README|Theme IV · 游戏双管线与首次对照]]。开工前读该组接口定义和 [[ai/initiatives/theme-switch/README|允许共享及禁止依赖清单]]。

## 2. 当前实现

src/arona-clicker/services/progression/color-system.ts 的 syncSingleRuntimeTheme 先选预览、剧情节点、临时或已选主题。resolveEntityTheme 读取挂靠、实体槽、装备与声明。src/ui/controller/controller-theme.ts 的 syncRuntimeTheme 为重播替换显示 Area 和 Init。selector-theme.ts 有独立的选择页基底。

拆开 ColorSystem.syncSingleRuntimeTheme 和 controller-theme.ts 的 themeProjection。现有 selectedInput 搭载于旧 resolve() 之后，编辑器另建 RuntimeThemeManager。

## 3. 目标设计

建立只读 selectThemeInput(display,selection,registry) 和来源追踪。预览优先于有效剧情 owner、临时主题、已选主题。常规以 Area 为默认，合法玩家选择可替换，通讯录学生主题按既有权限和装备规则接管。无效来源跳过并说明理由。

接口归属放在游戏只读查询端口及其 runtime-ui-read-model.ts 接线，禁止 UI 直接持有可写 GameInstance。上下文仅由 owner 构造一次，选择页、卡片、实验室通过显式参数传递。选源方法本身也不得先运行旧同步过程再提取 inputLayer。旧编辑器、用户和剧情预览必须在声明阶段分流。

## 4. 施工方案

把已选原始声明、显示 Init、owner 与修订交给两适配器。重播用虚拟 Area 所属 Init，选择页只认聚焦与符合条件的恢复快照，无主题 GlobalEnh 仅变强调。独立编辑器用预览对象。禁止旧 runtimeTheme、selectorBaseTheme、预填默认和真实位置写入。

## 5. 依赖与施工边界

可首先开工，用原始引用测试。接入需要 0720 与 0729 的声明适配，不能反向等待 0728。 保留 Legacy 对照。实现不可用时提供可定位的失败结果，不得调用旧求值作为 Next 的兜底。

## 6. 验收标准

同一真实位置切换虚拟世界、学生、剧情覆盖、过期 owner、无权限、取消预览，再恢复。断言 sourceId、initId、owner、revision 与玩家位置、选项和故事游标。短路旧 resolver 后仍可得到快照。

验证夏莱资料室与千禧年自助食堂分别使用 #3b82f6 和 #4f46e5。跨 Init 重播再退出、角色切换、无权主题、取消预览均恢复正确来源。沿用 tests/ui/theme/selector-theme.test.ts 的选择页约束。

相关回归统一用 `npm test`。记录首个失败用例、修复后结果、真实入口和剩余依赖。临时日志与截图归入 `.test-artifacts/`。涉及界面的项目附真实浏览器证据。

## 7. 工作项

- [x] 显示来源快照
- [x] 选择、重播与恢复验证
- [x] 按第 6 节逐项提交实测结果与失败路径证据

## 8. 施工记录

以下保留 31bdf0fa 旧原型的施工记录，用于复现返工前的问题。本轮候选的结果与边界见后文。

523de452 · ColorSystem 暴露原始胜出贡献，控制器按实际或重播区域确定所属 Init，选择页保留独立聚焦与恢复策略。没有新增玩家写入。跨 Init 剧情重播仍待专项现场核验。 验证范围及复测入口见 [[ai/plan/task-0732-theme-manual-proof]]。


本轮云端施工（0727）：新增 `next-theme-input.ts`、只读 `ColorQueryPort.selectThemeInput(display, selection)` 及实际 runtime UI 绑定。真实/重播位置只通过显示上下文决定，不写玩家位置；按原始玩家选择、有效 owner、临时声明、预览选源；无效设计、装备、附件和全局选择有诊断。用户、作者预览原始输入在创建时保留；作者旧版求值延迟至 Legacy 读取，Next 不再从旧 RuntimeThemeManager 提取 inputLayer。主 UI 消费由 0728/0730 接线。实际发行版加载后验证 15 个 Area 的 Init 来源，其中夏莱资料室 #3b82f6、千禧年食堂 #4f46e5；源查询在旧 runtime/selector 门面抛错下仍工作。验证 owner 过期、预览取消、真实状态不被改写。命令 `npm test -- tests/engine/theme/next-source.test.ts tests/engine/theme/user-theme-service.test.ts`（2 文件 15 项通过）。选择页真实浏览器、完整角色/授权/叙事游标与保存回执联合验证保留给 0728/0731/0734，不据此声明整项已验收。

专项证据：`NEXT_THEME_WRITE_MATRIX=1 npm test -- tests/engine/theme/next-source.test.ts`（1 文件 5 项通过）。初次矩阵测试因未开角色库存时 roster 缺省导致测试夹具抛错；按实际空状态修正，随后全部通过。83 个选源/定义场景，27 色组（包含 proof@2.0.0 扩展组）、26 Init 背景变体、15 区域与 15 条上下文/生命周期决策。机器可读证据存于 ai/initiatives/theme-proof/content-source-matrix.json（fieldIds 按 fields 数组定位原始字段、目标、规则和冲突）；输出可从上述命令重建。该证据不宣称真实浏览器运行。
进一步用真实发行图片路径的注册夹具（本地文件存在性验证，不声称浏览器读像素）执行矩阵中的 591 项宿主状态解析、681 层结果检查。未产生图层几何、图层顺序或资产缺失异常。图层位置从历史 CSS 百分比统一转换为 0～1；矩阵保存实际 stack 与样本可信度。


本轮验收线索（待人工查看，不代表同意退役 Legacy）：真实进程里从夏莱办公室重读设在千禧年食堂的隔离剧情：显示上下文是千禧年/食堂，真实存档仍是夏莱/主厅。选图、关闭预览、毁掉会话及迟到调用分开核查；没有把测试剧情写进发行包。
