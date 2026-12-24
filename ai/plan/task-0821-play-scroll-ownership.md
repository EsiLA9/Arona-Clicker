# Task 0821 · 统一 Next 场景滚动归属，保留聊天阅读锚点

状态：待验收

## 1. 任务目标与范围

消除同一个 Play 滚动区域被两套恢复逻辑按不同键写回的风险。保留 5925f809 已实现的初次贴底、阅读锚点与回放频道区分。

## 2. 当前实现

检查 src/ui/interaction/scroll.ts 的 chatKey、nextWorkspaceScrollTargets、captureWorkspace、restoreWorkspace，src/ui/flow/flow-scroll.ts 及 workspace/next-play-scene.ts 的 nextPlayScrollKey。controller.ts 中 commitGamePageMount 先恢复 nextPlayResume，完整挂载稍后又调用 scroll.restoreWorkspace。通用键只含 area 与部位，Play 键还可能有 focusId 或 selectedVariantId。实际覆盖范围需先复现。

## 3. 目标设计

聊天只由 FlowScroll 解释阅读锚点。Play 侧栏与详情使用一份权威键和跨页恢复路径。设施、强化、区域概览、设施详情、联系人列表、学生摘要分别确定身份。区分同名 ID 的世界线会话。优先复用 nextPlayScrollKey 与现有 owner 生命周期。审查通用捕获还有哪些非 Play 消费者，不能一刀切移除。局部更新可以临时保位，但不能在目标身份改变后写回来源位置。

首次未读过的聊天进入最新消息；阅读历史时追加消息、图片变高不强制拉到底。新实体不能继承前一实体的滚动。内容收缩时允许浏览器合法限幅；不要通过长延时反复覆盖玩家主动滚动。

## 4. 施工方案

先构造同一区域、相同部位、不同实体的长内容，给 A 和 B 不同位置。分别走原位切换、角色工具或 Records 完整卸载返回、Legacy 往返，记录实际键、写入顺序和最终可见项。定位冲突后合并或排除重复写入。核对 scene 变更、右栏切换、离开世界线和重新挂载时观察器与缓存释放。

## 5. 依赖与施工边界

先按 0826 记录基线。复用 tests/ui/workspace/content-columns.test.ts、next-play-scene.test.ts、next-contacts-page-integration.test.ts 与 scripts/browser/game-flow-scroll-proof.mjs。范围是会话内恢复，不增加跨浏览器阅读历史。

## 6. 验收标准

A→B→A 及跨工具返回均恢复各自内容；设施与强化列表互不覆盖。真实浏览器验证长流首入、上翻、追加、返回以及一组长侧栏；自动化覆盖同 ID 换会话和异步图片。已有修复不回退。报告是否真实复现了重复写入及最终负责人。

## 7. 工作项

- [x] 记录滚动键、持有者与写入顺序
- [x] 收敛跨页恢复并清理失效状态
- [x] 验证聊天和非聊天区域的独立恢复

## 8. 施工记录

2026-12-24（开工基线 5925f809，负责人要求停在 0822）

- 真实浏览器原始基线固定 Chrome 159、1280×620：正常长聊天上翻 205/457、Records 卸载返回仍为 205，设施列表 210、强化列表 90，原有这些普通路径并未失效。另用真实 GameInstance + UIController 在 happy-dom 中复现两个明确故障：设施和强化分别在 263/175，显式 Legacy→Next 往返时变成 0/0；新一轮世界复用相同 Area/Spot ID 时，通用快照错误地将原轮次 263/175 写给新轮次。
- 唯一 Play 跨场景位置记忆按 nextPlayOwnerKey、Area、部位及必要 Spot/Variant 身份储存。Controller 捕获/恢复同一份键，显式 Legacy 或其他工具退场也留同轮记忆；跨轮次丢弃不匹配快照，销毁清除。移除 ScrollManager 的重复 Next workspace 匹配，保留真实旧栏/旧工作区的既有捕获。区域局部补丁仅在同一场景临时保位，不在场景身份变化后写回来源位置。
- 聊天仍由既有 FlowScroll 管理首次贴底、阅读锚点与正确独立频道；完整挂载时按真实运行寿命清理旧会话状态/观察器。图片增高只在真实处于底部时跟随，用户上翻后不强拉；再主动回底部后继续跟随。未加入跨浏览器阅读位置存档。
- 分离后的 0821/0822 回归真实 Controller 样本：新设施首次0，打印机回137、联络点回263；设施/强化 tab 91/175不串，Legacy 往返恢复263/175，新同 ID 正式轮次位置0/0；通讯录星野133、白子首次0后249，往返独立，角色 Legacy 工具返回仍249、左名单77不变（happy-dom 数值状态）。自动化覆盖同名新轮、日常更新、双流、异步图像观察器、原锚点。5套38/38 通过，TypeScript 通过。
- 证据：.test-artifacts/render-management-0821-before.log、.test-artifacts/render-management-0821-0822-after.log，以及真实浏览器施工前 .test-artifacts/game-render-management-before.json（12张截图）。负责人暂停于涟漪之前，本轮不继续 0823+ 或后续联合浏览器实测；上述 after 数值为自动化实际 Controller 样本，不冒称新产品真实浏览器像素结果。
