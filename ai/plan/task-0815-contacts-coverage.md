# Task 0815 · 核对通讯录、会话所有者与跨页入口

状态：待验收

## 1. 任务目标与范围

查清联系人进入、私聊激活、阅读和返回的真实语义，列出首版必须覆盖的路径。

## 2. 当前实现

读 src/ui/components/character/contacts-workspace.ts、contacts.ts 的 renderContactsTab、renderConversationBody、renderCharacterPanel；controller.ts 的 openContactsWorkspace、会话切换与 StorySpace 激活；controller-actions-contacts.ts 和现有角色跳转。

## 3. 目标设计

分别记录 route、workspace、selectedVariantId、conversationVariantId、聊天历史、待推进与未读的来源和写入时机。列出列表和侧栏现有动作及 Next 去向，区分正常私聊、角色预览、回放与剧情门控。

## 4. 施工方案

用真实入口走未选、指定学生、换人、返回区域、经角色工具回来。对照 tests/ui/controller/controller-tab-linkage.test.ts 与 tests/ui/workspace/content-columns.test.ts，补关键行为基线。

## 5. 依赖与施工边界

接续 0814。参考当前 Afterclass 通讯录体验，不照搬状态机。

## 6. 验收标准

给出入口与恢复表、不能丢失的正式功能和明确回退范围。证明浏览列表、只选人、真正阅读和推进剧情分别产生什么效果。

## 7. 工作项

- [x] 查清联系人进入、私聊激活、阅读和返回的真实语义，列出首版必须覆盖的路径。
- [x] 核对第 6 节的可观察结果，记录证据及未覆盖情况。

## 8. 施工记录

- 源码审计详见 [[ai/initiatives/next-contacts/coverage|coverage.md]]，逐项区分真实 Variant、选择、实际 owner、就绪队列、经典 Flow、正式私聊 channel 和真正回放。现状无用户手动筛选控件，继承学校/稀有度排序；未新增通用目录框架。
- Chrome 实际 /game 的空通讯录（尚未获得学生）及免费「阿比多斯联络点」领取三位学生后名单均通过。白子实际待送达队列 1→0，非渲染改变已读。首次与二次实证中的截图片段记录在 .test-artifacts/game-contacts-*；最终连续路径见 0820。
