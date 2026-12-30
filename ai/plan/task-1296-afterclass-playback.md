# Task 1296 · 接通夏莱首段可玩循环

状态：待验收

## 1. 任务目标与范围

R03-04，归属 [[ai/initiatives/afterclass-playback/README|R03 剧情执行与自动漫游]]。检查点 A。进入夏莱后能放手观看数次自然经历，主动操作可打断并恢复。

## 2. 当前实现与接入点

main.ts 的 chatter 分支与定时更新驱动界面，stories.ts 的 prompt、advance 依赖区域会话。对照 passive.test.ts 和 play.test.ts。 文件路径相对 prototypes/afterclass。开工时核对前序实际交付。

## 3. 目标设计与施工

在 AreaHero 放开始和暂停入口，聊天流展示虚拟地点和自然台词。装入至少两个节点、复用地点、父子池和一次选择，实际走 R02 的抽取。

## 4. 依赖与边界

前置：1295。遵循[[ai/initiatives/afterclass-foundation/roaming|漫游共同裁定]]。产品改动仅限 Afterclass，保留并行修改。老师固定为视角，虚拟移动不改变正式 Area。

## 5. 验收标准

真实点击开启后自动经过两处现场，正式 Area 保持夏莱。选择后继续，手动暂停仍能看历史，无开发指令依赖。

## 6. 工作项

- [x] 接通夏莱首段可玩循环，核对实际消费者
- [x] 按上述场景留存可复验证据，列明未覆盖项

## 7. 施工记录

AreaHero 的散步控件进入现有聊天流，只占用底部动作区；可自动讲述、单步、选择。
