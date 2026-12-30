# Task 1324 · 制作只读预览与 DEV 干预

状态：待处理

## 1. 任务目标与范围

R08-05，归属 [[ai/initiatives/afterclass-interface/README|R08 三栏漫游表现与策划预览]]。把运行现场融入现有三栏。玩家读经历，作者按需追查一次抽取。

## 2. 当前实现与接入点

main.ts 的 left、chat、render、renderHud 负责页面组装，对照 conversation-ui.ts、style.css 与 play.test.ts。遵循主仓前端设计指引。 文件路径相对 prototypes/afterclass。开工时核对前序实际交付。

## 3. 目标设计与施工

按节点、附着、最终标签、命中规则、池栈、成员展示候选权重和排除原因。另区分显式执行指令，走正式校验。诊断记录有界。

## 4. 依赖与边界

前置：1323。遵循[[ai/initiatives/afterclass-foundation/roaming|漫游共同裁定]]。产品改动仅限 Afterclass，保留并行修改。老师固定为视角，虚拟移动不改变正式 Area。

## 5. 验收标准

观察预览不推进随机数和冷却。验证冷却、缺学生、活动失效和空池解释。非法干预被拒，正常页面不显示内部日志。

## 6. 工作项

- [ ] 制作只读预览与 DEV 干预，核对实际消费者
- [ ] 按上述场景留存可复验证据，列明未覆盖项

## 7. 施工记录

尚未施工。
