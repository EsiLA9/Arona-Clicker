# Task 0820 · 验收通讯录连续切换与跨工具恢复

状态：待验收

## 1. 任务目标与范围

开放通讯录正式入口，交付二期可手工验收的连续游戏流程。

## 2. 当前实现

复用 0815 行为表、现有场景和页面交接测试，核对脚本中原先断言 contacts 必走 Legacy 的位置。

## 3. 目标设计

将已覆盖路径交给 Next。旧回退测试改用真实未迁移目标，保留原偏好、返回及行为保障。列出尚未迁移的独立页面和精修项。

## 4. 施工方案

浏览器从区域与设施分别进入，切联系人、阅读、操作、经角色页面返回，再回区域继续购买或 Click。检查快速中断、关闭动效、换色和世界线退出。自动化补无联系人、同名 Variant、旧回调与未读边界。

## 5. 依赖与施工边界

依赖 0819。对照 Afterclass 只审三栏关系、可读性和基本风格，优先修复可玩性与交互阻断。

## 6. 验收标准

提供通讯录空态或无选择、选人会话、右栏、跨页恢复及回到原区域的证据。实际业务信息无需长悬停；已支持的私聊路径不再整页退 Legacy。

## 7. 工作项

- [x] 开放通讯录正式入口，交付二期可手工验收的连续游戏流程。
- [x] 核对第 6 节的可观察结果，记录证据及未覆盖情况。

## 8. 施工记录

- 已打开正式 Next contacts 主路径，实际 CharacterWorkspace 角色资料/培养/装备等独立目标仍使用 Legacy、Next 偏好不变，真正回放及不能匹配真实私聊 owner 的孤立剧情仍走旧路径。普通消息、玩家响应、队列和真实发送完全沿既有 Story/Click/Flow，不改数据包内容、游戏业务及 prototypes/afterclass。
- TypeScript 通过；首轮针对 4 套 13/13（新增 contacts 集成、Area 集成、Scene、registry），最终 5 套 31/31（contacts 集成、Scene/channel、Variant visual、原 Legacy tab linkage、content-columns）。Task/Initiative 索引检查通过。真实 Chrome159.0.8154.113（1418×902，DPR=1）通过实际 /game 操作，无注入资产、学生或剧情。测试先处理初始正式剧情，再用正常免费设施「阿比多斯联络点」真实获取三位学生。
- 真实浏览器实测：空名单无旧会话/Send；从信用点制造机详情且右栏强化、滚动 100px 进入通讯录，获得学生三位姓名、白子 ready/ui=1，选白子后实际待送达变为0并播放邀请；原经典 Send 真实推进两次，老师收到白子的原文消息，点击真实羁绊卡片出现确认，其他联系人及返回均被禁止、左栏常驻阻塞原因。按原 UX 取消确认（未进入饮料主剧情），再切芹香、回白子，原白子历史不被覆盖、选中和 pane owner 同一 Variant。随后使用右栏角色资料进入 Legacy CharacterWorkspace，原生返回 Next 白子会话仍保持，并从左上恢复原信用点制造机详情、强化及滚动 100px；再从 Area 概览进入/返回，最后回一般聊天，owner=null、paneOwner=""、唯一 Send 1。Area↔通讯录及仍在通讯录换人保留 5 个根/HUD/栏节点；进入独立 Legacy 工具必然退出该挂载，返回状态恢复不宣称原 DOM 存续。未捕获浏览器异常 0。
- 证据：.test-artifacts/game-contacts-final.json/.log，及同前缀 -01-empty.png、-02-area-source.png、-03-roster.png、-04-shiroko.png、-04b-shiroko-gate.png、-05-serika.png、-06-character-tool.png、-07-contact-restored.png、-08-original-area-restored.png。脚本 `node scripts/check-browser-adoption.mjs --game-contacts-proof`，按当前测试入口环境变量指定实际 Chrome，ARONA_CONTACTS_STAGE 使用新标签避免覆盖证据。参见本组 coverage.md。
- 实证边界：Base 白子私聊邀请文本一条，真实确认取消后进入不同联系人，而非勉强把 Area 羁绊剧情也纳入本批；未实测完整羁绊剧情终章、多长私聊滚动、同名数据包实际素材、手机宽度、所有培养动作、Gameplay B、实际跨 Init 退出及全仓回归；这些按既有共享 FlowScroll/identity、owner、正式命令、图片底层与门控专项回归支持。本轮重点是可操作的正式通讯录和原上下文恢复，留负责人手工体验。
