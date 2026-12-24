# Task 0902 · 物品、商店、抽卡与成长动作收口

状态：待验收

## 1. 任务目标与范围

让商店等业务动作可以在没有 UIController 的测试中完成真实报价和命令分派。

## 2. 当前实现

controller-actions-inventory、shop、gacha、variant-training 和 commerce-feedback 共同服务于背包、交易与成长。

主责索引 0902 共 10 条。基准路径样本 `src/ui/controller/commerce-feedback.ts`、`src/ui/controller/controller-actions-gacha.ts`、`src/ui/controller/controller-actions-inventory.ts`。关联验证样本 `tests/ui/workspace/next-gacha-integration.test.ts`、`tests/ui/workspace/next-inventory-integration.test.ts`。

## 3. 目标设计

物品、售卖、抽取和训练各取自己的查询、命令和反馈，金额与可用性仍由正式报价决定，页面无权更改其他业务会话。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。按动作组迁移真实绑定，优先分开 inventory 内跨领域动作。保持报价修订、knownPrefix、重复提交保护、选择与监听释放，删除旧整对象传递。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/ui-contract-separation/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0901，只以本项实际消费的既有成果为前置。本组处理契约和消费者，宿主内部执行职责留给第三组。保留现有游戏命令、可见性与回执，禁止把宽对象改名再转交。

## 6. 验收标准

背包使用、过期购物篮、抽卡部分回执、训练拒绝分别测试。重复进入后一次点击一次命令，替身不需要非本领域能力。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 按动作组迁移真实绑定，优先分开 inventory 内跨领域动作。
- [x] 背包使用、过期购物篮、抽卡部分回执、训练拒绝分别测试。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

### 接线与数据职责

- `controller-actions-shop.ts` 的正式 Checkout 与现役 Next 委托监听共用 ShopActionPort；闭包绑定当前 ShopWorkspace、ShopSession revision 和展示确认。仅取当前店铺、可用性、标签、checkout、反馈、局部刷新和退出。购物篮、正在提交与未确认回执仍由同一个工作区持有；重复确认和旧 revision 无法进入命令；保留拒绝/不确定/已提交且 replayed 等分支。Legacy 结算和购物篮动作从通讯录迁入同一个 Shop 模块的 LegacyShopActionPort。
- `controller-actions-gacha.ts` 读取本次 Gacha visit、SurfaceToken、当前世界和 modal gate，保持旧按钮/错误路由/重复点击防护。独立 GachaOfferPort 接收真实接受报价、pull 和回执反馈；`controller-gacha-feedback.ts` 保留 knownPrefix、部分提交及实际账单，Legacy modal 也走同一窄适配器。
- 背包 `controller-actions-inventory.ts` 原混杂区域导航、故事接取、Spot 购买、强化、采集和撤离。现拆成 InventoryActionPort、独立 `controller-actions-area.ts` / `controller-actions-spot.ts`，宿主真实绑定及 AreaMap 局部替换同步接线。Inventory 只拿自己工作区、物品、持有量、是否可用、useItem、确认和刷新；不持有区域或设施命令。原 Legacy 路径保留既有即时使用方式，Next 保持确认弹层与世界/页面/选中项检查。
- 角色成长和装备购买从 Contacts 移到 `controller-actions-growth.ts`（0902/0903 交界）：报价、装备/经验/好感/突破、真实回执及局部角色渲染；不持有会话导航命令。原事件-driven 培养更新改用同一 GrowthActionPort。
- 演练场 `controller-actions-variant-training.ts` 仅访问设施声明、当前区域、可见性和合法功能/条件查询，以及正式 enterVariantTraining 与结果路由。验证在 leaf 自己执行；根委托按实际 root 复用单一 listener，重复绑定更新端口，避免重复进入。
- 组合端 `controller/action-ports.ts` 显式映射每个查询和命令、绑定 this，不传整份 UIController、GameReadModel、GameCommands 或 UIContext。对仅需标签的反馈提供 CommerceLabels。中间端口不反向引用 Controller，真实 Next mount 由 0899 的 next-page-bindings.ts 使用三个独立适配器；Legacy 与局部替换由 controller.ts / area-map-controller.ts / controller-modals.ts / controller-events.ts 的实际入口接线。界面渲染依旧使用现役 Context，不本次重构渲染器。

### 10 项主责路径去向

| 路径组 | 结果 |
| --- | --- |
| commerce-feedback.ts、controller-gacha-feedback.ts | 反馈标签与抽取报价提交端口窄化，保持回执格式、展开顺序。 |
| controller-actions-gacha.ts、controller-actions-shop.ts | 实际 Next mount 使用独立端口；原 Legacy modal/shop 也使用对应命令能力。 |
| controller-actions-inventory.ts | 仅背包功能；Area/Spot 绑定迁至独立模块，直接旧调用点改接，不留旧整对象入口。 |
| controller-actions-variant-training.ts | 训练入口的窄查询与命令，单根委托，错误文案及验证次序保持。 |
| shop-session.ts | 原独立购物篮 owner、revision 与清理规则已经满足边界，保持。 |
| next-gacha-integration.test.ts、next-inventory-integration.test.ts、next-shop-integration.test.ts | 原真实 UI 行为断言保留；复跑全通过。 |

### 验收与回归证据

- 直接 Vitest 关闭并行文件冲突（`node node_modules/vitest/vitest.mjs run --silent --maxWorkers=1`），本组联动的 8 文件 / 60 tests 全通过（52.82s），其中 Next shop 5、gacha 3、inventory 5：过期动态购物篮、真实报价、重复按钮/返回、抽取完成部分及持久历史、背包一次确认和世界/旧按钮失效。
- 新增 `tests/engineering-modularization/commerce-action-ports.test.ts` 2/2：直接 GameInstance、createGameCommands、真实 ShopService 报价与窄 ShopActionPort，无 UIController；过期 revision 不提交，当前报价正好提交一次，现金及物品由真实域执行，成功清空购物篮、刷新一次。训练纯窄替身模拟错误区域不 dispatch，再重新绑定并成功进入且仅一个命令。
- 同组 0905 负责人复跑 11 文件/54 tests 全过，其中真实招募 Portal 与角色培养局部刷新回归通过。期间未把半施工的并发失败误作最终证据。
- 仍未治理其他地图/作战大控制器、所有 HUD 和样式导航。完整运行态及浏览器不单独扩展，本阶段仅收口真实业务动作消费者，后续 0906+ 继续宿主内部复杂度。
