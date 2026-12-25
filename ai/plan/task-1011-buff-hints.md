# Task 1011 · 姓名旁只呈现护盾与弱点

状态：待验收

## 1. 任务目标与范围

双方从同一套角色行和牌面读出状态与意图。培养与实战使用相同图形语义。 本项交付「姓名旁只呈现护盾与弱点」，属于 [[ai/initiatives/afterclass-hand/README|1008–1012]]。

## 2. 当前实现

src/arona-clicker/contracts/map/map-run.ts 存在旧 mapRunStatuses，检查其消费方并缩减到两种局内状态。 原型对照 prototypes/afterclass/trip-buffs.ts、trip-buffs.test.ts。这里列的是立项基线，旧入口退役后沿新消费者验证。

## 3. 目标设计

仅展示当前护盾量、一次弱点及其消耗说明。无状态不占位。

## 4. 施工方案

沿现有 tooltip 宿主显示短释义，使用 Run 中实际剩余值。移除通用层数、触发器列表及被动编辑入口。

## 5. 依赖与施工边界

默认接 1010。依赖与可独立项见 [[ai/initiatives/afterclass-stage/night-run|夜跑总控]]。按 [[ai/initiatives/afterclass-stage/design|精简版契约]] 施工。旧路径只供核对或退出，不补齐旧能力。

## 6. 验收标准

护盾吸收、一次弱点消耗与离页无过期浮层。无数据时不显示空徽章。

## 7. 工作项

- [x] 核对第二节的真实消费者与影响范围。
- [ ] 沿现有 tooltip 宿主显示短释义，使用 Run 中实际剩余值。移除通用层数、触发器列表及被动编辑入口。
- [ ] 护盾吸收、一次弱点消耗与离页无过期浮层。无数据时不显示空徽章。

## 8. 施工记录

护盾和一次弱点属于局内实体；展示的是本次剩余值。 实现和针对性自测见 [[ai/initiatives/afterclass-hand/verification|本组实测]]。依赖实际浏览器的命中、排版与手感仍待负责人确认。
