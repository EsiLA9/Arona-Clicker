# Task 1285 · 建立可重放的推进基础

状态：待处理

## 1. 任务目标与范围

R01-05，归属 [[ai/initiatives/afterclass-foundation/README|R01 领域、视角与数据装配]]。让老师驻留夏莱，领域内移动只改变现场。复用 World 的世界线隔离。

## 2. 当前实现与接入点

engine.ts 的 places 为广播室和校门口，main.ts 组装页面并保存 Game。对照 play.test.ts、daylight.test.ts。 文件路径相对 prototypes/afterclass。开工时核对前序实际交付。

## 3. 目标设计与施工

为每条线注入可保存的随机状态和完成行为序号。搭建最小数据夹具，沿现有 v2/v3 恢复路径补缺省值。预览和 UI 不消耗游戏随机数。

## 4. 依赖与边界

前置：1284。遵循[[ai/initiatives/afterclass-foundation/roaming|漫游共同裁定]]。产品改动仅限 Afterclass，保留并行修改。老师固定为视角，虚拟移动不改变正式 Area。

## 5. 验收标准

相同初态与输入产生同序列，保存中途恢复与连续运行一致。旧档保留原资源、闲聊和任务，坏档不可被静默覆盖。

## 6. 工作项

- [ ] 建立可重放的推进基础，核对实际消费者
- [ ] 按上述场景留存可复验证据，列明未覆盖项

## 7. 施工记录

尚未施工。
