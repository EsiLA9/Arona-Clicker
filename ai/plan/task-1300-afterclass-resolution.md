# Task 1300 · 实现三档判定和贡献明细

状态：待验收

## 1. 任务目标与范围

R04-02，归属 [[ai/initiatives/afterclass-resolution/README|R04 老师六维与行为判定]]。无同行也可行动。判定属于故事步骤，概率选择和判定结果彼此独立。

## 2. 当前实现与接入点

translation.ts 提供 rankOf 和 translateStats，training.ts 的 travelBuild 提供调查构建。对照 translation.test.ts、training.test.ts。 文件路径相对 prototypes/afterclass。开工时核对前序实际交付。

## 3. 目标设计与施工

定义可调的简单算式和两个阈值，明确等号、随机区间和叠加顺序。读取老师指定维度、难度及环境。保留每项贡献与最终档位，后续任务接入工具和同行。

## 4. 依赖与边界

前置：1299。遵循[[ai/initiatives/afterclass-foundation/roaming|漫游共同裁定]]。产品改动仅限 Afterclass，保留并行修改。老师固定为视角，虚拟移动不改变正式 Area。

## 5. 验收标准

固定随机值覆盖两个阈值上下及等号。更有利条件不降低档位。非法维度给出诊断，普通对话不消耗判定随机数。

## 6. 工作项

- [x] 实现三档判定和贡献明细，核对实际消费者
- [x] 按上述场景留存可复验证据，列明未覆盖项

## 7. 施工记录

判定分为 老师档位＋环境＋工具＋最优一名学生＋[-2,2]整数运气－难度；小于 0 失手，0 或 1 勉强，2 以上顺利。roaming-journey/edges 核验阈值、非法输入及独立加成。
