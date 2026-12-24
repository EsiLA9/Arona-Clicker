# Task 0885 · 收拢滚动记录与页面位置恢复

状态：待处理

## 1. 任务目标与范围

把列表、详情与栏位位置恢复收拢到共用工具，保留页面自定的语义身份。

## 2. 当前实现

controller/controller.ts 的 nextInventoryScroll、nextPlayResume 与系统服务来源均保存位置。workspace/next-play-scene.ts 和 next-region-patch.ts 有捕获恢复逻辑，components/story/next-story-workspace.ts、components/shared/next-records-page.ts 使用各自的 WeakMap。数据包 replacePart 另做局部保留。

## 3. 目标设计

由页面声明哪些区域可恢复、按哪个对象或筛选条件区分。共用实现捕获、恢复、失效和必要清理。明确同页局部替换、场景切换、离开后返回三种情况由谁恢复。只在内容有足够高度时应用，不能覆盖用户刚完成的主动滚动。

## 4. 施工方案

先迁背包和记录，再迁故事、数据包、设置与 Play 普通栏位。键按实际需要包括运行归属、来源、栏目、分类或对象，避免把短时修订当成新页面。清理旧 Map 中纯位置职责和 Controller 的背包字段。筛选、折叠、选中归页面。对相同 key 的两处写入只留一个负责者。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-pipeline-consolidation/README]]。接续 0884。聊天的跟尾、历史锚点、地图相机和编辑器滚动仍用原专用机制。不得将所有位置长期存入全局持久表，避免跨世界线或同名目标复用。

## 6. 验收标准

长列表从中段进入子页再返回。核对背包换物品、记录换分类、同故事多目录、数据包换选中、Play 切区域。延迟图片和局部更新不回顶，换存档后不带旧位置。跑 next-area-page-integration、next-records-browser-state 和 next-story-workspace-directory。

## 7. 工作项

- [ ] 定义位置身份和恢复时机
- [ ] 迁移普通栏位并收回专用缓存
- [ ] 验证异步布局、主动滚动与跨局隔离

## 8. 施工记录

待施工。
