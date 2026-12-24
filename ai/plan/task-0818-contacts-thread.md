# Task 0818 · 复用经典流接通私人会话与阅读状态

状态：待验收

## 1. 任务目标与范围

让真实私人消息、回复与剧情推进在 Next 中栏工作，并保持现有经典流。

## 2. 当前实现

核对 contacts.ts 的 renderConversationColumnHeader、renderConversationBody、renderConversationFlow，以及 Controller 现有会话激活、storyGate、sendGate、历史与发送动作。

## 3. 目标设计

会话 ID 和活动所有者来自正式状态。未选人不渲染旧内容。按会话保存消息锚点，处于尾部时跟进新消息，翻阅旧内容时避免突跳。按原规则处理未读、待推进、发送、选择和禁用原因。

## 4. 施工方案

沿用现有流、回复和发送服务，接入局部刷新。A→B→A 时旧回调仍归原会话，不能误发或清错未读；切换前后门控保持。验证离开后返回区域的经典流与单 Click。

## 5. 依赖与施工边界

依赖 0816、0817。不要重写 ChatStream、Click 或剧情引擎。回放等未支持语境显式回退。

## 6. 验收标准

验证两位学生交替、未读变化、历史滚动、真实回复或选择、剧情阻止切换和退回区域。一次点击只提交一次，旧头像、正文和按钮不与新目标混用。

## 7. 工作项

- [x] 让真实私人消息、回复与剧情推进在 Next 中栏工作，并保持现有经典流。
- [x] 核对第 6 节的可观察结果，记录证据及未覆盖情况。

## 8. 施工记录

- 中栏直接渲染原 renderConversationBody，保留实际 data-chat-owner、flowStreamKey、唯一 Send 与原有 storyGate、sendGate、openingBanner、真实 token/owner。正式 channel 变化按身份换正文，避免同 owner 的新 channel 仍持有旧按钮。聊天更新继续由 Controller.refreshChatPanel 和原 ChatStream 完成，旧发送按钮脱离时不能误作用于新学生。
- 玩家选择以实际 Variant 和 current workspace 判断，先同步工作区及 PanelState 的选中/owner 再激活 StorySpace，只在进入不同实际 owner 时使用原 pushReadyTop。已经选中且会话相同为 no-op，不强制滚底。阻塞、确认、待选择时沿原 foreground 判定，常驻提示并禁用转场；系统剧情上下文跳转不套 UI-only 阻塞。FlowScroll 原流身份和阅读位置仍有效。
- 集成测试实际 GameInstance 两学生切换、稳定名单、旧按钮脱离、重复选人不再激活、真回放 Legacy、正式匹配 channel Next、未选空态和待确认阻塞均通过。Chrome 在实际获得白子后从待送达1进入真实 advance/typing 会话，非模拟消息。最终实际推进与切学生见 0820。
