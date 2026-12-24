# Task 0822 · 修复增量节点漏绑并保证单次动作

状态：待验收

## 1. 任务目标与范围

让已有学校分组增量加入的学生无需刷新即可打开，新增、替换、移动和复用按钮都只响应一次。

## 2. 当前实现

src/ui/workspace/next-area-refresh.ts 的 patchContactRoster.sync 在 dest.append(item) 后调用 update.bindRegion(item)。既有分组新增时 item 本身就是 data-select-variant 按钮。controller.ts 的 bindColumnActions 转给 controller-actions-contacts.ts 的 bindContactsActions，scope.querySelectorAll 只匹配后代。对照 next-contacts-page.ts 的真实结构。

## 3. 目标设计

优先验证稳定联系人列表边界上的一次事件委托，或让现有绑定明确处理根本身并保证幂等。选一个最小方案。委托时用 closest 解析图标、头像和文字点击，核对命中确在本区域。保留 disabled、当前会话、可见性、剧情及弹窗门控和已选状态短路。动效捕获只采集意图，不重复触发业务。

## 4. 施工方案

先用真实 Controller 和已有分组追加第二名学生，断言原行仍是原节点，新增行点击立即进入。分别测试新增整个组、删除重建、重排、反复绑定同一区域。检查 patchUnit 替换根及同一 bindRegion 入口的其他直接动作按钮，仅修复有证据的同类遗漏。禁止重绑整页作为补救。

## 5. 依赖与施工边界

接续 0821。对照 tests/ui/workspace/next-contacts-page-integration.test.ts 和 tests/ui/controller/controller-tab-linkage.test.ts。保留 Legacy 联系人路径，勿同时保留一套直绑和一套委托。

## 6. 验收标准

在点击处理入口计数，不能仅凭最终选中值断言一次生效。点击新增行、头像、文字各一次均只触发一次合法动作；旧离线节点、禁用行、被门控的按钮不产生业务写入。重复切换后无累积监听，原行头像与滚动不被重置。

## 7. 工作项

- [x] 用现有组内追加行复现根节点漏绑
- [x] 修正绑定边界与生命周期
- [x] 验证后代点击、重排和重复挂载

## 8. 施工记录

2026-12-24（基线 5925f809）

- 在真实 GameInstance + UIController 中先获取星野、打开通讯录，再获取白子。旧学校组、名单、星野行及头像均保持原 DOM 身份；直接点击新增白子行的选人调用次数为 0，owner=null，新增测试红（原测试 2 项通过）。根本原因是绑定查询只匹配传入根的后代。
- 保留现有直接点击绑定，Next 通讯录三个入口允许匹配根节点，利用 WeakSet 保证同一按钮仅绑定一次；命中仍须属于当前 Controller、已连接、未 disabled/aria-disabled、实际有权访问学生且没有剧情和弹窗阻塞。已选同一会话仍短路；Legacy 入口不改为另一套委托。
- 检查 patchUnit 及同一个 bindRegion：强化标题、设施聚焦由固定 Next Play 根的原有事件委托处理；实际购买、接取、主题及学生摘要入口位于新插入的容器内部；没有证据要求把所有旧绑定服务改写。未增加全页重绑。
- 回归验证真实根点击/头像/文字各一次进入、监听不重复安装、按稀有度重排保留原节点、新学校组、暂时移除并重建、离线旧行、disabled / aria-disabled 与剧情门控。专项和旧 Tab 链路共 9/9 通过；补门控后通讯录专项复跑 3/3 通过。
- 证据：.test-artifacts/render-management-0822-before-excerpt.log（施工前实际失败输出摘录，原共享日志后续已覆盖）；.test-artifacts/render-management-0822-after.log（完整 9/9）；相关回归保留在 tests/ui/workspace/next-contacts-page-integration.test.ts。
- 主工作树已剥离暂停的 0823～0825 候选；在仅保留 0821/0822 的实际代码上联合定向回归 5 套 38/38 和 TypeScript 均通过（.test-artifacts/render-management-0821-0822-after.log）。
