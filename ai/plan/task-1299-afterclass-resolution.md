# Task 1299 · 确定老师的六维数值来源

状态：待处理

## 1. 任务目标与范围

R04-01，归属 [[ai/initiatives/afterclass-resolution/README|R04 老师六维与行为判定]]。无同行也可行动。判定属于故事步骤，概率选择和判定结果彼此独立。

## 2. 当前实现与接入点

translation.ts 提供 rankOf 和 translateStats，training.ts 的 travelBuild 提供调查构建。对照 translation.test.ts、training.test.ts。 文件路径相对 prototypes/afterclass。开工时核对前序实际交付。

## 3. 目标设计与施工

查清六维顺序、单位、合法范围和现有读取点。为固定老师提供一份具名可调样例，标明感知行为映射。无老师数据时显式声明示例数值与理由，不借用第一个学生。

## 4. 依赖与边界

前置：1298。遵循[[ai/initiatives/afterclass-foundation/roaming|漫游共同裁定]]。产品改动仅限 Afterclass，保留并行修改。老师固定为视角，虚拟移动不改变正式 Area。

## 5. 验收标准

打印一次空队判定的六维来源与等级。调整一个老师维度只影响相应判定。切换学生、装备调查卡和离队均不改老师原值。

## 6. 工作项

- [ ] 确定老师的六维数值来源，核对实际消费者
- [ ] 按上述场景留存可复验证据，列明未覆盖项

## 7. 施工记录

尚未施工。
