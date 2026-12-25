# 0987–0991 · 施工与验证

状态：待负责人验收。

| 切片 | 实际职责迁移 | 证据 |
|---|---|---|
| 0987 | `WorkspaceRenderHost` 统一候选准备、安装和释放；工作台准备被拒绝不搬走旧 Explorer；NextPageHost 单一活动记录 | 5 套件 36/36，新失败注入 3/3 |
| 0988 | `UIUpdateRuntime` 单一调度/执行/观察；资源 gain 脉冲不错误合并 | 迁移前 4 套件 38/38，迁移后 39/39；101 人通讯录一次样本 11.42→10.38ms（单样本不宣称统计提升）；10 个结构事件仅触发 1 次挂载 |
| 0989 | `WorkspaceColumnHost` 与活动页自行登记局部刷新；Legacy frame 规格复用 | 首次 8 套件 78/80，两条旧 spy 迁移为实际 owner，复验 6 套件 58/58 |
| 0990 | `AppearanceRuntime` / `ScreenTransitionHost` 管理主题资源、Portal 与原生过渡；Shell 拒绝失效 DOM | 8 套件 56/56，HUD/主题 5/5；真实星图/HUD、原生 View Transition 浏览器证明通过 |
| 0991 | `ApplicationNavigation` 唯一提交协调、既有 `NavigationCommit` 并无第二份候选；页面 departure hooks；`EditorVisit` 独立管理作者会话/租约 | 8 套件 51/51，追加 visit 后 9 套件 67/67 |

## 外壳仍保留什么

`UIController` 5673→1608 行。目前保留真实应用入口、创建实例所需的静态窄端口、装配顺序、mount/destroy、游戏切档/进度复位、共用聊天流与保存历史关系、顶栏入口和平台资源。没有把 5673 行换名复制。独立的 authoring visit、navigation、render、update、appearance、column host 均有调用者和状态寿命；本轮未移除的旧 Runtime Editor 接线将由 0996 复查；新页面与撤出页面的实际成本由 0998 验证。尚未完全达到参考体量，尤其应用装配仍可进一步集中，非自动判定完成。

## 浏览器

使用 `@sparticuz/chromium` 158.0.1 的临时独立二进制（非产品依赖），在 0990 已保存的 Git 快照 `7be84e0c` 上通过原有 `--game-visual-runtime-proof` 的 Atlas 和 Native Motion 脚本。Atlas 记录 26 条、8 个 HUD 跨页对照，1418×902、1280×720；实证包含停放与原 Run 恢复及 Legacy selector。Native 实证 1600×900 逐帧、快速中断、减少动画、无 API 后仍可回游戏，5 个既有 DOM 身份及滚动仍保留。报告原件随组交接证据保留。

边界：不以单个 Linux 无头浏览器保证 Windows GPU 或真实手机性能；最终全仓构建、浏览器与五项扩展实验留 0997–0999。
