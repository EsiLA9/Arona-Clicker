# Task 0906 · UI 启动与控制器装配

状态：待验收

## 1. 任务目标与范围

建立能明确审查创建顺序和失败清理的正式应用装配入口。

## 2. 当前实现

src/main.ts、src/ui/main.ts、src/app/runtime-bootstrap.ts 与 UIController 构造器共同形成启动路径。

主责索引 0906 共 9 条。基准路径样本 `src/app/index.ts`、`src/app/pack-configuration.ts`、`src/app/runtime-bootstrap.ts`。

## 3. 目标设计

保留少数显式装配点。平台能力、游戏服务、UI 会话和开发入口各归其主，启动失败时能回收已创建资源。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。沿正式启动和开发启动追依赖创建顺序。将组装与具体服务行为分离，标明启动前后可用能力，保留用户此前选择的运行内容。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/ui-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0905，只以本项实际消费的既有成果为前置。保留 0879–0887 的挂载、资源、滚动与刷新行为。外层负责安排时机，内层拥有具体操作。不能通过传回整份 Controller 完成拆分。

## 6. 验收标准

正式、临时、开发启动和失败重试可复现。重复启动不会再注册一套监听，业务模块不反向导入启动器。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 沿正式启动和开发启动追依赖创建顺序。
- [x] 正式、临时、开发启动和失败重试可复现。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

- 正式 /game 入口仍按模块装载 → Runtime/PackageLibrary/配置创建 → 正式存储接入和恢复 → 开发包发现与登记 → 正式采用/临时加载 → UI 创建、历史恢复和挂载 → 冷驱动 → 平台订阅和开发入口执行。未改变旧库确认、采用凭据、默认内容或开发选择。`src/ui/main.ts` 保留明确组合点；新增 `startup/player-startup.ts` 的 PlayerStartup 使重复调用共享同一个 Promise，成功后保持启动完成，失败释放尝试以供显式重试。bindPlayerDriver 接受持久化/关闭回调而非 Runtime/Controller；仅正式页拥有 30 秒保存与 visibilitychange，bfcache 留驻不关闭，真正 pagehide 先 Runtime.dispose 再释放 UI，关闭本机存储，失败同样关闭已打开存储。
- 地图演示、开发试玩台沿原入口保留临时会话；控制台与演示计时器/监听的释放归对应 UI，启动失败可清理旧挂载。src/main.ts 的只读临时诊断会话、app/index.ts、pack-configuration.ts、runtime-bootstrap.ts、dev-navigation.ts、development-datapack-loader.ts、startup-content.ts、startup-phase.ts 保留原职责及已有装配/查询接口，不迁出业务规则。
- 改前 ui-host-lifetime 与 development-datapack-loader 21 项通过。新增 player-startup 测试用真实 Runtime、正式配置 Session 和 UI 挂载验证并发启动去重、失败后销毁、同 root 重建、实际 pagehide 和临时/正式驱动差异。共享树最终 `node node_modules/vitest/vitest.mjs run tests/ui/controller/ui-host-lifetime.test.ts tests/ui/startup/player-startup.test.ts tests/ui/startup/development-datapack-loader.test.ts tests/ui/interaction/host-owned-portals.test.ts --maxWorkers=1 --silent --reporter=dot` 4 文件 35 项通过。开发试玩台释放接线后另复跑 runtime-ui-ports 与 player-startup（相同 CLI 参数），2 文件 5 项全通过。未进行真实浏览器、正式数据库启动端到端验收，组末统一核查类型、构建与依赖。
