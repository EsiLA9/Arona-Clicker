# NEO 单一作者工作台 · 集中退役交接

本文交付的是已完成施工而尚待负责人核签的产品；不代替人工体验，不归档任务。

## 1. 施工检查点

| Task | 提交 | 实际结果 |
| --- | --- | --- |
| 1263 | `aa7849c8` | 旧 Story／Runtime 草稿读写、恢复协议和旧键清理源码退出；现行保存、输入收尾及作者存储保持。 |
| 1264 | `410a068b` | 核对正式作者工作台 39 类入口及六类实际写入。 |
| 1265 | `a1b6f6ee` | 取消 NEO／Classic 编辑器开关、存储偏好、双轨选择及旧切换滚动逻辑。 |
| 1266 | `f95aa5fe` | 移除 Classic 投影、Runtime 浮动作者编辑器及技术作者 Codex、恢复路由、旧剪贴板和重复专属绑定。 |
| 1267 | `ab4f5795` | 清退旧 CSS 和过时的样式加载；保留现行标签、Navi 与独立专业样式。 |
| 1268 | `6642cb9f` | 23 份常驻文档、共享组件边界、现行测试；修正实体保存冲突提示与 Affector 列表失效监听。 |
| 1269 产品修订 | `ece7e857e37d5a23375d08115ccf44f395e4f0aa` | 首轮全仓发现的旧测试迁移，并补回 NEO Story 合法关联 Entry 创建入口。 |
| 1269 后续原生测试 | `27e39b80` | 开启原生条件测试后修订与当前正式采用边界冲突的四个测试前提，不修改产品。 |

从 1263 前 `f8480b44` 到最终产品代码，`src/` 98 个文件改动，+435 / -13587 行，净减少 **13152 行**；其中 37 个源码文件完全删除。1265–1269 产品段从 `410a068b` 起，源码 91 个文件 +399 / -12927，净减少 12528 行。删除 3 个仅覆盖已取消 UI 的旧测试文件，而不是删除现行行为断言。提交差异、具体删除文件可用 `git diff --name-status --diff-filter=D f8480b44..ece7e857` 对照。

## 2. 退役与保留

| 退出职责与实际删除位置 | 当前职责 |
| --- | --- |
| `story-editor/persistence.ts`、`runtime-editor/persistence.ts`、`runtime-editor/debug.ts`、`utilities/legacy-authoring.ts`：旧两份 envelope、读取、写入及专属清除 | 正式作者文件工作副本、修订、事务、回执、失败输入及当前恢复。旧实际原文不读取、不覆盖或主动清除。 |
| `runtime-editor/{action-bindings,apply-actions,collection-actions,definition-descriptor,definition-diagnostics,launcher,sections,subdialog,view,world-form-bindings}.ts`：浮动旧 Runtime UI 与专属表单 | NEO 文档 Provider、IAS、专业实体页、精确作者索引、共享控件及现行包管理。 |
| `runtime-editor/codex-details/` 六个源码、`runtime-editor/codex/` 专属技术作者图鉴九个源码与 CSS | NEO 目录、Navi、实体关系及专业编辑；**玩家收藏图鉴**不是旧技术作者图鉴，仍保留。 |
| `runtime-editor/recovery-tree.ts`、`story-editor/recovery-tree.ts`、`workspace/editor-recovery-tree.ts`、旧 `runtime-draft` Provider/恢复路由 | 失效正式资源保持原地址供检查、重试或关闭；现行工作副本仍按精确记录与修订恢复。 |
| `story-editor/node-clipboard.ts`、`node-context-menu.ts`、`relations-view.ts`：旧内存剪贴板、旧上下文菜单及重复关系投影 | 现行节点、集合、右栏关系、Flag、Navi、专业目录及试播以真实作者文件为准。 |
| `ui/css/runtime-editor.css` 与旧 Runtime/Codex 样式入口、Classic 样式、旧 Story 投影选择器 | `neo-document-shared.css` 和 `editor-shared.css` 独立承载公共规则，专业页面及 Story/Map/Pic/Theme 动态资源按实际使用。 |
| 旧历史汇总 Ribbon、旧通用实体表单、旧 Area 渲染与无消费者 `restoreWorkingDefinitions` | 现行文档及历史准确来源；NEO 只编辑本 Area 出边，保留需要的跨文件事务原子性及过期修订拒绝。 |

