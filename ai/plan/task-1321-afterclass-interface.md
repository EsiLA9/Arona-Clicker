# Task 1321 · 以消息表现漫游经历

状态：待处理

## 1. 任务目标与范围

R08-02，归属 [[ai/initiatives/afterclass-interface/README|R08 三栏漫游表现与策划预览]]。把运行现场融入现有三栏。玩家读经历，作者按需追查一次抽取。

## 2. 当前实现与接入点

main.ts 的 left、chat、render、renderHud 负责页面组装，对照 conversation-ui.ts、style.css 与 play.test.ts。遵循主仓前端设计指引。 文件路径相对 prototypes/afterclass。开工时核对前序实际交付。

## 3. 目标设计与施工

沿用头像、表情、叙述和选项样式。场所转换只播一次自然过渡，重要判定展示结果，内部 ID 仅供诊断。控制历史长度，保留活动选项与阅读锚点。

## 4. 依赖与边界

前置：1320。遵循[[ai/initiatives/afterclass-foundation/roaming|漫游共同裁定]]。产品改动仅限 Afterclass，保留并行修改。老师固定为视角，虚拟移动不改变正式 Area。

## 5. 验收标准

连续播放、滚动回看、切线、刷新均不重复插入叙述或抢滚动。旧选项不可重复点击，普通闲聊表情正常。

## 6. 工作项

- [ ] 以消息表现漫游经历，核对实际消费者
- [ ] 按上述场景留存可复验证据，列明未覆盖项

## 7. 施工记录

尚未施工。
