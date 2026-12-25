# Task 0970 · 区分跨页转换与页内选择

状态：待验收

## 1. 任务目标与范围

避免筛选、切换卡池和详情弹窗污染导航历史。

## 2. 当前实现

controller/controller.ts 的 selectContactsVariant、openCharacterWorkspace 与 controller/controller-actions-gacha.ts 具有不同的对象选择语义。

## 3. 目标设计

声明目标和转换意图，返回键先按现有规则处理可关闭浮层。局部选择留给页面，导航负责跨页历史和身份参数。

## 4. 施工方案

按矩阵迁移 Area 选 Spot、背包选物品、通讯录选人、角色间替换与详情进入。保留已有可直达目标，区别业务激活与普通高亮。

允许页面直接请求有类型的业务目标，如 Area 指向具体商店。无需创建任意消息派发器。focus、overlay 等只描述行为，沿用现有局部方法即可。

## 5. 依赖与施工边界

顺序接续 0969，以实际消费的成果为前置。遵循 [[ai/initiatives/route-authority/README|本组设计]] 与 [[ai/initiatives/navigation-commit/runbook|连续施工总纲]]。只在真实跨页边界记录返回。enter 保留来源，replace 替换当前目标，suspend 保留可恢复业务，resume 校验后恢复，reset 重建实例根。focus 和 overlay 默认留在本页。名称可按现有 API 调整。

## 6. 验收标准

连续选十次物品和卡池不增加历史。通讯录进角色 A 再切 B，返回仍定位原会话。取消交易确认不退出商店。

## 7. 工作项

- [x] 从实际消费者核对上述入口、状态归属和对应测试。
- [x] 避免筛选、切换卡池和详情弹窗污染导航历史，核查实际接线及旧路径去向。
- [x] 执行第六节对照，记录结果、差异和未验项。

## 8. 施工记录

背包真实点击选中只保留相同导航对象；同页和主题操作不新增历史；实际原生联系人切换等待挂载确认。卡池、角色及返回路径覆盖既有集成回归。 见 [[ai/initiatives/route-authority/verification]]；跨应用宿主的最终浏览器验收留 0999。