旧偏好不再能切回 Classic，也没有保留空 Runtime 恢复 Provider。仍有 `runtime-editor` 源目录和部分历史命名，是 **当前 IAS／工作文件、数值、标签、交互等真实消费代码**，不是第二个编辑器；保留内存 `captureRuntimeForm`、引擎 `legacyAuthoringRetired` 文件所有权保护、注册的包类型和玩家聊天流的 Classic 术语。不能按名字盲删。

未改 `pack-storage.ts`、Runtime 引擎入口、锁文件、实际 Datapack 或 Afterclass，也未升级用户 DB、删除用户磁盘文件、浏览器存储原文、`work:` 或现行工作副本。现有 `loadWorkingCopies/saveWorkingCopy` 底层消费者与权限规则不在本轮移除范围。真实旧包和旧键不是测试迁移数据。

## 3. 为保证现行能力修复的问题

| 实际触发 | 结果 |
| --- | --- |
| Talklet → Click/Operation 组合变化、清空 Click 次数 | 不再保存不兼容外观字段或空 `press` 对象，保留仍适用的共同样式。 |
| 两个同源泛型实体实例：一者非法输入，另一者提交后回旧标签保存 | 同步拒绝和异步失败走相同报告路径，仍保留原输入，磁盘与运行 Registry 不变；显式放弃后读最新合法声明。 |
| Affector DOM 子块在同一个实例中替换后点击改变生效时机 | 使用已有子绑定释放／重绑方法，持续效果与即时奖励一次联合写入，避免无效旧监听或重复执行。 |
| Story 的合法 Entry 创建事务仍存在，但 NEO 关系区遗漏入口 | 三项现行共享按钮只在当前正式可写 Story 下出现，复用既有 Entry 作者文件事务；重复 ID 拒绝、不写入，历史态无可执行创建操作。实际新建后一个准确修订并冷读、切换返回同一浏览实例。 |

## 4. 验证与原始证据

在独立 detached 检出中执行锁文件安装，不使用用户实际浏览器资料。产品修订 `ece7e857`，`package-lock.json` SHA-256 `A57189E11D96419630FE5426D905D03E07F348A3BB39645AA5D7530C608FEB9F`；`npm ci --offline --no-audit --no-fund` 新安装 68 个包，退出 0。依赖有现有 esbuild install-script 提示，不改变许可或使用绕过；构建正常。

| 验证 | 真实结果 |
| --- | --- |
| 首次完整干净检出 `6642cb9f` | 334 suites：317 通过、7 失败、10 整文件条件跳过；1571 通过、10 失败、17 条件跳过。全日志留存。 |
| 最终产品干净检出 `ece7e857` | 334 suites：324 通过、0 失败、10 整文件条件跳过；1581 通过、0 失败、17 条件跳过。没有修改测试总时限或跳过原有效断言。 |
| TypeScript、Schema | 均 0；Schema 43 个合同字段、1025 graph nodes。 |
| Vite 正式构建、架构检查 | 均 0，架构硬边界通过；已有 5 条 mixed SCC 与 10 个超大源码审查提示仍在，不将提示归为已解决。 |
| 文档与回归资产 | check:docs 206 篇 / 0 错；check:regression-assets 334 tracked and discovered。 |
| 附加开发包一致性 | `check:development-packs` 报 addition-test-0.1.0.zip drift。同一失败在退役前独立干净修订 `bd3037a7` 重现；包、源目录以及相关工具未改，不擅自重生成不相关包。 |
| 原生浏览器条件测试 | 开启安全矩阵 8 文件 / 12 项首轮 8 通过 4 失败，4 个旧 fixture 均尝试打开未正式采用作者包而被正确拒绝，迁移到现行显式采用并保留门禁与原保护，最后在 `27e39b80` 独立检出重新开启：**8/8 文件、12/12 用例、0 失败、0 跳过**（103.70 秒），包括 5 项正式采用及回执、空白/旧键资料、作者精确回执、中止/重试、Entry/IAS、Markdown/Story、Gacha/Gameplay B 与 Spot 标签。 |

