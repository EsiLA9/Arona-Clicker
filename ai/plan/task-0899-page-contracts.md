# Task 0899 · 页面契约、策略与具体注册分离

状态：待验收

## 1. 任务目标与范围

让写一个新页面时无需引用包含所有页面实现的注册表。

## 2. 当前实现

game-page-renderers.ts 同时定义 NextPageRefresh、NextGamePage、GamePageResolution、偏好读写与完整注册表。bind 参数包含 UIController。

主责索引 0899 共 2 条。基准路径样本 `src/ui/workspace/game-page-renderers.ts`。关联验证样本 `tests/ui/workspace/game-page-renderers.test.ts`。

## 3. 目标设计

类型与选择策略可独立测试，只有装配入口加载具体页面。宿主只见刷新、资源、绑定和释放协议，不依赖业务渲染代码。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。分离偏好适配、纯分流与静态装配。将 bind 所需能力由装配端提供，避免新契约反向引用宿主实现。保留 supports、普通回退和选择页正式身份。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/ui-contract-separation/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0898，只以本项实际消费的既有成果为前置。本组处理契约和消费者，宿主内部执行职责留给第三组。保留现有游戏命令、可见性与回执，禁止把宽对象改名再转交。

## 6. 验收标准

只导入 NextPageRefresh 不再引用具体注册表。用最小页面测试只绑定、只绘制、失败清理及未注册回退。重新计算混合 SCC。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 分离偏好适配、纯分流与静态装配。
- [x] 只导入 NextPageRefresh 不再引用具体注册表。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

- 主责原 `game-page-renderers.ts` 留 43 行静态具体实现声明；`game-page-contracts.ts` 是共享 render/refresh/visualModel/bind/resolve 协议，`game-page-policy.ts` 是无具体注册表的分流函数，`game-page-preference.ts` 是 storage 适配，使用原键与 storage 失败回退。正式组合仅 Controller 导入实际 registry 并显式传给纯策略；其余具体注册表消费者为集成验证。NextPageRefresh 纯类型消费者全部直导协议。支持规则（AreaMap/Gacha 精确 ID、Shop/Story workspace、Play route 条件）原样保留；未注册回退保持 next 偏好。Play 以显式共享能力标识加原 route 检查，实际 host 仍要求同一 implementation 对象和 owner。选择页身份/计划/NodeKind/选择值归 `src/ui/navigation/selector-contracts.ts`；Host 不再类型反向导入 selector-page。Play scene DTO 独立于 scene projection。Workspace frame/column/layout DTO 独立于 markup renderer（`workspace-frame-contracts.ts`），与 0900 的 UIContext 契约共同隔离。
- 实际 bind 不再接收 UIController 或 NextGamePageScope。静态 page 仅声明键控 mount callback，组合入口 `a9d3b7bd:src/ui/controller/next-page-bindings.ts`（此组当时的接线文件；0958 已退役，最终由 UIController 创建页面实际能力） 关闭捕获真实宿主/owner、把绑定所需参数映射到现有实际叶子，不公开宽命令集合。Shop/Gacha/Inventory 使用 0902 的窄端口，Saves/Datapack 使用 0904 端口，Records 使用原 query/refresh 回调，Story/Gacha/Shop/AreaMap position binder 只收精确访问对象与物理 owner，Settings 收局部状态、renderer action/error/refresh。AreaMap 实际控制器/Area action 仍由各自域接管，本组不移动 Host 执行内部职责。仍按原顺序注册每个 disposer，失败在 NextPageHost 中撤销部分绑定，恢复原页/主题/route。保留 registry 可被测试注入独立 bind/visual capability。
- `tests/ui/workspace/panel-state.test.ts` 的纯策略测试与 `game-page-renderers.test.ts` 的具体注册及单独 bind/paint 组合（9 项）、`next-game-page-handoff.test.ts` 的部分绑定/准备失败恢复（1 项）和 `lobby-selector-mount.test.ts` 的真实选择身份/失效释放（5 项）等纳入同批 12 文件/56 项，全数通过。最终窄绑定及 position owner 复跑 6 文件/31 项通过（Area、Settings、Story、Shop、Gacha、handoff）。原基线 6 文件/24 项均通过。过渡期未完成同步接线时 contacts 4 项失败，0903 装配全部迁移后重跑 4/4 通过。
- 0889 atlas 同时施工树：静态值环 0，最大 UI 混合 SCC 45（基线 102）；页面注册表 fan-in=6（实际 Controller + 5 个测试），协议 fan-in=30；从协议经 UIContext/ConsumerTheme 的基础表现边尚可达 entity-presentation.ts，但无具体 route page/注册表。该表现依赖留 0900/0905 同组收口；混合 SCC 后续还需第三组。未进行实际浏览器、全量套件验收。
