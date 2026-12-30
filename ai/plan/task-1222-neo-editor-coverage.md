# Task 1222 · 退出旧会话并接通当前稿保护

状态：受阻

## 1. 任务目标与范围

退出旧 Runtime 会话与恢复树，无旧格式读取、迁移、导出、兼容或旧 UI 恢复义务。当前工作稿和历史只读是现行能力。

## 2. 当前实现与调查入口

runtime-editor/recovery-tree.ts、actions.ts、persistence.ts、utilities/legacy-authoring.ts 及 runtime-draft 注册。 从当前工作树核实直接消费者、既有测试和已落地变更，UI 路径相对 src/ui。

## 3. 目标设计与施工方案

追踪 recovery-tree、runtime-draft 注册、旧存储键与共用保存服务。移除旧会话新建和路由依赖，仍在使用的当前稿功能直接接正式文档。历史遗留数据允许不读取，禁止主动删除用户磁盘或存储。

记录实施前后真实调用路径与仍保留的职责。已有成果可直接核验证据并补缺，不重复建设。遵循 [[ai/initiatives/neo-editor-coverage/README|专题边界]]。

## 4. 依赖与施工边界

前置与协作要求为1208、1217。与 1218–1221 独立推进。保留现有工作稿与其他施工差异。以[[ai/initiatives/editor-capabilities/layers|分层与工具组合]]与[[ai/initiatives/editor-capabilities/member-inventory|成员及工具底表]]确定范围。无旧 UI、旧格式或旧偏好兼容义务。

## 5. 验收标准

空环境与带有旧键的环境均进入正式工作台。旧格式不参与解析；当前稿失败、重试、冲突、关闭保护和有效当前历史版本读取正常。旧会话无法恢复不阻断。

## 6. 工作项

- [ ] 退出旧会话并接通当前稿保护，核对实际入口及受影响消费者
- [ ] 完成上述正反例验证，登记证据、偏差和未覆盖项

## 7. 施工记录

正式 /game 启动已有 retireLegacyAuthoring 拦截旧 Runtime/Story local loader；neo-source-final 真实 NEO Entry 在此启动条件下可读未采用的作者文件，预置旧 localStorage 两 key 不变。尝试撤旧 loader/持久化/恢复注册及打开 fallback 的整体补丁和单独旧 runtime-draft 注册退出均被权限审查拒绝，未落地，不再重试；清退物理入口仍阻塞，不宣布任务完成。


用户明确知情授权后的唯一一次正规 require_escalated 申请仍被自动审查拒绝。精确拟改源码：src/ui/editor-application/documents.ts、application.ts、src/ui/controller/controller.ts、src/ui/runtime-editor/host.ts、actions.ts、src/ui/story-editor/document-session.ts。进程未启动，未落地写入；没有主动删除用户磁盘文件、浏览器存储原文或现行工作副本数据。审查原文：This action was rejected due to unacceptable risk. Reason: 虽然用户明确授权退役旧草稿读取与恢复逻辑，但该脚本还会删除运行时恢复调用、清空挂起状态并将 Story 持久化改为空操作，可能影响现行工作副本与保存语义，超出已明确且可安全核验的范围。 Do not bypass this rejection through a workaround or indirect execution. Continue with a safer alternative, or carry out checks to prove that the action is authorized or low risk before trying again. Complete unaffected work without asking for confirmation. Report anything that remains blocked, clarify why it was blocked by auto-review, inform the user of the risk and ask for approval.

按用户限制不再申请或绕过。保留当前文件和既有恢复原件。该门槛继续受阻。


最新负责人裁定：认可审查保护当前职责的判断。本轮不处理退役动作。按 [[ai/initiatives/neo-editor-coverage/persistence-consumers|实际持久化消费者调查]] 先拆分现行职责与旧协议，再做自动保存、失败输入、切换实例、关闭恢复与历史验证，确认旧服务无有效消费者后再独立裁定。禁止以空函数、提前返回、清空挂起状态伪装退出。本轮独立 Edge 已证实 Story p4-work 非法基础次数 not-number 不写文件，却在关闭实例时无提示丢失尚未受理输入，说明现行输入保护尚不完整。保留 1222 受阻与全部原件。


现行输入保护独立修复（不涉及旧协议退役）：StoryNeoPendingField 归 exact 作者记录/文档/节点/活动页，保留未受理原文与错误。合法修正/撤回清除本实例 pending，历史不载当前未提交输入；关闭经统一 close plan 显示未提交输入，保存拒绝非法文本，取消保留，明确放弃只丢本实例。真实 Edge 验证 p4-work not-number 不写 r0，跨页/节点/历史返回保留、取消/放弃关闭、组字跨页与Esc、合法5写入保留兄弟 rand=2，零 pageerror；现行回执3文件11项及新专项1项通过。不追加跨浏览器重启的新草稿存储协议；旧保存、恢复、状态路径与旧原件完整保留，1222 仍受阻。
