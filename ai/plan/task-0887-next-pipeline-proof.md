# Task 0887 · 清退旧路径并验证跨页管线

状态：待处理

## 1. 任务目标与范围

清退已被替代的管理路径并验证统一宿主能够独立承载页面。

## 2. 当前实现

0879 的基线及 0880–0886 施工记录是核查入口。重点复查 controller/controller.ts、controller/controller-panels.ts、workspace/game-page-renderers.ts、next-region-patch.ts、navigation/selector-page.ts 及对应测试。

## 3. 目标设计

列出每项原职责、当前唯一入口、删除的分支与保留的专用行为。对已无生产消费者的兼容包装、重复缓存和重复绑定直接清理。对玩法价值不明的页面或分支只转交 0888。保留明确的故障恢复入口。

## 4. 施工方案

从新增测试页反向检查是否还要改宿主。交叉运行原生过渡开关、主题换色与图片替换、快速反向导航、挂载失败、重复切入、晚到回执、同名不同局。追踪资源订阅、监听、Portal、动画及滚动观察的释放。对比基线，不用仅搜字符串的测试替代行为验证。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-pipeline-consolidation/README]]。接续 0886。通过 npm test 复跑 tests/ui/workspace/next-、tests/ui/workspace/game-page-renderers、tests/ui/theme/next-、tests/ui/controller/next-、tests/engineering-modularization/next-、tests/engineering-modularization/records-update-wave 和选择页相关用例。按最新目录补实际受影响项，不把历史 194 当成固定数量。

## 6. 验收标准

在 /game 走游玩 → 业务页 → 设置 → 返回、星图 → 概览 → 取消、羁绊换景与重读。连续往返无重复命令或逐次增加的活动绑定。留下基线与实测结果、失败原因、保留特例和负责人可复查路径。基线失败已修复或有可复现的新解释。

## 7. 工作项

- [ ] 清退已迁完的旧管理入口
- [ ] 跑跨页、过渡与释放回归
- [ ] 交付治理前后对照和保留特例

## 8. 施工记录

待施工。
