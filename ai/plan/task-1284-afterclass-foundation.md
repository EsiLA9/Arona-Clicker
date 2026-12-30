# Task 1284 · 链接四层声明与静态索引

状态：待验收

## 1. 任务目标与范围

R01-04，归属 [[ai/initiatives/afterclass-foundation/README|R01 领域、视角与数据装配]]。让老师驻留夏莱，领域内移动只改变现场。复用 World 的世界线隔离。

## 2. 当前实现与接入点

engine.ts 的 places 为广播室和校门口，main.ts 组装页面并保存 Game。对照 play.test.ts、daylight.test.ts。 文件路径相对 prototypes/afterclass。开工时核对前序实际交付。

## 3. 目标设计与施工

按 Profile 解引用拓扑、附着、规则与根池。按源节点、地点和池建局部索引。校验同域重复 ID、缺引用、非法权重和池递归，用完整引用路径报告错误。

## 4. 依赖与边界

前置：1283。遵循[[ai/initiatives/afterclass-foundation/roaming|漫游共同裁定]]。产品改动仅限 Afterclass，保留并行修改。老师固定为视角，虚拟移动不改变正式 Area。

## 5. 验收标准

拓扑自环和共享同一子池的菱形引用通过，池自环、间接环和悬空 Entry 被拒。坏配置不替换有效配置。

## 6. 工作项

- [x] 链接四层声明与静态索引，核对实际消费者
- [x] 按上述场景留存可复验证据，列明未覆盖项

## 7. 施工记录

roaming-catalog.ts 在使用前按活动、附着、地点、根池和入口编译；拒绝坏引用、无效权重、重复 ID、递归池。菱形复用可通过，测试不会替换有效配置。
