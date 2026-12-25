# 0963–0967 · 导航确认验证

开工 3e88efb7，产品基线 b037535d。0963 红测：实际 Next Area 挂载下强制拒绝五个入口，修前均见后续状态写入（首轮 spy 工具自身不支持不可变命令端口，已改领域服务 spy 重跑）。修后通过；真实 Story 草稿缺失 ID 校验保存失败同样拒绝。

## 对照行为

- 实际 Story 文档派发目标准备/绑定异常：未调用 didLeave，保留原 ID、草稿、可用工作台；部分候选绑定释放一次；重试成功后 didLeave 一次。
- AreaMap → 背包准备失败：原 SVG、观察会话及 mounted surface token 不变；重试才关闭观察一次。
- 选择器目标准备/绑定失败：不接纳目标，恢复 game，保留 Next 偏好；下次可进入。
- 直接 B→C 仅最终联系人激活一次；在原生涟漪回调前切到 records 不激活旧联系人，旧回调不得夺取新页。
- 商店实际购买后注入投影失败：正式回执唯一，清空已结算篮，旧点击不扣第二次；重投影可读实际回执。

## 重跑命令

```sh
npm test -- tests/ui/workspace/next-area-page-integration.test.ts tests/ui/workspace/next-game-page-handoff.test.ts tests/ui/workspace/next-shop-integration.test.ts tests/ui/workspace/next-story-input-ownership.test.ts tests/ui/workspace/next-gacha-integration.test.ts tests/ui/workspace/next-contacts-page-integration.test.ts tests/ui/workspace/next-inventory-integration.test.ts tests/engineering-modularization/workbench-registration.test.ts tests/ui/theme/editor-theme-memory.test.ts
npx tsc --noEmit
npm run check:architecture
npm run task -- check
```

9 套 55/55；后续复跑增加了购买投影 spy 实际被调用断言。真实浏览器与全仓测试留给最终 0999，更多旧路由直接写点和分层返回 0968～0972 继续收敛。本组主要解决候选提交与失败恢复，不声称整体控制器已收缩。

