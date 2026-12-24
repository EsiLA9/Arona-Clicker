# Task 0887 · 清退旧路径并验证跨页管线

状态：待验收

## 1. 任务目标与范围

清退已被替代的管理路径并验证统一宿主能够独立承载页面。

## 2. 当前实现

0879 的基线及 0880–0886 施工记录是核查入口。重点复查 controller/controller.ts、controller/controller-panels.ts、workspace/game-page-renderers.ts、next-region-patch.ts、navigation/selector-page.ts 及对应测试。

## 3. 目标设计

列出每项原职责、当前唯一入口、删除的分支与保留的专用行为。对已无生产消费者的兼容包装、重复缓存和重复绑定直接清理。对玩法价值不明的页面或分支只转交 0888。保留明确的故障恢复入口。

## 4. 施工方案

从新增测试页反向检查是否还要改宿主。交叉运行原生过渡开关、主题换色与图片替换、快速反向导航、挂载失败、重复切入、晚到回执、同名不同局。追踪资源订阅、监听、Portal、动画及滚动观察的释放。对比基线，不用仅搜字符串的测试替代行为验证。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-pipeline-consolidation/README]]。接续 0886。通过 npm test 复跑 tests/ui/workspace/next-、tests/ui/workspace/game-page-renderers、tests/ui/theme/next-、tests/ui/controller/next-、tests/engineering-modularization/next-、tests/engineering-modularization/records-update-wave 和选择页相关用例。按最新目录补实际受影响项，不把历史 194 当成固定数量。

## 6. 验收标准

在 /game 走游玩 → 业务页 → 设置 → 返回、星图 → 概览 → 取消、羁绊换景与重读。连续往返无重复命令或逐次增加的活动绑定。留下基线与实测结果、失败原因、保留特例和负责人可复查路径。基线失败已修复或有可复现的新解释。

## 7. 工作项

- [x] 清退已迁完的旧管理入口
- [x] 跑跨页、过渡与释放回归
- [x] 交付治理前后对照和保留特例

## 8. 施工记录

**责任收口（基线 bb92d59a）**

| 原先由谁判断 | 现在的唯一入口 | 已退出 / 刻意保留 |
| --- | --- | --- |
| Controller 一处渲染普通页、另一处准备选择页，再以几个页面名称猜当前 DOM | 注册页声明绑定与视觉来源，NextPageHost 持有真实挂载；统一 preparePageMount | 移除库存/商店/招募各自的单行 isMounted 包装、选择页准备特例及重复清理；星图相机、地图手势仍由领域管理 |
| 各个页面保存临时来路、恢复滚动 | NextServiceTrail 按真实目标和游戏归属提交；普通页用 next-scroll 的语义位置 | 不替代聊天尾随和星图相机；用户主动滚动优先，延迟恢复有 4 秒上限 |
| 详情局部变更先生成整个页面再比对 | 页面先判断变更范围，再算目标区域 | 未知变更有完整重算的兜底；不再用仅换说明触发所有列表重建 |
| 剧情处理器只凭相同名称或当前面板 | 每条消息核对通道、引擎和实际会话，延迟回执再次核对 | 保留正式剧情/聊天域的结束顺序；换局后来迟的事件不能去动新局 |
| Controller 分散保有绑定、图像、挂载资源 | 真正挂载的页面登记释放动作；绑定失败释放已安装的一半 | 单帧使用 Legacy 的故障恢复仍保留，而且不抹掉玩家 Next 偏好 |

**同样操作的计量。** 对比 0879 与 0886，同一测试环境中记录详情的 HTML 写入从 3 次 / 3140 字符减到 1 次 / 150 字符；设置说明从 3 / 3483 减到 1 / 693。商店数量变更仍无整块 HTML 写入，剧情确认仍是 2 / 1568。此处测的是具体工作量，不是用户机器上的 FPS。

**手工查看。** 在 /game 保留 Next 偏好，从游玩页开设置、记录和存档，再逐级返回；进星图拖动画面，打开另一世界的概览后取消；在 Shiroko 私聊的邀请里完成选项、结束并重读。最后切到 Legacy，再切回 Next。预期回到正确游戏/会话、记录不重复，未迁移服务和故障恢复仍可用。真实 Chrome 使用隔离数据而非负责人的日常存档；没有做整轮游戏穷举或长期堆内存证明。

**真实 Chrome 与回归。** 在本机隔离的 Chrome 通过 /game 操作：
- `.test-artifacts/game-system-0887-final.json`：游戏→设置、记录六分类、存档取消重置、变更数据包草稿后取消、导入 ZIP 预检取消及真实采用、返回、窄屏和读档。保存修订 1→2→3，仍是同一世界轮次；被比对的 HUD 几何最大差 0 CSS px。
- `.test-artifacts/game-atlas-0887-final.json`：缩放和拖拽、概览取消后相机与图 DOM 保留、另一个世界的背景、停放再回同轮。
- `.test-artifacts/game-story-0887-final.json`：Shiroko 真邀请和选择、独立换景、返回同轮私聊，两种结算各一次，重读不增历史。
- `.test-artifacts/game-native-motion-0887-final.json`：逐时点截图可见组件独立出入（捕获 14 个动画），五个结构节点身份未变；反向、减少动效、无 API 三种情况都不留遮层。
- `.test-artifacts/game-visual-resource-0887-final.json`：隔离的临时资源通过真实 Pics 接口注册，真实 HTTP 成功/404/超时/替换；换区后慢响应不污染新地区；主题预览改变根颜色而各设施的局部颜色仍有区别。
- `.test-artifacts/game-system-0887-lifetime.json`：四轮 游戏→设置→记录→设置→游戏，同一稳定步骤取原生浏览器的活动监听项；window/document/app/Next 根/HUD 的监听计数逐类相同，每轮 1 个根，0 个遗留 Portal，0 个在运行的切换动画。此证据不等同堆内存审计。
- 51 个相关测试套件 223/223 通过；另行复跑涉及挂载入口清理的 7 套 33/33 全绿（与前述结果有交集）。TypeScript、任务检查及架构检查通过。通过两项测试脚本可用 `ARONA_RESOURCE_STAGE` 和 `ARONA_SYSTEM_LIFETIME=1` 保留不同阶段证据并复查重复循环；未向生产代码安装计数逻辑。
