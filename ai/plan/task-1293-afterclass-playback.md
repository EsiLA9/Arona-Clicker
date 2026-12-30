# Task 1293 · 接入被动入口和故事演出

状态：待处理

## 1. 任务目标与范围

R03-01，归属 [[ai/initiatives/afterclass-playback/README|R03 剧情执行与自动漫游]]。检查点 A。进入夏莱后能放手观看数次自然经历，主动操作可打断并恢复。

## 2. 当前实现与接入点

main.ts 的 chatter 分支与定时更新驱动界面，stories.ts 的 prompt、advance 依赖区域会话。对照 passive.test.ts 和 play.test.ts。 文件路径相对 prototypes/afterclass。开工时核对前序实际交付。

## 3. 目标设计与施工

让选中成员绑定 Entry、Story 与具体会话。沿原型已有台词、表情、节点和选项扩展执行入口。可重复漫游不能被主动剧情的一次性 seen 永久封锁。

## 4. 依赖与边界

前置：1292。遵循[[ai/initiatives/afterclass-foundation/roaming|漫游共同裁定]]。产品改动仅限 Afterclass，保留并行修改。老师固定为视角，虚拟移动不改变正式 Area。

## 5. 验收标准

同一故事能在两个池出现。固定区域闲聊照旧可直接触发。普通漫游不得覆盖未读主动剧情或推进委托。

## 6. 工作项

- [ ] 接入被动入口和故事演出，核对实际消费者
- [ ] 按上述场景留存可复验证据，列明未覆盖项

## 7. 施工记录

尚未施工。
