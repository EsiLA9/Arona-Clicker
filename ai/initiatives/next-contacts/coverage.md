# 通讯录现状与迁移覆盖清单（0815）

本次静态追查以 `2f3caa4c` 的联系人实现为起点，动效组尚在独立施工。下面的“现状”是实际源码关系，“拟迁移”是 0816～0820 的施工安排，不是已经验证的结果。

## 从玩家操作看四种入口

| 玩家操作 | 当前正式入口及实际行为 | Next 要保留什么 |
| --- | --- | --- |
| 点击区域的通讯录 | `bindNextAreaActions` → `openContactsWorkspace()` → `enterWorkspaceRoute({kind:'contacts'})`；没有选人也合法。现有 registry 未登记 contacts，故退 Legacy。 | 进入同一局的通讯录三栏，默认未选人。离开时恢复原区域、设施焦点、标签和滚动。 |
| 点击名单中的学生 | `bindContactsActions` → `selectContactsVariant` 同步选人和私聊 owner；激活 StorySpace，并在没有进行中的演出且已有就绪项时自动送达一条。 | 选择和自动推送仍经原命令；区分同名的不同 Variant，不能仅因渲染/刷新再次推送。 |
| 查看选中学生的档案、成长或装备 | `openCharacterWorkspace(variantId)`、既有角色培养和装备组件；Legacy contacts 右栏目前已放入一整套培养及装备功能。 | 右栏展示摘要和明确入口，独立角色工具继续 Legacy；不复制角色业务，不删唯一入口。 |
| 剧情要求进入某学生的私聊 | `routeToStoryContext` → `openContactsWorkspace(context.characterId,...)`，来源可能为正在运行的正式演出，不必是用户点击。 | 尊重实际剧情所有者和已激活 channel，不经用户换人门控重新发一次推送。真正重读仍沿原来的回退路径。 |

## 哪些状态决定哪些东西

| 数据 | 当前持有者 | 意义 |
| --- | --- | --- |
| 是否在通讯录 | `workspaceNavigation.current.kind === 'contacts'`，同时 `workspace.type === 'contacts'`，见 workspace-router.ts、controller.ts | 路由和临时工作区，不改变当前 Init 或 Area。 |
| 谁被选中 | `ContactsWorkspaceState.selectedVariantId`，同时 PanelState 的 selectedVariantId 是旧消费者使用的镜像 | 左栏高亮、右栏摘要。退出私聊时允许仍选中学生，但没有活跃会话。 |
| 实际私聊 owner | `ContactsWorkspaceState.conversationVariantId`，同 PanelState 的 conversationVariantId；Runtime StoryService 管真实 StorySpace | 只有该 owner 的历史、推进与门控进中栏；null 在通讯录中表示未打开私聊，不能套入一般聊天。 |
| 聊天历史与演出文本 | `panelState.studentChats[variantId]`、`studentChatTexts[variantId]`，由 `ChatStream.syncCurrentStory` 等更新 | 不复制内容，也不制造另一份私聊数据库。普通全局聊天另有 chatEntries/chatTexts。 |
| 当前演出的 channel | Runtime `getActiveStoryChannel`、`storyReplay` 提供 UI 挂载关系 | replayId 不等于真正回放！`isReplay:false` 表示正式演出 channel，须继续按真实 owner、实际 getReplaySendState 与该 channel 的 token 渲染；真正重读可留 Legacy。 |
| 未读徽标 | controller 初始化的 `panelState.getUnread(variantId)` → `rosterSystem.isOwned` 与 `story.readyStepCount(variantId)` | 这是该学生尚未送达的就绪队列条数（尾巴＋台阶），并不是任意聊天行的已读/未读计数。不能为 UI 方便直接清零。 |
| 推进资格 | 当前 StoryService 的 playback phase、epoch、runId、token、sendState；ChatStream 的 sendGate/banner；学生条件限制 studentBlocks | `renderConversationBody` 已完整处理推进、选择、羁绊卡片和条件锁，`bindStoryActions` 按实际 data-chat-owner / replayId 和 world、epoch、token 检查。 |

