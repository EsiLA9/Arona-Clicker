# Task 1455 · 长期场所身份与渐进式内容变化

状态：待验收

P09 · [[ai/initiatives/afterclass-roam-world/README|P08–P10 场所路线、发展与长程验证]] · 前置 P02、P08。仅限 prototypes/afterclass。

## 交付与迁移

为场所提供可选 persistentKey。按世界线与长期键保存发展数值和事实，随机名称、大小、临时标签及精力只属于本次访问。无键场所不建长期记录。

## 算法与边界

以活动室为例，整理提交加 1，进度 x 限制在 0 至 3，灰尘权重 4−x，学生活动权重 1+x，达到 3 换入社团阶段，修好灯可独立解锁夜间片段。先算阶段再应用局部事实和倍率。仅在下一次入场更新发展相关快照，当前对峙、栈和名称不重建。历史缺字段从零开始。

## 施工入口

roaming.ts 场景快照与完成、roaming-catalog.ts、roaming-events.ts、roaming-scale.test.ts 和 roaming-recovery.test.ts。

## 验收

验证 0/1/2/3 及超限，重放同一次整理只增长一次。大小不同但同键共享，名字相同不同键隔离，无键访问不增长存档。完成三次整理后重访能从真实流看出变化。

通过 npm test -- --config prototypes/afterclass/vitest.config.ts 验证相关回归。保留可复现输入、预期和实际结果。

## 施工记录

4bc8523d：稳定场所键取代随机显示名，发展快照只在重访重算；整理按一次完成提交，第三次后真实重访活动室改名并开放表演。Edge 重载后累计3次整理+1次表演，无重复结算。

固定产品修订 `0f04c655` 已全量复验；等待负责人手工验收。综合实机覆盖与未逐项验证范围见 [[ai/initiatives/afterclass-roam-world/delivery-review]]。
