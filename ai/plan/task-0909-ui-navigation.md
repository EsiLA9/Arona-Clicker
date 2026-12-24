# Task 0909 · 路由、返回与选择页协调

状态：待验收

## 1. 任务目标与范围

把玩家来源、工作区返回和星图内部历史的职责分清。

## 2. 当前实现

workspace-router、controller-panels、SelectorPage 与总控制器共同处理路由、星图及返回。

主责索引 0909 共 15 条。基准路径样本 `src/ui/components/inventory/global-enhancement-select.ts`、`src/ui/components/navigation/selector-graph.ts`、`src/ui/components/navigation/selector-page.ts`。关联验证样本 `tests/ui/controller/lobby-selector-mount.test.ts`、`tests/ui/workspace/dev-navigation-routing.test.ts`。

## 3. 目标设计

导航管理拥有来源及恢复决定。星图保留镜头和图历史，页面只发出意图。启动页、游戏页和选择页的正式身份一致。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。归并入口、关闭、替换和返回分支。沿 settings、saves、datapack、全局强化、概览与游戏恢复逐条改接，移除重复来源字段。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/ui-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0908，只以本项实际消费的既有成果为前置。保留 0879–0887 的挂载、资源、滚动与刷新行为。外层负责安排时机，内层拥有具体操作。不能通过传回整份 Controller 完成拆分。

## 6. 验收标准

直接进入、逐级取消、返回游戏、切进度和启动无来源皆正确。星图缩放留在原宿主，不用 DOM 修正渲染身份。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 归并入口、关闭、替换和返回分支。
- [x] 直接进入、逐级取消、返回游戏、切进度和启动无来源皆正确。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

完成状态迁移和定向回归，待负责人验收。

- 真实入口 currentWorkspaceRoute / workspaceLocation / enterWorkspaceRoute / replaceWorkspaceRoute / returnFromMapEntry / returnFromAreaWorkspace / returnFromMapWorkspace / disposeWorkspace / captureNextReturn / restoreNextReturn → src/ui/workspace/workspace-navigation.ts。仅拿导航所需 PanelState 子集，回收临时 workspace、返回位置恢复、Route identity、Area/Gacha/AreaMap 源有效性均由该状态操作入口统一负责；无 Game、DOM、UIController 导入。PanelState 仍为唯一 UI 状态实例，旧 route mirror 属于兼容读面，不增加第二份路由状态。
- 旧 workspace-router 的单层 returnTo 和 deduplicated NextServiceTrail 保持原语义；服务访问暂停而非释放原 workspace，进入/替换与退出时真实 workbench leave 门控、map flow 转交、shop session 清理、replay 取消和主题切换仍由各宿主显式执行。返回 owner 不匹配走真实 Game fallback；过期 Area/AreaMap/Gacha 只恢复可用位置，不把旧路由重挂。SelectorPage 保有镜头和选择历史；挂载失败回到已挂载快照，接续 0910 pageHost.restoreNavigation，成功挂载才提交 NextServiceTrail。该片没有新 history stack 或 DOM 反推身份。
- 联合定向回归：lobby-selector-mount 5/5、dev-navigation-routing 7/7、next-settings-page 11/12（冷启动、星图概览、逐级设置/保存/记录返回、owner 换代、detached render 失败保留当前源、滚动、Area 有效性等实际场景均过）；新增无产品 UI 中的 return 状态测试和窄查询 DOM 行为测试。联合 6 文件 56/57 通过。唯一失败是原 next-settings-page 的系统页局部 detail pack projection 次数 1（期望 0），已交给并行页挂载/视觉施工者处理，组末必须复验。
- 未验项：实际浏览器快速切换/动画表现留 0910 验收；后续 Gameplay B 寄存的 returnMapToEntry、story replay、map entry 来源门控仍需 0956 业务分治。当前源码中未引入宽对象 Controller 依赖。
