# Task 1322 · 展示随身物品详情

状态：待处理

## 1. 任务目标与范围

R08-03，归属 [[ai/initiatives/afterclass-interface/README|R08 三栏漫游表现与策划预览]]。把运行现场融入现有三栏。玩家读经历，作者按需追查一次抽取。

## 2. 当前实现与接入点

main.ts 的 left、chat、render、renderHud 负责页面组装，对照 conversation-ui.ts、style.css 与 play.test.ts。遵循主仓前端设计指引。 文件路径相对 prototypes/afterclass。开工时核对前序实际交付。

## 3. 目标设计与施工

提供数量和容量入口，展开实例名称、来源、可读字段及状态。目标选择区分同名物品。避免无条件出售按钮绕过事件。

## 4. 依赖与边界

前置：1321。遵循[[ai/initiatives/afterclass-foundation/roaming|漫游共同裁定]]。产品改动仅限 Afterclass，保留并行修改。老师固定为视角，虚拟移动不改变正式 Area。

## 5. 验收标准

选择第二件同名物品完成赠送，第一件仍可展开。空、满、长名称和目标失效都有可读反馈。

## 6. 工作项

- [ ] 展示随身物品详情，核对实际消费者
- [ ] 按上述场景留存可复验证据，列明未覆盖项

## 7. 施工记录

尚未施工。
