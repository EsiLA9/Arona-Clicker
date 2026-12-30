# Task 1281 · 摸清原型状态与接入点

状态：待验收

## 1. 任务目标与范围

R01-01，归属 [[ai/initiatives/afterclass-foundation/README|R01 领域、视角与数据装配]]。让老师驻留夏莱，领域内移动只改变现场。复用 World 的世界线隔离。

## 2. 当前实现与接入点

engine.ts 的 places 为广播室和校门口，main.ts 组装页面并保存 Game。对照 play.test.ts、daylight.test.ts。 文件路径相对 prototypes/afterclass。开工时核对前序实际交付。

## 3. 目标设计与施工

沿 main.ts 点击、时钟、save 和 engine.ts 恢复路径，追到 passive、stories、Trip、training 的写入点。列出数组长度、二元区域分支、存储键、暂停和恢复责任人，写回本专题 README。

## 4. 依赖与边界

前置：本系列起点。遵循[[ai/initiatives/afterclass-foundation/roaming|漫游共同裁定]]。产品改动仅限 Afterclass，保留并行修改。老师固定为视角，虚拟移动不改变正式 Area。

## 5. 验收标准

逐条标明哪些复用、哪些需扩展及承接任务。实跑原型基线并区分已有失败，不改玩法。

## 6. 工作项

- [x] 摸清原型状态与接入点，核对实际消费者
- [x] 按上述场景留存可复验证据，列明未覆盖项

## 7. 施工记录

施工基线 4634905b：原型 Vitest 配置实际发现 61 个测试，61 通过。详见本专题 README「接入实查」；仅本机模拟与单测，未算作实机验收。