**看名单不是读消息，切换头像不是自行改剧情。** 名单只读查询；正式选人触发已有的 activateStorySpace 和一次 pushReadyTop。已存在的演出继续用自己的游标；就绪队列空时不启动。左栏预览取该学生已有聊天流最后一条可读文本，未送达内容不得伪造。独立 `markChatRead(messageId)` 是消息 ID 命令，不是关闭学生的就绪队列徽标的方法。换出时不能取消已经成功推进的剧情。

## 内容及动作迁移表

| 现有行为 | 正式来源 | Next 落点 |
| --- | --- | --- |
| 学校分组、稀有度顺序、可见名单 | roster-system.ts `contactGroups(state)`，先 owned 再由 `hasPlayerCharacterDisclosure`（全局 acquisitions）确认 | 沿用分组及顺序，Variant ID 唯一键。现旧版无手动搜索筛选器；可加轻量姓名筛选，无需第二套查询框架。 |
| 姓名、头像、等级、最新文本、就绪数量 | `characterFacts(...,'owned')`、owned progress、`lastPreview`、getUnread | 左栏可常驻读到，Keyed 行仅更新发生变化的字段。锁定/未披露角色不嵌入隐藏数据。 |
| 私聊正文、发送、选择、羁绊、阻塞原因 | contacts.ts `renderConversationBody` → 已有 ChatStream、StoryService 和 bindStoryActions | 中栏保留经典 Flow 节点标记、唯一发送/Click。未选人为空态；选中学生和会话 owner 不相同时分别投影，避免错名配旧内容。 |
| 角色描述、学校、稀有度、等级、好感、星级 | characterFacts、`rosterSystem.cultivationOf`、`affectionLevelOf` | 右栏摘要，仅显示真实有效的事实。保持选人独立于场景和主题。 |
| 训练、交流、突破、装备装配/升级、色彩装备 | contacts.ts `renderCharacterPanel` ＋ character-cultivation.ts ＋ controller-actions-contacts.ts | 右栏明确“角色详情/培养与装备”入口进入现有 CharacterWorkspace，不搬运所有表单。原按钮仍由原控制器执行。 |
| 角色外观选择、配色设计 | entityPresentation、entityThemeOptions 与 renderEntityPresentationOptions | 使用现成角色详情入口；不能让“摘要尚未实现某功能”成为删掉它的理由。 |
| 主题色组与用户自定义主题 | colorSystem.ownedGroups、activeTheme、userThemeService.capability；旧名单下方主题按钮 | 保留可操作的统一入口，沿原 data-activate-group / data-activate-custom-theme / data-open-user-theme 动作及正式权限。不另做配色管理器。 |
| 全局招募、图鉴、历史、背包、设置 | 现有 HUD、图鉴/记录和设施服务 | 不迁移目标页。维持原可达路径及 Next 偏好，不在通讯录内复制。 |

## 图片、颜色与固定组件

- 只有 owned 且玩家已获披露的 Variant 才可进入名单/摘要。先看 `characterFacts` 的头像色彩装备/默认 colorGroup，有有效组合时沿现有 `renderAvatarSvg`；次选角色声明 `variant.avatar` 对应的正式 Pic（`game.pics.urlOf`），最后使用姓名安全首字作为符号。角色声明没有独立 portrait 字段，不能编造“角色立绘”。
- 头像需要异步资源时，使用当前 Play 的 `NextImageReadiness` 和 Pic 订阅；扩展已有 area/spot 的 visual owner、stack/resource kind 增加 variant 即可。每个头像用途一份稳定 part（左栏与右栏不同），同 Pic 仍由已有 URL 加载复用。Variant 换人、失效或解除披露均撤销旧部位，前一个头像迟到不能覆盖新 owner。
- 当前 NextThemeSession.raw 已在 contacts 读取 conversationVariantId 作为 characterId，ColorSystem.selectThemeInput 决定整体主题根；保持该正式逻辑。局部摘要和头像如确需实体配色，`resolveNextLocalScheme` 复用角色有效 presentation.theme、variant.theme、colorGroupId（遵循已选配色结果），仅在许可的宿主内覆盖相对场景变量。无需新增作者 Schema。
- 原型只借鉴通讯录主图的柔和粉色/邮封图案、角上返回按钮、名单布局与右栏信息层次。不复制其固定人数、在线状态、特定人物、故事推进及 fromSocial 状态机。主图本体不带多余点击动作，整个列表面板维持正式 Next 的圆角与阴影。

## 导航、保留及必须修的几处问题

