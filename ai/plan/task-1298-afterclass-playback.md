# Task 1298 · 验收可恢复的自动漫游

状态：待验收

## 1. 任务目标与范围

R03-06，归属 [[ai/initiatives/afterclass-playback/README|R03 剧情执行与自动漫游]]。检查点 A。进入夏莱后能放手观看数次自然经历，主动操作可打断并恢复。

## 2. 当前实现与接入点

main.ts 的 chatter 分支与定时更新驱动界面，stories.ts 的 prompt、advance 依赖区域会话。对照 passive.test.ts 和 play.test.ts。 文件路径相对 prototypes/afterclass。开工时核对前序实际交付。

## 3. 目标设计与施工

保存节点、场所实例、池栈、候选、故事游标、随机进度与暂停原因。复用原型恢复路径，缺配置时局部暂停并提示。以实际浏览器走检查点 A。

## 4. 依赖与边界

前置：1297。遵循[[ai/initiatives/afterclass-foundation/roaming|漫游共同裁定]]。产品改动仅限 Afterclass，保留并行修改。老师固定为视角，虚拟移动不改变正式 Area。

## 5. 验收标准

在子池和选择页分别刷新，恢复后下一次结果一致。保留原有区域闲聊和主动任务。交付试玩路径与节奏观察。

## 6. 工作项

- [x] 验收可恢复的自动漫游，核对实际消费者
- [x] 按上述场景留存可复验证据，列明未覆盖项

## 7. 施工记录

Edge 真机路径：广播室→夏莱→区域手册→开始散步→自动到场→暂停→单步，对话未回答刷新、尝试离开再取消，三篇经历完成。截图 .test-artifacts/afterclass-1298-schale.png。
