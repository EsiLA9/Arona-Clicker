# Task 1320 · 整理 AreaHero 与控制入口

状态：待验收

## 1. 任务目标与范围

R08-01，归属 [[ai/initiatives/afterclass-interface/README|R08 三栏漫游表现与策划预览]]。把运行现场融入现有三栏。玩家读经历，作者按需追查一次抽取。

## 2. 当前实现与接入点

main.ts 的 left、chat、render、renderHud 负责页面组装，对照 conversation-ui.ts、style.css 与 play.test.ts。遵循主仓前端设计指引。 文件路径相对 prototypes/afterclass。开工时核对前序实际交付。

## 3. 目标设计与施工

保留正式区域标题和原交互。次级显示配置、虚拟地点及运行状态，提供开启、暂停、继续、单步、结束与合法配置切换。

## 4. 依赖与边界

前置：1319。遵循[[ai/initiatives/afterclass-foundation/roaming|漫游共同裁定]]。产品改动仅限 Afterclass，保留并行修改。老师固定为视角，虚拟移动不改变正式 Area。

## 5. 验收标准

实际操作区分暂停、等待选择、被抢占和无候选。切换虚拟地点不改正式地图，窄窗口不遮挡原设施。

## 6. 工作项

- [x] 整理 AreaHero 与控制入口，核对实际消费者
- [x] 按上述场景留存可复验证据，列明未覆盖项

## 7. 施工记录

夏莱用现有 AreaHero 与聊天底部动作。支持开始、暂停、继续、单步、结束和合法配置切换；显示地点、等回答、等条件及查看其他界面的挂起。窄窗改为中栏、手记、导航顺序。
