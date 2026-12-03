# 0485 / P09a · World 剩余字段与结构命令接入

状态：已接入共用作者文件会话，整组界面验收在 P11。

## 目标行为

打开 A 的 Area → 按 recordId 和路径读取声明及关联摘要 → 修改单条件／属性 → 提交目标文件。明确需要双向关系等多声明变更时，沿 P05 将用户明确发起的目标集合一次提交。

## 当前实现

world-browser.ts 以 workingDefinitionFiles 同时取当前声明和默认值，actions.ts 仍能把旧表单应用到 Runtime。 路径与调用者见 [[ai/plan/0485-current-data-map|当前数据地图]]。

## 数据与施工

复用 P03/P04 的编辑地址与辅助项，扩到 Init、Area 及首链以外的 Spot 操作。对象查看完整展示该层声明，关联对象走只读摘要。默认值可读但保存只改选中的声明。发现断引用只定位。

修改 world-browser.ts、world-authoring-source.ts 及 actions.ts 对应 IAS 命令；保留命令层的所有者守卫，不用 Runtime 应用作为写入后备。

## 开工依赖与边界

P05 与 P06 首链验收通过。三条消费者切片按既有地址和命令独立开发，合入时核对公共文件接口。完整版发布另等待 P07、P08 及 P10。沿用 [[ai/plan/0485-storage-and-lifecycle-design|文件存储与生命周期设计]]。

## 失败与重试

缺文件／声明歧义显示路径；多目标中任一冲突不部分保存。存储失败保留上版和未保存输入。

## 独立验收

双包及两窗口下从 Init、Area、Spot 实际入口完成一读一写，重开读同一文件。回归简单字段只增一个文件版本、双向命令随批次回退、B/Registry 不变。

## 施工记录

World 的 Init、Area、Spot 与通用声明表单复用工作文件命令。打开工作台时为编辑态记录准备只读会话，实际编辑才写入。 定向自动化覆盖原有命令和新存储首链。返回 [[ai/plan/task-0485-authoring-pack-owns-files|0485 总索引]]。