独立检出进一步切换到测试修订 `27e39b80`：本次提交只改四个条件测试文件，`src/`、包文件、锁文件及 Vite/Vitest 配置和 Datapack 与 `ece7e857` 完全一致；中间负责人并行提交 Afterclass 及相关任务文档，原样保留。该检出再次按同一锁文件安装且 tracked clean，类型检查及含并行文档的 265 篇文档检查也通过。负责人随后要求及时收工，启动的额外第三遍默认全仓复验在 49 个文件结果记录后停止，没有生成完整结果，**不计为通过**。最终产品代码已在 `ece7e857` 完整通过全仓，后续 `27e39b80` 的四个测试专属修改由完整 12 项真实原生矩阵验证；核心产品树完全相同。停止证据 `extra-default-run-stopped.json` 与 `task-1269-full-final-test-revision.log`。

默认的 17 项跳过值得区分：12 项现行安全原生浏览器用例另行打开；1 项混合历史 `author-pack-indexeddb` 包含 v1→v7 升级及主动清理旧 `work:`，不运行；2 项 opt-in 性能 probe（`ARONA_VERSION_PROBE`）未运行；2 项 Base 导出实际文件链接用例在当前 Windows 缺少相应符号链接权限，按其原条件跳过，不绕过。全仓 `npm test` 按仓库 Vitest 配置覆盖 `tests/**/*.test.ts`，不把主仓正在并行修改的 Afterclass 内容纳入此退役提交。

### 真实用户入口：最终产品 `/game`

下列场景使用独立 Edge 临时上下文与真实游戏进入、包管理和编辑工作台；无需读取、修改用户本机现有浏览资料。人工视觉裁定仍待负责人。

| 场景 | 实测 |
| --- | --- |
| 正式采用 & 失败事务 | 同 Mod 未采用 B 的打开、索引、预览均拒绝；显式采用后实际 Init 自动保存。第二次真实 IndexedDB 事务在请求成功、整体提交前中止，磁盘仍原修订，画面保留新输入；切换/重试提交 r2，无关原文不变。基线只读、Story 试播返回、编辑 ZIP 原文字节、冷读、切回 A 均通过。 |
| 独立导入 | 真实新浏览资料导入上述编辑 ZIP，未采用拒绝；正式采用后精确两声明的原文字节与冷读通过。 |
| 入口与实写 | **39 类入口**逐个确认实际 Provider、table/key、来源记录；Story 使用当前目标 kind/ID，Entry type 对照声明，不将未定义 kind 拼为表名。六种实际写入 maps、milestones、milestoneListeners、achievements、themeDesigns、tags 均产生精确作者文件回执，冷读后值相同，运行态不变。只读 builtin Map 不可编辑。 |
| Story 关联 Entry 创建 | 基线无创建按钮；当前三个入口创建按钮，重复 ID 不改修订；有效 ID 生成真实独立作者文件，r0→r1、回执存在，运行 Registry 不包含新 Entry；切另一标签返回原 Entry，刷新重开还可读。 |
| 工具与专业编辑 | 包管理、诊断、工作文件、Navi 搜索/取消、作者关系/返回、Story目录、来源失效/重试/关闭、Map、Pic、Theme、多层资源、Markdown、现行菜单、精确授权、输入法与试播等额外真实旅程均通过。 |
| 局部输入 & 效果 | 两标签冲突保持原 `-1` 拒绝保存，显式放弃读取新值；Affector 从 flow r1 迁移到 pickupEffects r2 联合提交；Gacha r0→r1 合法 0，-1 拒绝保留、放弃→切换权重页→r2，运行规则未改。 |
| 冷开、主题与独立加载 | DEV 真实直达 world（不先开 Story），分别开 Map/Pic/Theme/Area/Spot，节点模态、Navi、焦点/滚动、配色切换；共享样式独立加载。打开 Story 试播再返回，计算样式一致。真实 Spot credit 标签 grid/gap 8px，主题变量正常。 |
| DEV 预览及游戏诊断 | Ribbon 临时预览新窗口，单独保存 Init r1，不影响原作者工作副本；退出编辑器后玩家主题正常，Ctrl+Shift+D 实际新增 30 条诊断。 |
| 旧协议存储 | 正式生产旅程及独立导入：Story/Runtime 旧键真实观察 0 次 get/set/remove，原 sentinel 不动。另原生 author-persistence-isolation 逐个验证空白与有旧键资料（均正确通过）。 |

