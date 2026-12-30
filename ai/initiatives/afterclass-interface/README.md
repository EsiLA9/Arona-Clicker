# Afterclass · R08 三栏漫游表现与策划预览

把运行现场融入现有三栏。玩家读经历，作者按需追查一次抽取。

## 接入与依赖

main.ts 的 left、chat、render、renderHud 负责页面组装，对照 conversation-ui.ts、style.css 与 play.test.ts。遵循主仓前端设计指引。 先读[[ai/initiatives/afterclass-foundation/roaming|漫游共同裁定]]，按表顺序交付。承接 1319，详见各任务依赖。

| Task | 原型编号 | 交付 |
| --- | --- | --- |
| [[ai/plan/task-1320-afterclass-interface|1320]] | R08-01 | 整理 AreaHero 与控制入口 |
| [[ai/plan/task-1321-afterclass-interface|1321]] | R08-02 | 以消息表现漫游经历 |
| [[ai/plan/task-1322-afterclass-interface|1322]] | R08-03 | 展示随身物品详情 |
| [[ai/plan/task-1323-afterclass-interface|1323]] | R08-04 | 展示同行与参与反馈 |
| [[ai/plan/task-1324-afterclass-interface|1324]] | R08-05 | 制作只读预览与 DEV 干预 |

## 交付依据

- **整理 AreaHero 与控制入口**　实际操作区分暂停、等待选择、被抢占和无候选。切换虚拟地点不改正式地图，窄窗口不遮挡原设施。
- **以消息表现漫游经历**　连续播放、滚动回看、切线、刷新均不重复插入叙述或抢滚动。旧选项不可重复点击，普通闲聊表情正常。
- **展示随身物品详情**　选择第二件同名物品完成赠送，第一件仍可展开。空、满、长名称和目标失效都有可读反馈。
- **展示同行与参与反馈**　两人同行时只移除选中者。当前发言者不会自动成为同行者，返回原页面仍是老师视角。核对不同窗口宽度。
- **制作只读预览与 DEV 干预**　观察预览不推进随机数和冷却。验证冷却、缺学生、活动失效和空池解释。非法干预被拒，正常页面不显示内部日志。

施工证据写入对应 Task。验收和归档由负责人决定。

## 本轮交接

Task 1320–1324 已施工，待负责人试玩；见 [试玩手记与验证范围](../afterclass-acceptance/playtest.md)。
