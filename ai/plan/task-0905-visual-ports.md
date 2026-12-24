# Task 0905 · 视觉、主题与提示消费边界

状态：待验收

## 1. 任务目标与范围

让一个只读提示或局部主题工具不需要取得整个应用控制权。

## 2. 当前实现

controller-actions-theme、controller-actions-presentation、components/tooltip 及 presentation 组件消费大量上下文。

主责索引 0905 共 18 条。基准路径样本 `src/ui/components/presentation/card-picture.ts`、`src/ui/components/presentation/entity-presentation.ts`、`src/ui/components/presentation/entity-theme-options.ts`。

## 3. 目标设计

展示查询、控件调整和浮层宿主各自保留必要能力。只读内容模块不反向引用主控制器、具体编辑器或主题工具。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。按提示、展示卡、局部主题编辑分别收窄依赖。明确 Portal 的 opener 与释放权，保留图片加载错误处理、动态资源和预览取消。复算三个 UI 枢纽入边。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/ui-contract-separation/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0904，只以本项实际消费的既有成果为前置。本组处理契约和消费者，宿主内部执行职责留给第三组。保留现有游戏命令、可见性与回执，禁止把宽对象改名再转交。

## 6. 验收标准

真实页面切主题、浮层开关、缺图回退与编辑取消通过。提交剩余 UIController 消费者清单并落实后续任务编号。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 按提示、展示卡、局部主题编辑分别收窄依赖。
- [x] 真实页面切主题、浮层开关、缺图回退与编辑取消通过。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

已完成本片，待负责人及整组集成验收。

- Tooltip 的 13 条原主责（economy-format、spot-growth-detail、tooltip、各 detail、enhancement、reveal）统一改读 tooltip-read-context 中各自所需的只读事实，资源提示只要数值/统计/资源定义、Map 场景提示只要 MapRun.getWorkspaceView，条件揭示仍由已有 ConditionState/ConditionQueryPort 决定。getTooltipContent 仍路由原实体详情，DOM opener 与浮层释放保持既有 Controller/ModalManager/交互宿主；没有把 tooltip 改为可写服务，也没有更改遮挡及动态刷新时机。economy-format 已是纯格式，原实现保留。Spot growth 回归实际 Tooltip 锚点与已提交产率变化保留。
- card-picture 只取 Pic.urlOf 与 escapeHtml，缺图、有不支持的层或几何时仍返回普通卡回退。entity-theme-options 使用 ColorEntityThemeOption 契约与共享稳定 entity key（原服务重导出仍有 selector 消费者）；entity-presentation 分离只读实体解析及单独的选项 HTML。NextPageVisualModel/NextVisualStack/NextVisualLayer 以及共享 geometry 归 presentation/next-visual-contracts，Next page protocol 不需要导入具体 visual layer 渲染器。
- controller-actions-theme 仅接收实际 ThemeActionHost 端口，零 UIController 反向导入，不再读取 theme tool 实例或直接修改 serviceThemeOverride；真实 controller.themeActionHost() 在整页/局部服务区域绑定时映射命令、反馈、Editor 开关与恢复、Portal 入口。withSurfaceStyles 仍由 controller 本体作为 WeakMap owner，因此同一宿主的加载重入、失效和按钮释放不受新端口对象生命周期影响。编辑器命令失败/成功不落玩家写口；只有非编辑器模式经 GameCommands 确认。保持原 theme-lab 先闭旧浮层再开工具及用户主题编辑入口。
- controller-actions-presentation 仅接收实际映射的 EntityPresentationActionHost：两项选择命令、toast、render。Controller 整页及 3 个局部 refresh、controller-panels、area-map-controller 全部经 createEntityPresentationActions 显式组装闭包；没有将旧 Controller 整体直接转交已迁移叶子。非法 JSON、锁定选项和回归默认的命令结果仍决定提示/刷新。
- 回归：11 files / 54 tests 全通过，包括新增 visual-read-ports 小替身三项、next-card-picture 真实缺图回退、theme-portal-transaction-0746 实际招聘浮层失败回滚与重试、host-owned-portals、theme-switch-transaction、next-theme-cascade/projection、theme-independence、角色采集/详情真实刷新以及 spot-growth-preview 实际 Tooltip 刷新。此前并行施工过渡态的 StoryActionPort 和 Gacha/角色刷新故障在最终真实接线后均复验通过。真实浏览器操作未执行（Happy DOM 集成覆盖不冒充人工浏览器验收）。
- 中间采样的 Atlas 静态文件入边（不同于 0901 最终符号清点，勿作为组末数值）：Controller 34 文件，已随 0898 迁移的 panel-state.ts 44，随 0899 迁移的 game-page-contracts.ts 25（按静态文件边而非 TS 符号引用计数）。旧路径 panel-state/next-region-patch 不再是相同职责枢纽。完整图仍有 53 文件 UI 大组；此数字是并行工作树而非最终组末快照。
- 尚余 Controller 纯类型消费者（按最新 source atlas，不含实现的值导入；新增 adapter 属组合层，不冒充已迁移业务叶子）及后续接手任务：
  - 0906–0909：dev-navigation（0906），controller-core/controller-events（0907），ui-behaviors（0908），controller-panels（0909）。
  - 0910–0911：action-ports（新增实际组合适配）；0912：controller-theme/next-theme-session/theme-lab；0913：controller-actions-topbar/controller-modals/controller-service-ports（新增适配）/runtime-frame-inspector。
  - 0914：next-area-map-page/controller-actions-next-area（原 0890，仅迁出值环，本次剩余调用）/area-map-controller；0915：next-gacha-page/next-shop-page/next-story-workspace/next-page-bindings（新增适配）。
  - 0916：workbench-documents/author-maintenance-tool；0917：editor-return；0918：controller-author-adoption/author-diagnostic-review/pack-working-definitions/pack-working-files。
  - 0919：story-editor/controller；0925：runtime-editor/actions/launcher；0926：entity-document/entity-settings/entity-workbench；0956：controller-actions-operation。
  - 详细旧/新能力与纯类型引用、实参转交核查由 0901 controller-consumers 工具持续比对；组末重新核验避免并行移除或新增造成清单过时。
- 非本片：重新设计主题控件、重绘浮层、迁移 Controller 内部 theme/portal 执行算法；继续交 0912/0913。
