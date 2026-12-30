# Task 1282 · 追加夏莱领域入口

状态：待处理

## 1. 任务目标与范围

R01-02，归属 [[ai/initiatives/afterclass-foundation/README|R01 领域、视角与数据装配]]。让老师驻留夏莱，领域内移动只改变现场。复用 World 的世界线隔离。

## 2. 当前实现与接入点

engine.ts 的 places 为广播室和校门口，main.ts 组装页面并保存 Game。对照 play.test.ts、daylight.test.ts。 文件路径相对 prototypes/afterclass。开工时核对前序实际交付。

## 3. 目标设计与施工

保留区域 0、1，增加可达夏莱。逐个核对导航、地图、设施、会话槽、区域文案及旧档数组。显式限制旧校门分支，不给夏莱复制委托。

## 4. 依赖与边界

前置：1281。遵循[[ai/initiatives/afterclass-foundation/roaming|漫游共同裁定]]。产品改动仅限 Afterclass，保留并行修改。老师固定为视角，虚拟移动不改变正式 Area。

## 5. 验收标准

从广播室经校门进入夏莱再返回，原会话独立。切线和旧档加载后无越界，夏莱不能误交校样。

## 6. 工作项

- [ ] 追加夏莱领域入口，核对实际消费者
- [ ] 按上述场景留存可复验证据，列明未覆盖项

## 7. 施工记录

尚未施工。
