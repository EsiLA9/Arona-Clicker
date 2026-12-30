# Task 1323 · 展示同行与参与反馈

状态：待处理

## 1. 任务目标与范围

R08-04，归属 [[ai/initiatives/afterclass-interface/README|R08 三栏漫游表现与策划预览]]。把运行现场融入现有三栏。玩家读经历，作者按需追查一次抽取。

## 2. 当前实现与接入点

main.ts 的 left、chat、render、renderHud 负责页面组装，对照 conversation-ui.ts、style.css 与 play.test.ts。遵循主仓前端设计指引。 文件路径相对 prototypes/afterclass。开工时核对前序实际交付。

## 3. 目标设计与施工

右栏复用学生头像，区分当前发言、在场和同行。可查看协助来源、发起允许的告别。保留学生资料与培养入口。

## 4. 依赖与边界

前置：1322。遵循[[ai/initiatives/afterclass-foundation/roaming|漫游共同裁定]]。产品改动仅限 Afterclass，保留并行修改。老师固定为视角，虚拟移动不改变正式 Area。

## 5. 验收标准

两人同行时只移除选中者。当前发言者不会自动成为同行者，返回原页面仍是老师视角。核对不同窗口宽度。

## 6. 工作项

- [ ] 展示同行与参与反馈，核对实际消费者
- [ ] 按上述场景留存可复验证据，列明未覆盖项

## 7. 施工记录

尚未施工。
