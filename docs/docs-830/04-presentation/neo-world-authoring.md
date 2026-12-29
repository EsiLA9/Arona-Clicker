# NEO 里的世界线、区域、设施与强化

在高级编辑器里看到的「默认拥有」和「归它管」不是一件事。一个设施可以属于夏莱办公室，但并不随开局一起获得。在区域中把它加入默认名单，只改区域的文件；不会顺手改写设施。反过来，设施仍在旧区域的默认名单时，不能直接挪到另一区域。先去旧名单移除它，再改归属，避免保存出两个互相冲突的答案。

| 当前打开 | 中间要做的事 | 右边要做的事 |
| --- | --- | --- |
| 世界线 Init | 看有哪些区域属于它，选择、取消、调整默认区域的顺序 | 改世界线本身的资料，通过明确的引用去看入口和剧情 |
| 区域 Area | 管理所属设施和默认设施 | 改区域归属、封面、主题、普通导航图、相邻区域；调整相邻只写本端 |
| 设施 Spot | 逐项查看自己声明的功能；同类功能也可各有条件、目标与局部 ID | 查看所选功能的参数，或返回属性改费用、等级、归属、图标等；global 不是清空 areaId 的别名 |
| 强化 Enhancement | 用原效果编辑器改效果，或选择一项由该强化追加的功能 | 改价格、表现、叠加参数和挂载；改为 Area 或 Spot 时选完对象才提交，改为全局后没有旧的 areaId/spotId |

**查看一条关系。** 「引用了谁」给出当前声明中写下的目标；「谁引用了我」从同一批作者文件反查。若两处字段都写了同一个 ID，它们是两条引用。点击时重新核对来源、实体类型、ID、修订和原字段位置；撞名或来源失效时，不擅自打开同名对象。未索引的发行包不会出现在作者反查里；「没有查到」不等于整个游戏都没有用它。历史页也不会借用现在的索引来解释旧文件。

**修改会到哪里。** Init、Area、Spot 使用原世界编辑工作区；强化使用原实体文档。每端只有一套写入和保存服务，NEO 没有另外再造四种文件。玩家已购买哪些强化、当前能不能点击设施，都不能反过来改变作者页里展示的原生功能和费用。费用编辑只改选中的资源项或备选方案；没有修改的表达式、其他备选、条件和未知字段原样保留。

**两种不同的地图。** 区域的导航图是普通 AreaMap，只允许指向同一 Init 的图，不跨世界线移动；星图独立，不作为区域导航图。设施的玩法入口 mapEntry 指 Gameplay 地图，不是在普通图里选一个落点。编辑器只提供能确认来源的候选，不能因为另一个类型碰巧有同名 ID 就替换原值。

**复核源码时从这里起步。**

- 世界浏览实例、当前／历史投影和正式操作入口：`src/ui/runtime-editor/world-browser.ts`、`world-browser-bindings.ts`。默认名单共用 `neo-world-defaults.ts`，导航归属判断在 `neo-world-area.ts`，设施迁移保护在 `neo-world-spot.ts`。
- 原生与追加功能、资源金额的共用行：`src/ui/workspace/neo-world-service-rows.ts`；详细参数用 `src/ui/runtime-editor/working-spot-functions.ts`。展示可复用，写入仍归各自的文档。
- 强化的选择器和属性：`src/ui/workspace/neo-enhancement-page.ts`；准确的实体草稿与保存分别在 `entity-workbench.ts`、`entity-document.ts`。
- 关系解析、打开前复核：`src/ui/workspace/neo-author-relations.ts`；作者包覆盖来自 `src/ui/editor-application/author-sources.ts`。勿用正在运行的注册表补齐缺失的作者反查。
- 相关行为测试：`tests/ui/workspace/neo-world-host.test.ts` 与 `tests/engineering-modularization/neo-{area-author-topology,spot-function-detail,enhancement-host,world-author-relations}.test.ts`。通用栏与导航机制见 [[workspace-columns-and-layout]]。
