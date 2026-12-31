# 作者文件与工作台测试收尾

承接 [[ai/initiatives/author-command-consistency/delivery|1357 交付]]，基线 0c8c4cbc。现有作者服务不因测试入口失效而重构。目标是让已退役接口在编译期暴露，让存储、工作台及历史契约的验证可独立定位。

## 范围与顺序

- [[ai/plan/task-1358-author-test-closure|1358 盘点原生存储测试职责与失效调用]]
- [[ai/plan/task-1359-author-test-closure|1359 迁移工作台恢复、采用与包管理场景]]
- [[ai/plan/task-1360-author-test-closure|1360 分离现行作者文件验证与历史库测试]]
- [[ai/plan/task-1361-author-test-closure|1361 复验原生场景并重建全仓基线]]

按编号串行，沿用一份场景对照表。记录旧断言、受保护的用户行为、现行入口、替代测试、依赖的存储模式及结果。历史测试只使用测试自建资料。保留跨重载的真实事务和失败恢复；不得将所有场景碎片化成只看模拟返回值的测试。

## 交付边界

仅针对 tests/engineering-modularization/author-pack-indexeddb.test.ts 及必要的测试支持文件。若发现产品缺陷，先提交可复现反例并单列，不放松来源限制或回滚退役。不要引入第二套浏览器自动化框架，不改个人数据、Afterclass 或产品数据库版本。不得以放宽超时、删除有效断言、隐藏条件失败获得通过。

1361 交付后停止。[[ai/initiatives/neo-component-composition/README|组件组合]] 与 [[ai/initiatives/editor-structure-health/README|长期治理]] 仍暂缓。
