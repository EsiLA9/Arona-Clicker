# 第三组交接：一页现在归谁管

从普通玩家打开游戏算起，启动负责选存档与装载；宿主借用游戏并订阅；页面注册表选择视图；页面挂载者决定何时替换真实 DOM；每种资源由最接近它的模块释放。不是把整个 Controller 改名后交给子服务。

| 操作 | 实际接线与状态所有者 | 放弃的旧职责 |
|---|---|---|
| 开局、临时试玩或开发工具 | player-startup 分开创建驱动；ui-session-lifetime 在结束时按原顺序释放，ui-event-subscriptions 管订阅 | 不再从页面里自行推断是否该销毁正式实例 |
| 数值/设施变化 | 原 UIUpdateDispatcher 保留调度和去重，UIUpdateExecutor 按目标执行；UIUpdateObservations 只记录 | 取消控制器里的业务分支与无意义观察转发；观察不会回写业务 |
| 换页、返回、宿主关闭 | workspace-navigation 管位置和返回栈，NextPageHost 管当前 scope。page-mount-transaction 先准备再绑定；失败可回旧页 | 旧页挂载检查不再到处读取 DOM 或重复维护实例 |
| 改主题、菜单、模态 | next-page-appearance 管挂载表面与浮层绘制；ThemeTool/NextThemeSession 只拿实际能力。HUD 自己结束监听；用户主题编辑拥有自己的暂存、预览/确认/取消 | 普通控件和浮层不再取得整份 Controller；关闭不清除别的宿主 |
| 流、区域、系统页 | ChatSurfaceCoordinator 管会话/奖励通知与阅读位置；player-region-refresh 核对成员后局部更新；system-page-state 只准备属于当前路由的数据 | 回到办公室或切设置说明不再读取无关数据包清单。经典流、单个 Click、试播与正式购买不重写 |

## 对照与实测

按 TS AST 读取类本身，不把声明文件、测试替身混进计数。组前 UIController 为 5540 行、370 个成员（273 个带方法体），组末见下。用同一符号检查器，直接纯类型导入文件 30→23，仍转交完整实例的路径 26→19。全仓静态值环为零；含类型的最大 UI 环 45→38。文件多/行数少不是结项条件：工作台挂载、文档版本和保存、作战接线仍是真正的控制器遗留，分别交第四组、第七组。用户主题编辑仍约 1068 行，本次只纠正编辑职责/权限，未把每个输入拆成接口。

系统页面与购物的消费协议没有变。隔离工作区中按同样顺序实测「星图、办公室、设置首页、外观说明」目录读取 1/1/2/1 → 0/0/1/0。浏览器用真实 Base 与鼠标键盘打开 HUD 设置→帮助→外观→临时配色预览并取消→Legacy→Next→记录/存档→返回原世界线：13 个画面检查点，同一局和正确返回均通过。没有已解锁的替代色组时不把测试说成成功购买/使用了色组。换页、新增独立测试页、重复挂载、上一页脱离后的点击、生命周期发生异常时的回退均有专项自动测试。

复现：npm run build；设置 ARONA_TEST_CHROME 指向 Chrome、ARONA_SETTINGS_STAGE 指向一个新的输出名，使用 node scripts/check-browser-adoption.mjs --game-visual-runtime-proof --built-game。此处验的是云端 Chromium，不是本机 Windows/其他浏览器。人工可重点感受设置回页位置、菜单焦点与配色预览退出。

实测组末：4965 行、367 个成员（277 个带方法体）。
