# Task 1301 · 故事读取和复用多次判定

状态：待验收

## 1. 任务目标与范围

R04-03，归属 [[ai/initiatives/afterclass-resolution/README|R04 老师六维与行为判定]]。无同行也可行动。判定属于故事步骤，概率选择和判定结果彼此独立。

## 2. 当前实现与接入点

translation.ts 提供 rankOf 和 translateStats，training.ts 的 travelBuild 提供调查构建。对照 translation.test.ts、training.test.ts。 文件路径相对 prototypes/afterclass。开工时核对前序实际交付。

## 3. 目标设计与施工

按行为和故事步骤存输入快照、随机值及结果。允许同一 Story 多步判定并引用早先结果。由分支声明后果，判定器不直接发奖。

## 4. 依赖与边界

前置：1300。遵循[[ai/initiatives/afterclass-foundation/roaming|漫游共同裁定]]。产品改动仅限 Afterclass，保留并行修改。老师固定为视角，虚拟移动不改变正式 Area。

## 5. 验收标准

调查失败留下线索，成功获得发现资格，高成功额外发现。两次判定互不覆盖，重开选择页不重掷。

## 6. 工作项

- [x] 故事读取和复用多次判定，核对实际消费者
- [x] 按上述场景留存可复验证据，列明未覆盖项

## 7. 施工记录

同一行为按步骤保存原始值、助力和结果；仓库的观察/检修分存两次。成功时预生成具体物品，顺利可能取得工具或额外背面刻字，失手可留下线索。
