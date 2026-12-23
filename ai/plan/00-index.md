# ai/plan — 当前施工

任务状态见各 Task 正文或 `npm run task -- overview`。立项与原型设计见 [[ai/initiatives/README|Initiative 入口]]。

[历史任务与待验收记录](../archive/README.md)

| Task | 下一步 |
| --- | --- |
| [[ai/plan/task-0776-demo-art-review]] | 视觉复核与离线试玩交付 |
| [[ai/plan/task-0775-demo-scene-art]] | 区域空间、星图与浮层 |
| [[ai/plan/task-0774-demo-click-feedback]] | Click 动作、选择与反馈 |
| [[ai/plan/task-0773-demo-conversations]] | 区域、通讯录与聊天 |
| [[ai/plan/task-0772-demo-facilities]] | 设施、强化与服务 |
| [[ai/plan/task-0771-demo-hud]] | 状态栏与场景底色 |
| [[ai/plan/task-0770-demo-playthrough]] | 从初入页跑通两条路线并交付 |
| [[ai/plan/task-0769-demo-passive-stories]] | 把故事结果送回人物与设施 |
| [[ai/plan/task-0768-demo-map-space]] | 区分预览地点与实际移动 |
| [[ai/plan/task-0767-demo-park-world]] | 真正停放本轮并从线外恢复 |
| [[ai/plan/task-0766-demo-area-space]] | 在区域与聊天之间原位往返 |
| [[ai/plan/task-0765-demo-spot-services]] | 让同一座设施既能经营也能提供服务 |
| [[ai/plan/task-0764-demo-story-click]] | 先复现五击之后仍无奖励 |
| [[ai/plan/task-0763-demo-passive-click]] | 让每轮 Click 成为有结果的小故事 |
| [[ai/plan/task-0762-demo-area-map]] | 验证查看、移动和切线三种操作 |
| [[ai/plan/task-0761-demo-area-hero]] | 把左上横幅交给当前 Area |
| [[ai/plan/task-0760-demo-private-chat]] | 验证私聊不会抢走区域 Click |
| [[ai/plan/task-0759-demo-chat-spaces]] | 从 Hero 角键切换完整三栏，再回原句 |
| [[ai/plan/task-0758-chat-proof]] | 比较聊天主屏和星图实机表现 |
| [[ai/plan/task-0757-world-restore]] | 校对到第二页后切线再回来 |
| [[ai/plan/task-0756-star-atlas]] | 单独验收可探索的星图 |
| [[ai/plan/task-0755-chat-links]] | 跑通左右栏行动与中栏回应 |
| [[ai/plan/task-0754-chat-click]] | 验证新消息不会冲走手上的动作 |
| [[ai/plan/task-0753-chat-stage]] | 先验收一屏可读、可点的聊天 |
| [[ai/plan/task-0752-theme-ownership-proof]] | 跑完十五项和原有双管线门禁 |
| [[ai/plan/task-0751-theme-ownership-lifetime]] | 拆分关系与写入生命周期并补角色往返 |
| [[ai/plan/task-0750-theme-layout-boundary]] | 迁移 none/panel 与旁白双入口 |
| [[ai/plan/task-0749-theme-output-ownership]] | 分流纯关系、变量、内容、通用及专用输出 |
| [[ai/plan/task-0748-theme-host-intent]] | 接通两路共用模板意图和实例差异 |
| [[ai/plan/task-0747-theme-ownership-audit]] | 固化两路模板与视觉目标清单 |
| [[ai/plan/task-0746-theme-controls-repair]] | 固化招募弹窗与显式父级反例，修复后交付增量验证和实机样例 |
| [[ai/plan/task-0745-theme-style-presets]] | Theme VI 首项，限定制作方写死的简单样式与开放选择 |
| [[ai/plan/task-0744-theme-control-proof]] | 交付浏览器对照与手动验收入口 |
| [[ai/plan/task-0743-theme-forest-refresh]] | 验证样式表增量更新、绘制权交接与回滚 |
| [[ai/plan/task-0742-theme-control-migration]] | 用真实页面贯通三档作用范围 |
| [[ai/plan/task-0741-theme-self-render]] | 接通跟随、局部接管、完全自控及星图 SVG |
| [[ai/plan/task-0740-theme-control-cascade]] | 修复悬停图标被旧样式覆盖 |
| [[ai/plan/task-0739-theme-dom-projection]] | 建立常驻 CSSOM 规则和隔离的背景绘制层 |
| [[ai/plan/task-0738-theme-scope-resolution]] | 实现三档传播与越界恢复 |
| [[ai/plan/task-0737-theme-control-forest]] | 登记控件森林及跨容器归属 |
| [[ai/plan/task-0736-theme-scope-contract]] | 建立作者输入与缺省规则 |
| [[ai/plan/task-0735-theme-acceptance-repairs]] | 双管线整改待验收，按 0732 对照回切、前景与响应 |
| [[ai/plan/task-0734-theme-independence]] | 验证 Next 在旧视觉服务禁用时独立运行 |
| [[ai/plan/task-0733-theme-switch-palette]] | Gallery 风格的非模态管线切换小窗与六点拖动把手 |
| [[ai/plan/task-0732-theme-manual-proof]] | 交付双管线对照场景与退役前手动验收 |
| [[ai/plan/task-0731-theme-editor-continuity]] | 接续玩家主题、作者预览与编辑器独立主题 |
| [[ai/plan/task-0730-theme-component-port]] | 接入实体控件、聊天与剧情演出 |
| [[ai/plan/task-0729-theme-pack-port]] | 转写基础包配色、Init 与 Area 表现 |
| [[ai/plan/task-0728-theme-game-switch]] | 接通主界面并开放新旧管线切换 |
| [[ai/plan/task-0727-theme-runtime-context]] | 接入游戏主题来源与显示上下文 |
| [[ai/plan/task-0726-theme-surface-render]] | 共享表面求值结果并按需绘制 DOM |
| [[ai/plan/task-0725-theme-surface-stack]] | 按宿主与状态解析表面和图层 |
| [[ai/plan/task-0724-theme-recipe-lab]] | 制作方比较配色与导出 TS 参数 |
| [[ai/plan/task-0723-theme-foreground]] | 按合成背景选择前景并报告可读性 |
| [[ai/plan/task-0722-theme-semantic-recipe]] | 从少量主题色派生表面、交互与状态颜色 |
| [[ai/plan/task-0721-theme-color-fallback]] | 按本主题、所属 Init 和系统逐项补色 |
| [[ai/plan/task-0720-theme-color-values]] | 建立颜色值、色板与运算契约 |
| [[ai/plan/task-0719-gallery-story]] | 两级正文模拟 |
| [[ai/plan/task-0718-gallery-resources]] | 四组资源待体验 |
| [[ai/plan/task-0717-gallery-world]] | 世界与剧情联查待体验 |
| [[ai/plan/task-0716-gallery-rail]] | 七组工作区待体验 |
| [[ai/plan/task-0715-author-failure-tests-journey]] | 浏览器与离线交接 |
| [[ai/plan/task-0714-author-failure-tests-races]] | 可控时序 |
| [[ai/plan/task-0713-author-failure-tests-damage]] | 内容矩阵与对照 |
| [[ai/plan/task-0712-author-failure-tests-fixtures]] | 健康对照 |
| [[ai/plan/task-0711-author-support-bundle-reader]] | 离线阅读 |
| [[ai/plan/task-0710-author-support-bundle-archive]] | ZIP 及清单 |
| [[ai/plan/task-0709-author-support-bundle-redaction]] | 字段分级与默认投影 |
| [[ai/plan/task-0708-author-support-bundle-trace]] | 操作与阶段关联 |
| [[ai/plan/task-0707-author-diagnostics-recheck]] | 预览与准入 |
| [[ai/plan/task-0706-author-diagnostics-review]] | 清单与筛选 |
| [[ai/plan/task-0705-author-diagnostics-collect]] | 来源适配 |
| [[ai/plan/task-0704-author-diagnostics-model]] | 问题合同和示例 |
| [[ai/plan/task-0703-author-resilience-recovery]] | 可达的受限检查 |
| [[ai/plan/task-0702-author-resilience-repair]] | 原件与准入 |
| [[ai/plan/task-0701-author-resilience-fallback]] | 占位与无效引用 |
| [[ai/plan/task-0700-author-resilience-partial]] | 分层可用性判定 |
| [[ai/plan/task-0699-author-debug-replay]] | 场景合同 |
| [[ai/plan/task-0698-author-debug-sandbox]] | 隔离存储 |
| [[ai/plan/task-0697-author-debug-capabilities]] | 字段能力输出 |
| [[ai/plan/task-0696-author-debug-query]] | 统一查询入口 |
| [[ai/plan/task-0695-prototype-assembly]] | 组合多个实体并提交人工审阅 |
| [[ai/plan/task-0694-prototype-feedback]] | 演示问题定位、引用影响和保存冲突 |
| [[ai/plan/task-0693-prototype-price]] | 比较商店单价和地点支付方案 |
| [[ai/plan/task-0692-prototype-effect]] | 编排动作、参数与执行次序 |
| [[ai/plan/task-0691-prototype-expression]] | 从常数展开到动态取值和计算 |
| [[ai/plan/task-0690-prototype-condition]] | 用一条复合条件验证嵌套和引用 |
| [[ai/plan/task-0689-prototype-collection]] | 验证添行、排序、分支及取消 |
| [[ai/plan/task-0688-prototype-reference]] | 实现查找、预览、选用、跳转和返回 |
| [[ai/plan/task-0687-prototype-fields]] | 填写物品和资源定义，区分缺省、继承与明确值 |
| [[ai/plan/task-0686-prototype-visual]] | 统一控件尺寸、颜色和状态，建立可打开的样册 |
| [[ai/plan/task-0685-entity-ui-review]] | [待人工审阅](../initiatives/entity-ui-design/review.md) |
| [[ai/plan/task-0684-entity-ui-mapping]] | [待人工审阅](../initiatives/entity-ui-design/layouts.md) |
| [[ai/plan/task-0683-entity-ui-composition]] | [待人工审阅](../initiatives/entity-ui-design/composition.md) |
| [[ai/plan/task-0682-entity-ui-references]] | [待人工审阅](../initiatives/entity-ui-design/references.md) |
| [[ai/plan/task-0681-entity-ui-values]] | [待人工审阅](../initiatives/entity-ui-design/value-types.md) |
| [[ai/plan/task-0680-entity-ui-journeys]] | [待人工审阅](../initiatives/entity-ui-design/journeys.md) |
| [[ai/plan/task-0679-entity-ui-audit]] | [待人工审阅](../initiatives/entity-ui-design/audit.md) |
| [[ai/plan/task-0678-atlas-map]] | 核对审阅材料、工作树与图修订 |
| [[ai/plan/task-0677-atlas-gamenum]] | 复算双向依赖并比较拆分方案 |
| [[ai/plan/task-0676-atlas-runs]] | 分开验证扫描预算和启动尝试预算 |
| [[ai/plan/task-0675-atlas-wallet]] | 核对两世界换轮前后的余额与凭据 |
| [[ai/plan/task-0674-atlas-proof]] | 构造跨包多声明冷构建对照 |
| [[ai/plan/task-0673-atlas-refresh]] | 记录 Story 真实刷新和恢复顺序 |
| [[ai/plan/task-0672-atlas-candidate]] | 核对准备、提交与接管的故障分支 |
| [[ai/plan/task-0671-atlas-story-query]] | 复现双视图共享选择与来源失效 |
| [[ai/plan/task-0670-review-archive]] | 获准后逐项归档并回读 |
| [[ai/plan/task-0669-review-docs]] | 按已复核批次筛选候选 |
| [[ai/plan/task-0668-review-characters]] | 从无角色生产开始 |
| [[ai/plan/task-0667-review-world]] | 记录世界、轮次与资源初值 |
| [[ai/plan/task-0666-review-workbench]] | 先复核 0661 的实际证据 |
| [[ai/plan/task-0665-review-versions]] | 核对跨来源声明和版本切换 |
| [[ai/plan/task-0664-review-author-flow]] | 准备隔离编辑包与冷启动样本 |
| [[ai/plan/task-0663-review-platform]] | 复核 X1 与首次交互采样 |
| [[ai/plan/task-0662-review-scope]] | 核对基线，先试评 0661 |
| [[ai/plan/task-0661-editor-retry-ownership]] | 复核系统输入法与经典入口体验 |
| [[ai/plan/task-0656-workbench-version-readiness]] | 先验证单路悬挂时另一版本可切换，再隔离正文刷新 |
| [[ai/plan/task-0655-workbench-reference]] | 补全施工规格 |
| [[ai/plan/task-0654-workbench-commands]] | 补全施工规格 |
| [[ai/plan/task-0653-workbench-recovery]] | 补全施工规格 |
| [[ai/plan/task-0652-workbench-focus]] | 补全施工规格 |
| [[ai/plan/task-0651-workbench-lifecycle]] | 补全施工规格 |
| [[ai/plan/task-0650-editor-entity-parity]] | 核对全实体只读与跳转，记录合理差异和 Navi 接入障碍。 |
| [[ai/plan/task-0649-entry-view-parity]] | 统一 Entry 基本信息、卡片与浏览操作，实测三态布局。 |
| [[ai/plan/task-0648-story-effective-relations]] | 统一有效声明输入，动态演算潜在调用集、被调用表与 Flag 表。 |
| [[ai/plan/task-0647-author-mode-memory]] | 按编辑包记住各声明的活动版本，重入恢复并核对候选。 |
| [[ai/plan/task-0646-intent-validation]] | 修复重开跨 Tick 误拦，清理各领域无关状态校验并验证真实冲突仍受保护。 |
| [[ai/plan/task-0645-content-proof]] | 在正式 /game 证明从纯 ID 导航、混合预备到单声明回退及保存冲突的真实结果。 |
| [[ai/plan/task-0644-author-conflict-choice]] | 把不同浏览器窗口的作者保存冲突缩成一次明确选择，消除自动抢写、自动合并和重复重试。 |
| [[ai/plan/task-0643-content-providers]] | 把所有提供版本切换的业务组件接到同一文档服务，删除单独构造的历史编辑器。 |
| [[ai/plan/task-0642-content-workbench]] | 让同一编辑器在三种来源间原位切换，仅改变数据、可写权限与必要提示。 |
| [[ai/plan/task-0641-content-restore]] | 把确认回退的写入单位缩到一个声明，并让撤销、保存、其他标签与后续预备读取一致。 |
| [[ai/plan/task-0640-content-preparation]] | 让作者试播和显式采用预备使用管理器给出的实际内容，并在引擎组织成功时登记参与的当前声明。 |
| [[ai/plan/task-0639-content-selection]] | 让编辑会话中的选择同时决定界面读取与下次预备的实际输入。 |
| [[ai/plan/task-0638-content-sources]] | 让三种来源都能按同一声明键读取，跨文件移动和拆分后仍能找到内容。 |
| [[ai/plan/task-0637-content-address]] | 让目录、搜索、收藏和引用以同一个 Mod、类型、ID 打开声明。 |
| [[ai/plan/task-0636-author-pipeline-proof]] | 证明正式 `/game` 原生指针能真正区分工作文件与运行版本，并把性能检查聚焦在不该花成本的返回与重复操作上。 |
| [[ai/plan/task-0635-author-apply-recovery]] | 明确未提交输入、保存失败/冲突、候选失败、持久提交后界面失败、结果未核定的不同去向。 |
| [[ai/plan/task-0634-author-return-and-adopt]] | 普通返回继续上一次正式运行，而不是默认产生保存、构建、采用。 |
| [[ai/plan/task-0633-author-startup-capability]] | 恢复正式 `‎/game` 的作者文件浏览与保存能力。 |
| [[ai/plan/task-0632-loop-review]] | 给出这套预设能否供作者独立制作游戏的可复核结论。 |
| [[ai/plan/task-0631-counter-proof]] | 证明无需角色、岗位、Base 专名或专用地图代码也能独立游玩。 |
| [[ai/plan/task-0630-station-proof]] | 让真实作者用普通定义完成一条两线经营路线。 |
| [[ai/plan/task-0629-player-wave]] | 普通生产不重建无关页面，达到解锁阈值时又能马上看见新内容。 |
| [[ai/plan/task-0628-area-chat]] | 玩家在当前位置发起一次合法闲聊，仍沿用现有普通剧情体验。 |
| [[ai/plan/task-0627-area-hero]] | 进入地点可以看清此地可做什么，空地点也有可用导航。 |
| [[ai/plan/task-0626-area-author]] | 作者导入图片后能放置点位并检查玩家最终看到的位置。 |
| [[ai/plan/task-0625-area-use]] | 让地图可用于导览和移动，图片变化不改变世界事实。 |
| [[ai/plan/task-0624-area-art]] | 作者可用普通美术文件对齐热点，不必修改 TypeScript。 |
| [[ai/plan/task-0623-atlas-motion]] | 增强原星图的镜头方向感，保留快速操作。 |
| [[ai/plan/task-0622-atlas-relations]] | 玩家能区分真实条件、装饰连线及当前选中路径。 |
| [[ai/plan/task-0621-atlas-layout]] | 保留已有轴测构图，让新增世界有位置且可点击。 |
| [[ai/plan/task-0620-collection-view]] | 让角色查询与资源统计使用相近的选择、查看、切换和返回方式。 |
| [[ai/plan/task-0619-character-totals]] | 用和普通统计一致的接口查询角色原型及各形态的历史事实。 |
| [[ai/plan/task-0618-retire-manager]] | 让生产、剧情与作者表单不再依赖未经定义的岗位概念。 |
| [[ai/plan/task-0617-growth-view]] | 玩家不用打开作者检查器就能判断能买什么、离下一次升级还有多远。 |
| [[ai/plan/task-0616-spot-growth]] | 让自定义包从第一次点击走到购买、自动生产、升级与地点解锁。 |
| [[ai/plan/task-0615-offline-feedback]] | 玩家能解释为什么本次获得这些收益，或为何没有补算。 |
| [[ai/plan/task-0614-offline-settle]] | 让切回与冷启动使用同一结算，崩溃重试不重领。 |
| [[ai/plan/task-0613-offline-compress]] | 长离线一次算完，避免按离线时长逐帧跑世界。 |
| [[ai/plan/task-0612-offline-window]] | 所有已开始、允许生产的世界离开后都能独立累计时间。 |
| [[ai/plan/task-0611-run-retire]] | 玩家清楚知道离开世界和重开一轮各会失去什么。 |
| [[ai/plan/task-0610-resource-flows]] | 让作者和玩家分别查询余额、总流入、生产、点击、奖励和支出。 |
| [[ai/plan/task-0609-resource-payment]] | 让第三种资源可以真正生产、购买、解锁并重新读档。 |
| [[ai/plan/task-0608-resource-scope]] | 作者能声明真正可用的自定义资源，不必给引擎添加 ID 常量。 |
| [[ai/plan/task-0607-run-stats]] | 让当轮条件和统计在切线、冷开和继续测试后保持正确。 |
| [[ai/plan/task-0606-progress-ownership]] | 让同一档案里的长期、分线和当轮数据在切换时有唯一归属。 |
| [[ai/plan/task-0605-author-preset]] | 让作者用现有字段建一台可购买、产出和升级的普通设备。 |
| [[ai/plan/task-0604-author-required]] | 作者在新建窗口就能修正 Init 等结构缺项。 |
| [[ai/plan/task-0603-source-export]] | 让用户从管理页转编辑后马上获得分册，导出再导入仍可编辑。 |
| [[ai/plan/task-0602-source-layout]] | 给只有解析内容的包一个稳定、可读的文件结构。 |
| [[ai/plan/task-0601-source-bytes]] | 取回原版、历史版或采用版时不丢失 BOM、坏字节或换行。 |
| [[ai/plan/task-0600-ui-accept]] | 用同一份内容证明编辑、发行、采用与玩家实际体验一致 |
| [[ai/plan/task-0598-ui-profile]] | 量出作者与玩家实际等待，以及反复切换后保留的资源 |
| [[ai/plan/task-0576-engine-accept]] | 用真实扩展和完整撤回证明引擎边界 |
| [[ai/plan/task-0528-navigation-closure]] | 补全施工规格 |
| [[ai/plan/task-0527-navigation-narrative]] | 补全施工规格 |
| [[ai/plan/task-0526-navigation-entities]] | 补全施工规格 |
| [[ai/plan/task-0525-navigation-patch]] | 补全施工规格 |
| [[ai/plan/task-0524-navigation-projection]] | 补全施工规格 |
| [[ai/plan/task-0523-navigation-filters]] | 补全施工规格 |
| [[ai/plan/task-0522-navigation-nodes]] | 补全施工规格 |
| [[ai/plan/task-0521-navigation-pane]] | 补全施工规格 |
| [[ai/plan/task-0520-navigation-rail]] | 补全施工规格 |
| [[ai/plan/task-0516-entity-journeys]] | 汇合各域与 0499、0500、0501 |
| [[ai/plan/task-0515-entity-config]] | 0504 后接单例写入 |
| [[ai/plan/task-0514-entity-colors]] | 0503、0504 后接局部样片 |
| [[ai/plan/task-0513-entity-presentation]] | 0504 后补齐特殊键写入 |
| [[ai/plan/task-0512-entity-operations]] | 0504 后建六表夹具 |
| [[ai/plan/task-0511-entity-goals]] | 0510 后打通成就链 |
| [[ai/plan/task-0510-entity-rules]] | 0504 后接嵌套规则 |
| [[ai/plan/task-0509-entity-growth]] | 0508 后接培养关系 |
| [[ai/plan/task-0508-entity-characters]] | 0504 后建立角色树 |
| [[ai/plan/task-0507-entity-world]] | 复用 0484 并接两类地图 |
| [[ai/plan/task-0506-entity-story]] | 先复核 0492 目录现场 |
| [[ai/plan/task-0505-entity-economy]] | 0504 后接入三类列表 |
| [[ai/plan/task-0504-entity-document]] | 0503 后先跑通物品 |
| [[ai/plan/task-0492-advanced-editor-workbench-enhancements]] | 通用交互已施工，Story 目录 A/B 试点暂缓 |

[[ai/plan/other-work/task-index|其他 Task 与资料]]

[[ai/plan/advanced-editor-content-inventory|高级编辑器内容与控件调查]] · 交互设计底稿

[[ai/plan/game-data-member-inventory|游戏实际数据成员核对]] · 当前包契约、内置数据与旧 Schema 对照

[[ai/plan/game-data-editor-factory-study|游戏数据编辑工厂单位调研]] · 相同结构提取与逐项覆盖
