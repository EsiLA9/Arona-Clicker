# Task 1025 · 删除旧执行链与多余 UI

状态：待验收

## 1. 任务目标与范围

有序播放实际结果，清退旧执行链并验证唯一正式入口。 本项交付「删除旧执行链与多余 UI」，属于 [[ai/initiatives/afterclass-playback/README|1023–1027]]。

## 2. 当前实现

src/arona-clicker/services/operation、services/map 与 src/ui/pages/gameplay-b.ts、operation-actions.ts 是旧消费者核对起点。 原型对照 prototypes/afterclass/view-topology.ts、card-expansion.test.ts。这里列的是立项基线，旧入口退役后沿新消费者验证。

## 3. 目标设计

按 1003 清单清退 Operation 独立执行、投影、命令、工作区、草稿及专用编辑工具，清退 MapRun 多阶段、Shop、路线条件、老师牌与附加目标等旧分支。

## 4. 施工方案

由消费者向内移除注册、导出、样式、开发台和专用 Schema，按仓库流程再生成。共享工具只移除玩法专用接线。将仍有效的断言迁到新链，记录纯退役用例去向，保留共用回归。

## 5. 依赖与施工边界

默认接 1024。依赖与可独立项见 [[ai/initiatives/afterclass-stage/night-run|夜跑总控]]。按 [[ai/initiatives/afterclass-stage/design|精简版契约]] 施工。旧路径只供核对或退出，不补齐旧能力。

## 6. 验收标准

给出前后引用与注册清单。仅存有理由的读档识别或共享依赖。改指、换牌与普通 tick 不整页重绘，十轮无泄漏。AreaMap、日常商店、剧情和编辑器可用。

## 7. 工作项

- [x] 核对第二节的真实消费者与影响范围。
- [x] 由消费者向内移除注册、导出、样式、开发台和专用 Schema，按仓库流程再生成。共享工具只移除玩法专用接线。将仍有效的断言迁到新链，记录纯退役用例去向，保留共用回归。
- [ ] 给出前后引用与注册清单。仅存有理由的读档识别或共享依赖。改指、换牌与普通 tick 不整页重绘，十轮无泄漏。AreaMap、日常商店、剧情和编辑器可用。

## 8. 施工记录

退役项、保留下来的普通服务与旧测试去向见 [[ai/initiatives/afterclass-playback/retirement|退役台账]]。普通商店、账户背包、AreaMap、Story 等在正式内容上单独复核；没有为旧 AG-1/Operation 保留执行入口。
