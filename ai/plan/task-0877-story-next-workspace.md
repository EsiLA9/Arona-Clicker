# Task 0877 · 故事工作区、重读与原路返回

状态：待验收

## 1. 任务目标与范围

补齐独立 story 路由及完整的重读出入流程。

## 2. 当前实现

components/story/story-workspace.ts 已有 navPath、directoryEntryId、selectedEntryId、overview、playing 和 archive。controller/controller.ts 的 openStoryWorkspace 建立来源。controller-events.ts 在真正重读完成时打开故事概览。

## 3. 目标设计

左栏显示故事目录层级，中栏展示所选目录内容或沿用已有会话流，右栏显示条目详情、可用动作和条件。目录条目与实际播放 Entry 分开。重读场景沿用前两类页面，结束后定位原目录与条目。

## 4. 施工方案

为 story 注册正式 Next 渲染、刷新与销毁。复用 getStoryDirectory 和现有资格判断。进入前保留来源及各栏位置，处理子目录、返回、档案分支、重读取消、启动失败、自然结束及已完成会话释放。若档案只有占位，则收起空动作并保证旧路由可返回，不虚构记录。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-story-presentation/README]]。接续 0876。与 next-records 的只读收集区分。尊重正式独立演出与真正重读各自的结束规则，不把所有结束都送到目录。不能把同一条目在不同目录的来源合并。

## 6. 验收标准

从二级目录发起重读，经学生和区域回到原条目，再退回来源。验证不可重读、取消、完成、离开重进和目录内容失效。无重复历史、残留遮罩、空白页或 Legacy 中转。

## 7. 工作项

- [x] 补齐独立 story 路由及完整的重读出入流程。
- [x] 从二级目录发起重读，经学生和区域回到原条目，再退回来源。验证不可重读、取消、完成、离开重进和目录内容失效。无重复历史、残留遮罩、空白页或 Legacy 中转。

## 8. 施工记录

正式注册 story 路由的 Next 三栏工作区（next-story-workspace.ts / next-story-workspace.css）。左侧保留真实目录层级与上级路径，中栏展示实际公开目录与条目或当前精确通道的既有对话流，右侧沿原只读 entryDetails 投影及 getStoryReplayStatus 展示详情和具备资格的重读动作；目录位置与 Entry 采用不同身份，目录确认不借用主聊天输入，缺失通道进入不可操作的安全画面。档案保持现有占位，明确未提供独立记录，不虚构入口。以真实 returnContext 和目录路径区分滚动，结合既有来源恢复。真实 UIController 定向回归2/2：两级目录、档案返回、取消确认、不可重读、已选行、分类往返123px；真实重读成功经 Area 演出自然回原行，恢复75px，正式 storyLog 条数不变，离开回原 Next 入口且无残留发送按钮。类型检查通过。证据 .test-artifacts/next-story-workspace-tests.log/.json；跨学生场景、失败与浏览器图像由 0878 联合验证。

后续真实 Chrome 完成 Base 的白子故事重读原条目返回（game-story-final.json、game-story-final-10-reread-result.png），原有两个正式 UIController 用例再次2/2通过（story-next-0877-final.log）。跨学生正式回读合法声明再通过1/1（next-story-cross-owner-proof.log），实际三栏可持续使用并原路返回。
