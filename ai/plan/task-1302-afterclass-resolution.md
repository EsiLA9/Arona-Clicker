# Task 1302 · 区分行为失败和执行异常

状态：待验收

## 1. 任务目标与范围

R04-04，归属 [[ai/initiatives/afterclass-resolution/README|R04 老师六维与行为判定]]。无同行也可行动。判定属于故事步骤，概率选择和判定结果彼此独立。

## 2. 当前实现与接入点

translation.ts 提供 rankOf 和 translateStats，training.ts 的 travelBuild 提供调查构建。对照 translation.test.ts、training.test.ts。 文件路径相对 prototypes/afterclass。开工时核对前序实际交付。

## 3. 目标设计与施工

把三档分支接入提交点。正常失败可提交后果和进度，缺目标、无效效果或执行异常保留失败输入。补齐老师空队实机演示。

## 4. 依赖与边界

前置：1301。遵循[[ai/initiatives/afterclass-foundation/roaming|漫游共同裁定]]。产品改动仅限 Afterclass，保留并行修改。老师固定为视角，虚拟移动不改变正式 Area。

## 5. 验收标准

故意触发两类失败，核对序号、事实和奖励差异。刷新、重复选择和重试不改变已掷结果，不自动涨六维。

## 6. 工作项

- [x] 区分行为失败和执行异常，核对实际消费者
- [x] 按上述场景留存可复验证据，列明未覆盖项

## 7. 施工记录

正常失手照样完成并记事实；模拟最后一个效果抛错证明序号、财物与池额度都没动。Edge 实走空队感知，刷新不重掷；没有成长或自动加属性。
