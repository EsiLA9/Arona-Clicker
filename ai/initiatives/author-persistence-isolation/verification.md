# 现行作者文件持久化：验证记录

## 实现边界

- `StoryDocumentSession.prepareTransition()` 负责结束当前行内输入、拒绝尚未结束的输入法组合。当前作者文件路径不借旧 `persist()` 成功表示离开成功；经典路径原动作不改变。
- UI Controller 的页面隐藏、卸载及销毁路径调用现有当前文件队列和离开准备。`beforeunload` 在有未提交输入或未保存工作副本时请求浏览器保护；不把 `pagehide` 中的异步工作当作已落盘承诺。
- 通用 Navi 比较当前选择和打开时的选择：纯查询/浏览不产生待提交输入；真正变更候选会占用当前实例的既有 author-input 保护。取消释放，不改作者值。IAS 普通 metadata 输入法组合使用同一实例输入保护。
- 通用实体 NEO 中栏接入既有作者冲突比对，而不是新建保存机制。冲突文件、外部 head、原始本地值与用户的明确取舍仍由现有保存冲突服务管理。
- Entry 的池引用、Outcome 列表及 Story Navi 的确认查询以当前作者来源的实际索引为准。不同版本同 ID 不等于同一实际声明；有效历史值不借当前投影跳到别的声明。
- 不修改旧 Runtime/Story 恢复协议、存储原件及旧工具模块；本轮不是旧代码退役许可。

## 双环境实机专项

`tests/engineering-modularization/author-persistence-isolation.test.ts` 使用两个新建的隔离 Chrome profile，分别不存在旧键与测试预置哨兵旧键。测试挂载实际 UI Controller、NEO workbench、正式作者数据库以及同正式启动中的 file-only 边界。并非正式 `/game` 冷启动壳。完整日志 `.test-artifacts/neo-isolation-proof-r6.log`：1/1，通过两个 profile。

1. 同一未采用作者包，独立 A/B 实例。A 首次 native IndexedDB 提交延迟，B 继续修改；A 回执 `saved/revision=1/head=1`。B 新提交因注入错误失败，B 原值与当前稿保留，A 已持久化不被清理。重试到 native 调用计数 3，B durable head=2。两标签归属不串。
2. 当前实体修改、历史只读、回到当前、撤销，实测并核对持久化快照。外部原生提交制造真实冲突；在 NEO 比对页取消时保留双方原值，明确接受外部 head 后同一实例恢复干净，最后冷重载仍为选择的值。
3. Entry 多选 Navi：单纯打开不阻止离开；未确认的新候选阻止离开和 `beforeunload`，取消不写文件。已接受 Entry 修改收回执。
4. Init 真实输入法事件：正在组合中的原始 input 保留、作者文件仍原值、切换及历史操作被阻止。组合完成后仅正式编辑写入路径受理并保存。
5. 空闲、正在写入、未提交输入的可取消 `beforeunload` DOM 事件分别核验。用户环境的真实浏览器系统提示还受页面激活规则控制，不能强制保证。异步页面卸载不承诺必然完成。在干净状态通过实际 `location.href` 冷重载，读回 A、B、Entry、Init 持久数据；最终 head=6。
6. 两环境在测试全部操作期间对受观测旧键均为 `oldKeyCalls=[]`；隔离 profile 内的旧键不存在/哨兵值始终保持不变。未触及真实浏览器旧草稿。

## 最终针对性回归

`.test-artifacts/neo-isolation-final.log`：10 文件、26 测试通过。包括双环境持久化、实际未采用来源/维护/失效恢复、Markdown 历史及 Story 试播返回、作者整合按钮、Story 待提交输入、Spot 双支付布局、Enhancement 编辑重开、未采用来源和 Entry 池/Outcome、Story 来源会话。现行 Story Navi 的选择器使用实际当前索引，不让 state 投影覆盖实时查询。配置材料沿已有 1241/配置页证据，未独立重复完整正式冷启动。

## 尚须独立复核

- 1261 仍须在真实正式入口冷启动复核，而非把上述测试壳当作正式全链验收。
- 浏览器崩溃/进程被系统终止、失去供电不可承诺异步保存。页面防离开不等于操作成功回执。
- 不因本次专项通过提前进入 1263–1269 旧协议退役；1262 仍为独立验收和授权门槛。
