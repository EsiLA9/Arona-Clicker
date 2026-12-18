# ai/plan — 当前施工

任务状态见各 Task 正文或 `npm run task -- overview`。立项与原型设计见 [[ai/initiatives/README|Initiative 入口]]。

| Task | 下一步 |
| --- | --- |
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
| [[ai/plan/task-0599-ui-extension]] | 用一次新增和一次撤出检验工作台是否真正可扩展 |
| [[ai/plan/task-0598-ui-profile]] | 量出作者与玩家实际等待，以及反复切换后保留的资源 |
| [[ai/plan/task-0597-ui-inspect]] | 让作者从玩家可见数值或未触发事件追到当时使用的声明 |
| [[ai/plan/task-0596-ui-records]] | 一个事实变化只更新真正受影响的区域 |
| [[ai/plan/task-0595-ui-theme]] | World 与实体工具在未打开 Story 时同样完整可用 |
| [[ai/plan/task-0594-ui-sessions]] | 明确区分继续、刷新、重试与补看 |
| [[ai/plan/task-0593-ui-views]] | 同一角色在联系人、区域和详情中身份一致，显示权限各自正确 |
| [[ai/plan/task-0592-ui-shop]] | 拒绝保留选择，成功只展示实际发生的变化 |
| [[ai/plan/task-0591-ui-diagnostics]] | 能从错误定位到原声明，并知道修改会影响谁 |
| [[ai/plan/task-0590-ui-adoption]] | 从任一入口能判断实际玩的是哪一版 |
| [[ai/plan/task-0589-ui-history]] | 一次用户操作只产生一次撤销，不按标签复制历史 |
| [[ai/plan/task-0588-ui-receipt]] | 不再把同步受理误报为保存完成 |
| [[ai/plan/task-0587-ui-fields]] | 编辑器只解释输入并提交有前提的变更 |
| [[ai/plan/task-0586-ui-navigation]] | 无挂载行也能定位正确声明并恢复原视图 |
| [[ai/plan/task-0585-ui-search]] | 各入口进入同一份有序命中结果 |
| [[ai/plan/task-0584-ui-projection]] | 连续筛选不重复建结构、不破坏保留行 |
| [[ai/plan/task-0583-ui-tree]] | 工作类型一次点击立即进入，慢来源可重试 |
| [[ai/plan/task-0582-ui-providers]] | 新增工具无需修改多套路由和顶部菜单分派 |
| [[ai/plan/task-0581-ui-document]] | 同一声明多开共享内容，选区和未结束输入互不覆盖 |
| [[ai/plan/task-0580-ui-layout]] | 一套外壳承载 Story、World、Entry 和实体编辑 |
| [[ai/plan/task-0579-ui-dispatch]] | 任何过期响应都无法写入新页面或复用栏位 |
| [[ai/plan/task-0578-ui-hosts]] | 关闭一个宿主时不影响同局其他窗口 |
| [[ai/plan/task-0577-ui-fixtures]] | 让每条旧失败都有真实行为判据和唯一承接位置 |
| [[ai/plan/task-0576-engine-accept]] | 用真实扩展和完整撤回证明引擎边界 |
| [[ai/plan/task-0575-engine-schema]] | 构建和测试不再依赖废弃页面的运行环境 |
| [[ai/plan/task-0574-engine-incremental]] | 编辑一句对白无需重新解析全包，结果始终与完整构建等价 |
| [[ai/plan/task-0573-engine-invalidate]] | 资源写入只触达可能变化的计算节点 |
| [[ai/plan/task-0572-engine-measure]] | 在新架构施工前留下能重复比较的旧实现成本 |
| [[ai/plan/task-0571-engine-trace]] | 无需重跑游戏即可追溯一项产量或一次未触发 |
| [[ai/plan/task-0570-engine-trigger]] | 新增条件效果只声明规则并接入必要的领域写入 |
| [[ai/plan/task-0569-engine-duration]] | 同一增益在正常推进、批量推进和重启后得到相同结果 |
| [[ai/plan/task-0568-engine-effects]] | 卸下一件装备时只撤销它贡献的效果 |
| [[ai/plan/task-0567-engine-resume]] | 在替换当前局前给出可继续、可暂停或必须拒绝的结论 |
| [[ai/plan/task-0566-engine-session]] | 阻止同一基础版本下的不同选择被误认成重试 |
| [[ai/plan/task-0565-engine-story]] | 让剧情完成后即使展示失败也不会再次发奖 |
| [[ai/plan/task-0564-engine-settle]] | 让报价和实际扣款共用账户、数量、精度和余额规则 |
| [[ai/plan/task-0563-engine-command]] | 让调用者明确知道一次命令是否已经改变游戏 |
| [[ai/plan/task-0562-engine-write]] | 消除按修订数字猜测一次编辑是否落盘的做法 |
| [[ai/plan/task-0561-engine-semantics]] | 让工作稿和运行视角都查询既有构建结果 |
| [[ai/plan/task-0560-engine-adoption]] | 确保界面宣告采用的版本与下次启动版本一致 |
| [[ai/plan/task-0559-engine-install]] | 让通过构建的内容只决定一次覆盖结果，每个游戏实例独享可变状态 |
| [[ai/plan/task-0558-engine-compile]] | 让作者检查、预览、发行、运行候选共用一条真实处理链，并完成开发期格式切换 |
| [[ai/plan/task-0557-engine-link]] | 解释当前配置下每个引用究竟指向谁，以及为什么另一个来源未生效 |
| [[ai/plan/task-0556-engine-analysis]] | 同一条内容错误在表单、检查和发行时定位到同一个原始字段 |
| [[ai/plan/task-0555-engine-collect]] | 让拆文件、合文件和重排物理目录不改变实际玩法 |
| [[ai/plan/task-0554-engine-decode]] | 一次构建中每份 JSON 只解码一次，坏文件仍能回到作者手里 |
| [[ai/plan/task-0553-engine-source]] | 让目录、ZIP、内置包和工作稿提供同样的构建输入 |
| [[ai/plan/task-0552-engine-identity]] | 移动 Story 后仍能找到它，但旧标签绝不能写到占用原位置的新对象 |
| [[ai/plan/task-0551-engine-lifetime]] | [首批验证记录](../initiatives/engine-pipeline/repairs.md) |
| [[ai/plan/task-0550-engine-restore]] | [首批验证记录](../initiatives/engine-pipeline/repairs.md) |
| [[ai/plan/task-0549-engine-draw]] | [首批验证记录](../initiatives/engine-pipeline/repairs.md) |
| [[ai/plan/task-0548-engine-area]] | [首批验证记录](../initiatives/engine-pipeline/repairs.md) |
| [[ai/plan/task-0547-engine-discovery]] | [首批验证记录](../initiatives/engine-pipeline/repairs.md) |
| [[ai/plan/task-0546-engine-price]] | [首批验证记录](../initiatives/engine-pipeline/repairs.md) |
| [[ai/plan/task-0545-engine-baseline]] | [首批验证记录](../initiatives/engine-pipeline/repairs.md) |
| [[ai/plan/task-0544-audit-synthesis]] | [按真实后果排序，先处理事务正确性](../initiatives/module-health/reports/summary.md) |
| [[ai/plan/task-0543-audit-tooling]] | [恢复可复现测试，分开旧页面与协议寿命](../initiatives/module-health/reports/task-0543.md) |
| [[ai/plan/task-0542-audit-editor-write]] | [区分受理、落盘与应用，核对旧回调的目标修订](../initiatives/module-health/reports/task-0542.md) |
| [[ai/plan/task-0541-audit-editor-ui]] | [保留单树和异步填充，拆开投影与结构失效](../initiatives/module-health/reports/task-0541.md) |
| [[ai/plan/task-0540-audit-game-ui]] | [购物失败保留购物车，错误码在展示层翻译](../initiatives/module-health/reports/task-0540.md) |
| [[ai/plan/task-0539-audit-ui-host]] | [保留过期丢弃，归并两处有效性判断](../initiatives/module-health/reports/task-0539.md) |
| [[ai/plan/task-0538-audit-sessions]] | [保持会话版本和随机语义独立](../initiatives/module-health/reports/task-0538.md) |
| [[ai/plan/task-0537-audit-story]] | [完成记录与通知失败分开恢复](../initiatives/module-health/reports/task-0537.md) |
| [[ai/plan/task-0536-audit-economy]] | [同币种费用合计后再授权，单抽异常需保护余额](../initiatives/module-health/reports/task-0536.md) |
| [[ai/plan/task-0535-audit-world]] | [把无写入预检移到训练重置前](../initiatives/module-health/reports/task-0535.md) |
| [[ai/plan/task-0534-audit-engine]] | [保留同资源聚合与重入防护，先测失效扫描](../initiatives/module-health/reports/task-0534.md) |
| [[ai/plan/task-0533-audit-authoring]] | [保留按包排队，清单可避免二次解码](../initiatives/module-health/reports/task-0533.md) |
| [[ai/plan/task-0532-audit-content]] | [先修 Area 反向索引，再讨论装载复用](../initiatives/module-health/reports/task-0532.md) |
| [[ai/plan/task-0531-audit-application]] | [区分发现、恢复、启用和应用，补订阅释放](../initiatives/module-health/reports/task-0531.md) |
| [[ai/plan/task-0530-audit-inventory]] | [按运行值与类型边分别复核依赖](../initiatives/module-health/reports/baseline.md) |
| [[ai/plan/task-0529-navigation-single-tree]] | 补全施工规格 |
| [[ai/plan/task-0528-navigation-closure]] | 补全施工规格 |
| [[ai/plan/task-0527-navigation-narrative]] | 补全施工规格 |
| [[ai/plan/task-0526-navigation-entities]] | 补全施工规格 |
| [[ai/plan/task-0525-navigation-patch]] | 补全施工规格 |
| [[ai/plan/task-0524-navigation-projection]] | 补全施工规格 |
| [[ai/plan/task-0523-navigation-filters]] | 补全施工规格 |
| [[ai/plan/task-0522-navigation-nodes]] | 补全施工规格 |
| [[ai/plan/task-0521-navigation-pane]] | 补全施工规格 |
| [[ai/plan/task-0520-navigation-rail]] | 补全施工规格 |
| [[ai/plan/task-0519-navigation-inventory]] | 补全施工规格 |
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
| [[ai/plan/task-0493-authoring-pack-loaded-scope]] | 已验证停用、迟到读取与失败回退，等待体验验收 |
| [[ai/plan/task-0494-authoring-pack-work-state]] | 已验证保存、运行、恢复与固定发行输入，等待体验验收 |
| [[ai/plan/task-0495-authoring-pack-release-build]] | 已验证文件筛选、依赖投影与普通态 ZIP 往返，等待体验验收 |
| [[ai/plan/task-0496-authoring-markdown-files]] | 已验证 Markdown 纯文本 CRUD、双窗口冲突和归档往返，等待体验验收 |
| [[ai/plan/task-0497-authoring-file-organization]] | 已验证 Story 资料关联、发行标注和原子移动，等待体验验收 |
| [[ai/plan/task-0498-authoring-content-groups]] | 已验证意群筛选、成员定位和归档往返，等待体验验收 |
| [[ai/plan/task-0500-authoring-navi-search]] | 已验证共用查询、键盘切换、Entry 回填和意群阶段，等待最终布局验收 |
| [[ai/plan/task-0501-authoring-pack-round-trip]] | Chromium 已验证同一作者包的保存、运行与发行重导入，等待产品顺序走查 |
| [[ai/plan/task-0492-advanced-editor-workbench-enhancements]] | 通用交互已施工，Story 目录 A/B 试点暂缓 |
| [[ai/plan/task-0486-game-package-management-pipeline]] | 核对完整 `/game` 首链和分片包往返 |
| [[ai/plan/task-0487-author-file-session-and-conflict]] | 核对详情中的首次保存、跨窗口冲突和恢复 |
| [[ai/plan/task-0488-author-declaration-index]] | 核对大包摘要、单文件更新和跨包引用 |
| [[ai/plan/task-0489-story-package-file-consumers]] | 核对 Story、Entry、Pool 与 Directory 的实际详情入口 |
| [[ai/plan/task-0490-game-package-file-layout]] | 核对空包、新建实体和撤回删除 |
| [[ai/plan/task-0491-package-candidate-build]] | 核对分片 ZIP 与正式应用组合 |
| [[ai/plan/task-0485-authoring-pack-owns-files]] | P01–P11 已提交，真实存储自动化通过，正式浏览器交互验收归 0482 |

[[ai/plan/other-work/task-index|其他 Task 与资料]]

[[ai/plan/advanced-editor-content-inventory|高级编辑器内容与控件调查]] · 交互设计底稿

[[ai/plan/game-data-member-inventory|游戏实际数据成员核对]] · 当前包契约、内置数据与旧 Schema 对照

[[ai/plan/game-data-editor-factory-study|游戏数据编辑工厂单位调研]] · 相同结构提取与逐项覆盖
