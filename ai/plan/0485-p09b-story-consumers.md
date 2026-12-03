# 0485 / P09b · Story、Entry、Pool 与 Directory 文件命令接入

状态：已接入共用作者文件会话，整组界面验收在 P11。

## 目标行为

从 Story 或 Entry 节点进入 → 固定源文件版本 → 编辑、创建、排序或显式移动 → 提交目标文件或批次 → 从新头刷新。Directory 改名、移动、引用按对应路径和显式意图执行。

## 当前实现

story-editor/controller.ts 的 readWorkingTarget、workingDefinitionFiles 和 working-entry-commands.ts 已处理文件分支。部分 Story 保存仍能编译 draft 后向包对象或运行态提交。 路径与调用者见 [[ai/plan/0485-current-data-map|当前数据地图]]。

## 数据与施工

复用已有命令的数据表达；声明从当前包清单定位，单项改动只改声明所在文件。跨文件命令通过同包批次，目录操作的归档目标若跨包，必须明确目标和各自事务边界，不能声称跨包原子。

修改 story-editor/controller.ts、working-entry-commands.ts、working-pool-editor.ts、working-definitions.ts 及 Directory 文件命令。接好正常作者操作之后，旧 Story 应用／重置运行内容和包解析对象保存停止作为作者回退。

## 开工依赖与边界

P05 与 P06 首链验收通过。三条消费者切片按既有地址和命令独立开发，合入时核对公共文件接口。完整版发布另等待 P07、P08 及 P10。沿用 [[ai/plan/0485-storage-and-lifecycle-design|文件存储与生命周期设计]]。

## 失败与重试

源地址失效、目标重复、旧版冲突要显示实际对象并保留编辑输入。批次中任一写失败无需读过渡内容。

## 独立验收

完成一个 Story、Entry/Pool 和 Directory 的实际操作矩阵，含跨分片重排或显式多文件操作；重启可读，多窗口冲突，两个版本不混，相邻声明和正式运行不随普通保存改变。

## 施工记录

Story、Entry／Pool、Directory 原文件命令消费同一作者会话缓冲与批次。部分文件损坏时目录引用按健康声明投影。 定向自动化覆盖原有命令和新存储首链。返回 [[ai/plan/task-0485-authoring-pack-owns-files|0485 总索引]]。