1. registry 令 contacts 与既有 Area Play 使用同一 implementation，明确检查 route/workspace/支持的会话条件；不删除所有守卫。NextPlayScene 增加 contacts mode 和选中 Variant 身份，actual chatOwner 保持独立。左、中、右外壳与 HUD 不拆。进入/退出通讯录可共用 0806 动效；换学生只做必要局部变更，实时消息/等级/未读不重播整场动效。
2. `openContactsWorkspace` 当前记录 WorkspaceLocation，但该类型没有设施焦点；`disposeWorkspace` 恢复 contacts 后又重新写死其返回 game 路由。补足最小 UI 返回信息，让区域→设施→通讯录→角色工具→通讯录→原设施成立。已有 Area 的返回路由和右栏标签也要保留；如果地点、可见性或世界轮次已失效，恢复当前实际可用的区域/聊天，而不是旧对象。仍是单层导航加明确通讯录来源，不建立通用历史栈。
3. `projectMountedNextPage` 的 newChat 与 scroll capture/release 目前只认 chat mode，必须让 contacts 的真实 Flow 同样可保留锚点及正确挂载。ScrollManager 已按 flow-scroll-instance 与 flowStreamKey 保存每个独立流：不要在 Next 换学生时沿旧 handler 强制 forceToBottom。尾部跟随/历史阅读继续沿 FlowScroll。
4. 新旧 owner 切换时，重建必要中栏正文、重新绑定真实命令；未变化的左栏名单行、外壳继续保留。现 Controller.refreshChatPanel 已按 pane.dataset.chatOwner 同步并投影自己的历史/gate，不需另办 Story 刷新管道；所属 surface token 必须随身份改变，旧按钮、旧回执不能误作用。
5. 用户手动切换、退出在运行的强阻塞或待选择情况下须沿正式 foreground gate 显示原因，避免用短 Hover 代替关键阻塞信息；系统 StoryContextMoved/StoryTriggered 合法路由不可因 UI-only 门控被拒绝。当前 Legacy 路由没有完整手动门控，不能无条件复制造成冲突。
6. 打开角色工具后继续用原 Controller，退出先核对 owned/披露、会话和真实地点，再恢复通讯录；个人数据/主题更新要局部刷新适当行与摘要。Controller 的角色升级既有 refreshCultivation 与 refreshCharacterColumns 目前只认识 Legacy 列，需加 Next 的局部投影入口，不增加角色业务计算。

## 施工和验证路线

- **0816**：明确 registry/scene 身份、区域及通讯录的最小回退信息，接通真实入口及同一挂载，不损坏 0804～0814 的区域语境。
- **0817～0819**：在新 contacts 片段（建议 src/ui/components/character/next-contacts-page.ts）中实现真实名单、实际会话与右栏摘要；共用 src/ui/workspace/next-area-refresh.ts 的现有生命周期、主题和图片就绪。只在必要处扩展 controller-actions-contacts.ts、controller.ts、workspace-router.ts、next-play-scene.ts、next-visual-layers.ts、game-page-theme.ts。
- **0820**：新增/调整 Next contacts 针对性集成测试，参考 `tests/ui/controller/controller-tab-linkage.test.ts`（原入口）、`tests/ui/workspace/content-columns.test.ts`（owner 点击与独立锚点）、`next-play-scene.test.ts`（身份）。用实际 GameInstance 获得学生的合法途径构造 A/B；测试只选人不重复推送、owner/token、名字相同但 Variant 不同、无名单/无图、强阻塞、旧回执、角色工具回来恢复 AreaHero 设施；原 Legacy 测试继续保留。
- 真实 /game：普通聊天与设施详情分别进通讯录；先空态截图、选真实 A、切 B、回 A（不同历史位置）、看右摘要、角色工具往返、返回原设施并继续购买/Click。必要时在测试专用作者包合法增加两位已获 Variant、私聊就绪故事及可见 Pic，不污染默认内容。检查点击推进只一次，左栏徽标和实际 ready 数符合，不从浏览列表伪造已读，截图中无旧名/旧图。做一次减少动效和实际区域退出。记录现有未迁移目标页与无法真实验证的路径。
- 本附文仅是源码审计及实施路线。尚无此批运行实证；不把上述目标当作已完成。验证结果和真实截图将写入 0820。
