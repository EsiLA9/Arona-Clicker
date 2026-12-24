# Task 0956 · 地图和作战点击命令分派

状态：待验收

## 1. 任务目标与范围

把两类超长点击函数拆为可逐项验证的业务动作，并退出整实例传递。

## 2. 当前实现

controller-actions-operation.ts 的 handleLoadedMapClick 约 330 行，handleOperationClick 约 313 行。两类入口共用版本、焦点与反馈处理。

主责索引 0956 共 1 条。基准路径样本 `src/ui/controller/controller-actions-operation.ts`。

## 3. 目标设计

地图和作战输入分别解析为合法动作。小处理器消费对应命令与刷新能力，保留运行版本和确认门禁，移除对完整 UIController 的依赖。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。追每个按钮到正式命令，按业务族拆分。统一事件命中优先级与必要的重复提交保护，有限同构动作可用类型约束的显式表。迁出后删除旧监听。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/map-operation-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0955，只以本项实际消费的既有成果为前置。算法迁移前保留可对照样本。没有验证的高风险分支不能用主路径通过代替。不得修改规则常量、存档协议、随机策略或移除校验以简化结构。

## 6. 验收标准

覆盖地图和作战的真实点击、嵌套目标、版本变化及旧 DOM。一次意图一次提交，拒绝后保留焦点与提示。无字符串静默吞错。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 追每个按钮到正式命令，按业务族拆分。
- [ ] 覆盖地图和作战的真实点击、嵌套目标、版本变化及旧 DOM。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

- 真实 root 委托依旧只安装一份，`controller-actions-operation.ts` 由 2176 行降为 36 行组装/释放。同一 `GameplayBActionHost` 在 UIController 实际 bind 入口显式组装，分配所需 live 查询、选定 commands、局部 panel 状态、route/refresh/焦点/toast 与 modal 能力；业务模块不导入完整 UIController，不向其私有字段取对象。root 的 map 优先与原命中顺序保留，AbortController 清除事件监听、layout/gesture/hover owner 全部释放。
- `controller-actions-map.ts` 按入口/返回/确认、活动地图控件、准备动作/目标/替换、回合与商店结算四族分派；`operation-click-actions.ts` 按局部页面控件、可逆场景方案、入口/返回、正式行动/结算分派。原正式 `GameCommands` 的 run/plan/step/draft/choice/requestId、资格/当前场景/异步样式加载的检查和错误提示保留，不改领域参数或运算。`operation-draft-actions` 负责实际 DOM 草案投影、共享版本检查、费用诊断和不可变批输入构造，提交仍走现有命令。已区别展示选择与正式结算，挂载操作不替代领域资格。
- 结构施工及编译对照：首轮抽取后发现 `preparedLayer`/`setOperationWorkspaceTab` 两处实际引用缺失，已接回布局 owner 与 workspace owner；第二次 tsc 仅相邻地图恢复 fixture 的 null/undefined 报错，没有本片错误。域层继续进行组内测试。真实浏览器已使用原生 Chromium 以及隔离 profile、端口 34751/34752；首次 Map native 实测通过试玩台准备至地图工作区，但 `[data-map-location-node-id="battle"]` 不可 hit-test（原始 b179 同一脚本相同位置复现）。第二轮直接用既有官方试玩台 `--move-to battle` 仅固定临时遭遇，实际战斗、可选关系与目标已出现；CDP pointer 激活拖拽失败，未宣称覆盖其后 branches，待对照定位。安装的正式包未发现任何已声明 OperationEvent 入口，Operation 路径现以实际领域测试/新分派源码为证，未把模拟 DOM 当做原生操作；更高层验收记录后续。
