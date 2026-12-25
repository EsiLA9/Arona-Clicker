# Task 0989 · 将栏目、聊天与局部修补交给活动页面

状态：待验收

## 1. 任务目标与范围

清除总控对商店、Map 和作战区域的具体认识。

## 2. 当前实现

controller/controller.ts 的 refreshPanels、refreshColumnInstances、refreshEntityPresentation 与 workspace/retained-page-projection.ts 分担保留更新。

## 3. 目标设计

活动页面登记本页可更新区域，宿主校验有效根和归属。失效时采用明确的局部或整页降级。

## 4. 施工方案

迁移剩余面板和实体刷新，沿用已有区域定位、滚动和聊天输入规则。删除页名到具体刷新函数的总控分支。

只对需要局部刷新的页面使用区域能力。新增筛选器、商品详情或剧情展示字段不能修改通用调度器和宿主。未注册局部修补的简单页面无需虚构空区域。

## 5. 依赖与施工边界

顺序接续 0988，以实际消费的成果为前置。遵循 [[ai/initiatives/render-host-ownership/README|本组设计]] 与 [[ai/initiatives/navigation-commit/runbook|连续施工总纲]]。沿用 NextPageHost、现有区域修补及原生涟漪。不得用全量重绘消除局部更新问题。保留 Legacy 和显式偏好，原主题资源、滚动位置、图层几何及无动画语义进入回归。

## 6. 验收标准

数值变化不替换无关栏目，滚动和输入焦点稳定。过期页面请求不能修改新页，同一事件只处理一次。

## 7. 工作项

- [x] 从实际消费者核对上述入口、状态归属和对应测试。
- [x] 清除总控对商店、Map 和作战区域的具体认识，核查实际接线及旧路径去向。
- [x] 执行第六节对照，记录结果、差异和未验项。

## 8. 施工记录

WorkspaceColumnHost 实际持有栏目及 frame、局部更新、语义绑定、日志阅读位置；普通 Legacy 全量与局部共享一次 frame 投影，局部不再生成完整 shell/HUD/footer/所有列的 HTML 包装。Area/Story/Shop/Records/Gameplay B/Editor 各自登记实际局部区域；保留编辑器优先 destination 及 dispatcher 的身份校验。Area 持有 Spot/Enhancement/导航行更新与经典 tabs，日志默认动作由栏目 host 保留。Variant 表现按 Contacts/Character/Story/Map 分域处理。首轮 8 套78/80，2 个测试仍调用已迁移的旧 collectColumns，改为真实 ColumnHost 后加上定向通讯录、Area、shop、Story、Map 联合重跑6套58/58，类型通过；实际局部节点/滚动保持及旧地图事件回归通过。
