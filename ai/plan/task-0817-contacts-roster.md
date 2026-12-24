# Task 0817 · 完成通讯录主图、联系人列表与未读提示

状态：待验收

## 1. 任务目标与范围

完成左栏通讯录主图与真实名单，能找到学生、识别未读并直接进入。

## 2. 当前实现

对照 renderContactsTab、renderContactRow、lastPreview、UnreadResolver 及原型 renderSocialHero。查现有头像、学生 Variant、筛选排序、锁定和未收录逻辑。

## 3. 目标设计

主图与下方列表拼成一个面板，柔和粉色用于通讯录身份，角钮返回区域。列表突出头像、姓名、真实末条预览、未读和当前项；信息不足有自然降级。保留正式筛选与排序能力，长信息通过点选进入中右栏。

## 4. 施工方案

使用稳定 Variant 身份和已有图片就绪服务。增量更新头像、预览和未读，滚动中名单变化保留锚点；消息到达不自动打开学生或抢焦点。处理同名、长名、缺头像、无消息和筛选无结果。

## 5. 依赖与施工边界

接续 0816。不得为贴近原型虚构在线状态或人数。

## 6. 验收标准

名单与正式查询相符，未读徽标变化不重挂整栏。点击头像、姓名与行进入同一联系人一次；锁定和空态不会泄漏或留下失效目标。

## 7. 工作项

- [x] 完成左栏通讯录主图与真实名单，能找到学生、识别未读并直接进入。
- [x] 核对第 6 节的可观察结果，记录证据及未覆盖情况。

## 8. 施工记录

- 新 next-contacts-page.ts 的柔和粉色 hero 及明确返回按钮与左名单在同一圆角面板内。使用 contactGroups、characterFacts 的真实已获得/披露过滤与 Variant ID。未读徽标直接显示 readyStepCount（待交流/待送达），实际最后可读文本来自原流，未指定在线、人数及虚构学生。
- 同名不同 Variant 用不同稳定 key。按学校/名单行同步变化，保留未改按钮及滚动；已有 SVG 装备/default group 优先、实际 Variant avatar Pic 使用既有 NextImageReadiness，缺/失败降级首字。两个位置复用相同 URL 原解码，不写入新资源加载器。主题色组和用户主题入口抽取为 contacts.ts 的 renderContactThemes，原 Legacy 与 Next 共用原权限判断、命令。
- 实际 Chrome 正式联络点获得白子、星野、芹香，名单实际出现真实三人，白子 badge=1 与 actual ready=1 一致。选择后 badge 变为0，姓名高亮，其他角色不重挂；截图 game-contacts-*-03-roster.png、-04-shiroko.png。
