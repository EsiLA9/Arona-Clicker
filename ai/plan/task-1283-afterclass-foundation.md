# Task 1283 · 定义世界、会话与老师视角

状态：待验收

## 1. 任务目标与范围

R01-03，归属 [[ai/initiatives/afterclass-foundation/README|R01 领域、视角与数据装配]]。让老师驻留夏莱，领域内移动只改变现场。复用 World 的世界线隔离。

## 2. 当前实现与接入点

engine.ts 的 places 为广播室和校门口，main.ts 组装页面并保存 Game。对照 play.test.ts、daylight.test.ts。 文件路径相对 prototypes/afterclass。开工时核对前序实际交付。

## 3. 目标设计与施工

每条世界线持有固定老师引用、独立携带集合和历史。会话只持有锚点、配置引用、节点、现场、池栈、同行与待执行行为。导出可序列化样例，声明和索引留在档外。

## 4. 依赖与边界

前置：1282。遵循[[ai/initiatives/afterclass-foundation/roaming|漫游共同裁定]]。产品改动仅限 Afterclass，保留并行修改。老师固定为视角，虚拟移动不改变正式 Area。

## 5. 验收标准

空队也能解析老师。换学生资料、切地图预览和加入学生都不改视角。两条线不存在共享可变数组。

## 6. 工作项

- [x] 定义世界、会话与老师视角，核对实际消费者
- [x] 按上述场景留存可复验证据，列明未覆盖项

## 7. 施工记录

world.roam 属于单世界线，session/scene/action 分管老师锚点、场所和行为；现有消息继续归 World。roaming.test 的切线、空队、改查看学生、真正离区均通过。
