# Task 0898 · PanelState 与工作区状态归属

状态：待验收

## 1. 任务目标与范围

让工作区和会话状态在没有 DOM 和渲染器的环境下独立构造与重置。

## 2. 当前实现

app-shell.ts 同时声明 PanelState、各 WorkspaceState 和渲染函数。最初有 33 个纯类型消费者引用 PanelState。

本项按跨文件调用链或大文件内部职责分片，与路径主责清单交叉核对。

## 3. 目标设计

公共状态不依赖渲染函数。明确导航、会话、聊天、操控门禁与页面局部状态的所有者和重置时机，组合状态只在需要的上层形成。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。沿 0890 的路由输入迁出工作区联合类型和共享状态。叶子只收所读字段。核对构造、读档重置、退出和临时来源，删除渲染文件上的内部转引依赖。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/ui-contract-separation/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0897，只以本项实际消费的既有成果为前置。本组处理契约和消费者，宿主内部执行职责留给第三组。保留现有游戏命令、可见性与回执，禁止把宽对象改名再转交。

## 6. 验收标准

从状态类型无法到达页面具体实现。普通游戏、存档恢复、背包返回和剧情结束的默认状态一致，列出仍需完整 PanelState 的入口。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 沿 0890 的路由输入迁出工作区联合类型和共享状态。
- [x] 从状态类型无法到达页面具体实现。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

- `app-shell.ts` 由声明/渲染混合文件变为 14 行外壳；仅接收 UIContext、PanelState、页面决议并调用实际渲染，不再转引内部状态类型。原消费者（包括测试）直导 `src/ui/workspace/panel-state.ts` 和 `workspace-state.ts`；ChatEntry/ChatTextEntry 归 `src/ui/flow/flow-entry.ts`，Gacha/Settings 浏览状态归 `page-local-state.ts`，其他状态沿已有所属模型直接引用。已经没有内部消费者从外壳导入状态。
- PanelState 仍由 UIController 持有。新 `createPanelState()` 在无 DOM 环境独立构造，`resetPanelSessionState()` 将流、会话选择、导航临时状态恢复至相同默认值，并清空旧会话 StoryGate、SendGate、Banner，避免跨世界残留；保留 UI callback 和调用方掌握的 service/偏好。原 Controller 重置先取消 Replay、释放 AreaMap 与 Editor 资源，再清空状态、重置 ChatStream/Scroll；正式存档恢复仍由原接受回执流程恢复历史，再导航至 game。ShopSession、地图/作战提交门禁、datapack 配置草案、编辑器真实资源仍由相应已有宿主管理，不提前丢弃未决业务。删除无读者的 `panelState.storyEditor` 镜像及写/回滚镜像（实际工作台投影、StoryEditorController.state 仍各自保有真实状态；工作台导航失败的真实回滚链未改）。
- 直接叶子比较实际用到字段，使用窄消费者输入：ChatStream、StoryPresentationSession、UISurfaceRuntime、Legacy settings/character/contacts/story/inventory/Area/AreaMap/map-entry/service 与 runtime-editor view、Next shop/gacha/inventory/settings/datapack/saves/AreaMap、增强行、设施行和通讯录行等。仍需组合 PanelState 的入口：Controller 的实际状态及生命周期重置；外壳和 workspace-renderer 的全页路由/帧构建（含普通游戏组合）；NextGamePage 协议全页 render/refresh/visualModel；Area/Contacts 的跨栏共享页面组合（下一组负责 host/呈现进一步分治）。不以复制状态替代原实例持有，也不改写真正 Runtime 业务状态。
- 新 `tests/ui/workspace/panel-state.test.ts`（已加入 Git allowlist）无 DOM 通过 3 项：创建实例隔离、会话重置恢复默认导航与清除门控、纯页面策略选择。Group2 中实际 panel-state 传递的 12 文件/56 项定向集成全通过（renderer / page handoff / contacts / inventory / story directory / lobby selector / shop / gacha / datapack / saves / settings / panel-state）；保留旧会话测试和回执断言。改前对应 6 文件/24 项通过。最后对 mount owner 窄绑重跑 6 文件/31 项全通过（Area、Settings、Story、Shop、Gacha、handoff）。
- 以 0889 atlas 的内部相对 import/export 边（含 type）实测，PanelState owner 可达 386 文件，均不含 UI 组件、控制器和具体页面注册表；旧外壳 fan-in 仅 2（Controller/测试，均真实 render）。本片状态类型无法到达具体页面实现。真实浏览器验收未运行；组末统一 TypeScript / 架构与全量验证。
