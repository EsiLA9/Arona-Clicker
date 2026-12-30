# Task 1312 · 提交加入与多人同行

状态：待处理

## 1. 任务目标与范围

R06-03，归属 [[ai/initiatives/afterclass-companions/README|R06 学生偶遇与临时同行]]。检查点 B。用真实学生引用表现偶遇、结伴、协助和分别，老师始终是视角。

## 2. 当前实现与接入点

engine.ts 的 names、met 与社交状态属于原型世界。training.ts 读取学生能力，对照 training.test.ts 和 play.test.ts。 文件路径相对 prototypes/afterclass。开工时核对前序实际交付。

## 3. 目标设计与施工

由 Story 结果创建包含学生引用、加入来源和序号的临时关系。支持两人共存并在右栏展示，不复制整份角色或改调查编队。

## 4. 依赖与边界

前置：1311。遵循[[ai/initiatives/afterclass-foundation/roaming|漫游共同裁定]]。产品改动仅限 Afterclass，保留并行修改。老师固定为视角，虚拟移动不改变正式 Area。

## 5. 验收标准

同一人重复加入被拒。两人加入后跨地点及刷新仍同行，打开资料不会更换老师或改变队伍。

## 6. 工作项

- [ ] 提交加入与多人同行，核对实际消费者
- [ ] 按上述场景留存可复验证据，列明未覆盖项

## 7. 施工记录

尚未施工。
