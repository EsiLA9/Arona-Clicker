# Task 0982 · 迁移通讯录、角色详情与选人

状态：待验收

## 1. 任务目标与范围

将学生选择、会话归属和角色详情入口分开。

## 2. 当前实现

controller/controller-actions-contacts.ts 与 controller/controller.ts 的 openContactsWorkspace、selectContactsVariant、openCharacterWorkspace 分别修改多个字段。

## 3. 目标设计

通讯录管理列表与当前查看对象，角色页管理详情，故事会话拥有对话目标。跨页由目标参数和返回来源衔接。

## 4. 施工方案

核查 selectedVariantId 与 conversationVariantId 不同的合法情况，迁移激活和定向刷新。保留该差异，删除顶层选人写入。

沿 selectContactsVariant 的二次写入与 openContactsWorkspace 的返回值追到最终调用者。拒绝或候选取消时不继续选人，已有通讯录内单纯换焦点不创建外层页面。

## 5. 依赖与施工边界

顺序接续 0981，以实际消费的成果为前置。遵循 [[ai/initiatives/game-page-ownership/README|本组设计]] 与 [[ai/initiatives/navigation-commit/runbook|连续施工总纲]]。先做背包和商店两种不同复杂度的切片，再决定真正共用的部分。每完成一页，删除 Controller 对其字段、控件、绑定器和刷新细节的了解。小页面可以单文件。不得引入可索取任意服务的上下文。

## 6. 验收标准

next-contacts-page-integration 和 targeted-refresh 覆盖快速选人、进详情、换角色、返回原对话。拒绝进入时不激活任何新会话。

## 7. 工作项

- [x] 从实际消费者核对上述入口、状态归属和对应测试。
- [x] 将学生选择、会话归属和角色详情入口分开，核查实际接线及旧路径去向。
- [x] 执行第六节对照，记录结果、差异和未验项。

## 8. 施工记录

ContactsPageOwner 持有选择、对话、访问和失效检查；CharacterPageOwner 管独立详情、成长表与目标区域更新。选择后真正就绪演出在挂载确认后触发，避免旧 Legacy 路径重复激活；用户入口可通过新所有者调用。4套34/35 初跑唯一旧 spy 接线失效，迁到实际 select 后4/4；与 Story 组合回归 5套56/56。 组末汇总验证。
