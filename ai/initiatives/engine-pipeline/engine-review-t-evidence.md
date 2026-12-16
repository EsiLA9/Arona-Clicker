# 0559–0576 复审修订 · 区域与剧情交接

## T1 区域移动

源树 `c2a105e2`；使用仓库原始 AreaMap Demo 清单、JSON、产品解析器及 `GameInstance`。同一用例在修前抛出 `EffectBatchFault: StoryStartNotPrepared`，并且已经对外发出 `areaEntered`。测试并非本地评审的原件。

本修订让玩家入口返回 `TravelOutcome`。普通前往与 Story 特许移动分别从各自入口开启同一命令提交。只有经本实例确认为当前活跃的显式准备上下文可以将位移加入已有父操作；此时只返回暂拟决定，成功回执取自其父命令提交之后。先由工作态计算到达、首次资格、设施与规则，再安装本笔业务及 Story owner 数据；表现清理与移动提示在提交后，拒绝不发布。选择框与侧栏只在已提交后给出移动成功；无法判断安装结果时写入隔离。

回归入口：`npm test -- tests/engineering-modularization/area-travel-commit.test.ts tests/ui/workspace/content-columns.test.ts --maxWorkers=1`。独立夹具覆盖真实首次到 b、队列存在才报到达、强制末段规则失败后快照相同和重试、隔离的互锁数据、真实局部安装故障、观察者失败只留警告。T2 待补真实 v4 冷启和来源/调度故障；T3 待补 Init 世界交接与被动池的完整验证。
