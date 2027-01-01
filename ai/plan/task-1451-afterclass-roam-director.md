# Task 1451 · 从回忆提取待兑现机会

状态：待验收

P05 · [[ai/initiatives/afterclass-roam-director/README|P05–P07 后续机会、奇迹与物品回收]] · 前置 P01、P04。仅限 prototypes/afterclass。

## 交付与迁移

普通与灯市池目前复制全部 later 入口，再重复查询最早线索。移除批量注入，保留已有 later 剧情、三拍节奏和历史展示。独立保存未兑现机会，来源用事件序号及可选物品实例区分，同一来源同一用途幂等。

## 算法与边界

按地点、必要标签或对象建立可重建索引。每个决策合并候选、去重、复核条件一次，按最早可用及来源序号稳定排序。首版用单个动态候选保留旧权重和原适用池范围，下一步交导演调度。绑定锁定来源，成功提交才兑现，取消释放。旧档仅从尚存的未解决记录迁入一次，历史裁剪不删除未结机会。

## 施工入口

roaming-memories.ts recordMemory / followUpSource、roaming-catalog.ts addFollowUps、roaming-events.ts targets / bind、roaming-memories.test.ts。

## 验收

同地点、组合标签、同次访问排除、每访至多一次、固定锚点和灯市分别验证。超过 64 条回忆仍可回收，刷新不重复迁入，已有进行中 followFrom 能续接。池成员数不随线索种类相乘，记录单次候选复核次数。

通过 npm test -- --config prototypes/afterclass/vitest.config.ts 验证相关回归。保留可复现输入、预期和实际结果。

## 负责人补充裁定

机会和当次访问兑现标记独立于裁剪历史。退出/失效不得遗留预留。

## 施工记录

4bc8523d：机会保存独立于 64 条近期历史；明确同场所/Tag 范围，旧存档一次补录；每访问至多兑现一次。5000 无关项加 1 合法项，复核计数 1；固定日常继续隔离。

固定产品修订 `0f04c655` 已全量复验；等待负责人手工验收。综合实机覆盖与未逐项验证范围见 [[ai/initiatives/afterclass-roam-world/delivery-review]]。
