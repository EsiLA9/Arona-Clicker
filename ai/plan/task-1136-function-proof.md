# Task 1136 · 验收多来源操作、生产与撤出

状态：进行中

所属专题 [[ai/initiatives/functionality-foundation/README|统一设施与地图节点的功能提供]]。调查基线为 4bd9bc9a，开工先核实 Affector 首轮实际交付及本任务直接调用方。

## 目标与定位

综合 1130–1135，以真实设施和两类地图为入口。

入口参考 src/arona-clicker/services/world/spot-functionality.ts、src/data-services/contracts/area-map.ts、src/arona-clicker/runtime/owned-affector-sources.ts。依赖 1115–1118；与 Reveal 的结合留给交互判定。

## 实施与边界

用同一声明组合原生、强化和物品来源，对照获得前、获得后、暂不可用、失去一个来源、最后撤出、读档。加入同 ID 不同来源及失败采用。

先认宿主，再收集原生和有效外来项，最后交给 1137 判断展示和使用。作者只填局部功能 ID；运行时区分来源，允许同类不同操作。来源消失移除追加项，入口暂不可用保留其身份。提供功能不会改写宿主 Def，不开放跨包字段注入。

## 验收

浏览器核实实际操作目标和拒绝结果，定向测试覆盖产量只算一次、无跨宿主残留、编辑往返和历史态。检查旧收集入口已委托共用逻辑。

通过 npm test 运行相关定向回归，记录具体入口和可观察结果。核对真实浏览器、旧包与失败路径，列出未覆盖项和复现步骤，证据放 .test-artifacts。

## 施工记录

已完成第三组自动化闭合：12 文件 73 项定向回归、TS 通过。新测试以 Base 野外调查站原生生产、后勤强化 Tag 追加、物品 Affector 的同局部 ID 功能验证获得前后、独立条件变动、实际 checkpoint 恢复、失去一个来源和最后撤出，原生产仅一次。1135 实际资料室移动与失证旧命令拒绝、星图两个同名来源及身份不变、源 Affector NEO 表单和同修订反查、已有商店及招募实际 DOM 入口均通过。失败采用有非法宿主/来源校验覆盖；节点局部 ID 反查有现有定向回归。没有跳过或削弱原测试。没有完成真实浏览器新增提供项写入、全部动态撤权及历史态手工走查，故本验收任务留进行中，不代替人工验收。

补验：独立真实 Edge 的 /game 中复制 Base 为 QA 包，NEO 打开能量饮料，新增持有期间的地图节点功能，选择精确节点和世界线目标，保存至工作文件 r1。原 useEffects +25 保留；未重新采用前游戏实例的既有持有规则仍然不变。切到 baseline 与 trial 均只读、没有新增或修改功能按钮，返回 current 可见刚写入的条目且仍可编辑；零页面异常。六张截图在 .test-artifacts/task1136-neo-{original,new-provider,saved,baseline,trial,current}.png。真实地图与商店撤权验证见 1140；不能据此声称已人工验收所有提供方式。

接续 1137–1140：共用操作集合已在 SpotFunctionalitySystem.collectDefinitionsOf、AreaMapQuery.projectNode、selector-graph 共用 ownFunctionalities/projectFunctionality；保留了传统过滤接口供既有消费者。地图动作与设施 clickYield 真实命令已有来源 ID 复核；星图及设施按钮持有准确 ID，商店/招募页面保存 functionalityId，但当前 shop-quote.ts、runtime-wiring 的 gacha 入口资格仍按目标/种类，而退休确认在后续任务需重验来源。应把条件未知的具体原因和已知项置灰的职责放到交互判定，不重新发明功能提供、Reveal 或生产服务。先双操作真值矩阵，再接真实领域的提交验证。地图仍按独立 atlas 与唯一 Init 普通图归属，禁止跨 Init。