所有 11 组正式浏览器脚本、2 组冷开与独立标签、独立 Gacha 检查均退出 0，记录零未处理页面错误。这些为实际验证，不表示 39 类的每一个复杂子行为都已穷举。

### 新可选字段实验（只在独立废弃副本）

用相同产品 `ece7e857`、UI 和存储，在 NPC 合同加 `authorNote?: string`，仅在普通实体字段 spec 增一行 `field('authorNote','作者备注','text',true)`，重生成 Schema。没有增加全局分支、控制器、Provider 或写入接口。三文件 +6/-1（含生成结果），gen/check:schema、类型检查及差异检查通过。

真实 `/game` NPC `base:npc:ayane`：初始不存在该字段 r0 → 新增保存 r1 → 刷新冷读内容和原字段一致 → 清除 optional 字段并保存 r2，声明完全回到原值，运行 Registry 不变，零页面错误。该实验没有进入产品和 Git。

### 本机证据位置

`.test-artifacts/task-1269/` 保存干净检出与安装记录、首轮和复验全仓的完整日志/summary、static-results.json 和各独立检查日志；production-journey、entries、import-readback、entry-create、tools、conflict、affector、theme-pic、map、menus、markdown、cold、tag-row、gacha、member-experiment 的原始结果、脚本和截图。另有 `task-1269-native-safe*.json/log` 记录原生首跑和最终整组通过，`clean-checkout-test-revision.json` 记录精确测试修订与产品树无差异。测试使用合成作者副本，ZIP 和截图全为独立验证材料。

## 5. 验收、回退与剩余风险

负责人可在 `npm run dev` 的 `/game` 中，用游戏 Settings → 高级编辑器进入唯一 NEO；在包管理创建独立编辑副本并明确正式采用，打开 Init、Story、Map、Pic、Theme 与其它实体，试右栏字段、Navi、当前／历史、切换实例和 Story 关系创建，最后回游戏尝试临时预览与诊断。测试前建议保持自己当前浏览器资料原样；本次没有要求清理用户旧数据。人工视觉与真实使用体验尚未由负责人核签。

回退只能针对本次明确 Git 差异，先在独立代码目录审查相应提交的反向差异，按需要使用新的 Git revert 提交，不重置工作树、不删除用户数据，也不整仓回滚。回到较旧代码不代表应重新启用旧草稿访问或升级数据库，需另行确认。

已知边界：额外开发包 drift 是复现于退役前的既有问题；架构审查提示、未获 Windows 链接权限的用例、opt-in probe、历史混合清除测试和人工审美均未视为通过。用户并行 Afterclass 代码及新 Initiative/Task 等文件既未修改也未暂存，不推送远端。最终验收不自动归档。
