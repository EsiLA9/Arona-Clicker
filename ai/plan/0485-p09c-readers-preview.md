# 0485 / P09c · Explorer、引用与试播切换到明确修订

状态：已接入共用作者文件会话，整组界面验收在 P11。

## 目标行为

Explorer 选 A 的资源 → 用索引返回包和文件地址 → 标签打开该版本。查引用显示参与修订。试播选择 A 的作者版或明确的正式快照 → 固定输入 → 在隔离会话执行。

## 当前实现

UIController 汇集工作副本与包库记录，通过 readWorkingProject → createAuthoringProjectIndex 生成投影。Story Controller 调 Runtime.createWorkingStoryAuthoringPreview。 路径与调用者见 [[ai/plan/0485-current-data-map|当前数据地图]]。

## 数据与施工

查询投影有明确来源 recordId 与修订，文件级解析按 fileRevision 复用。打开一个文档可先读取单文件；全局引用与目录按所需清单构建，可刷新受影响源，不对引用目标自动写回。试播固定自身非正式产物。

修改 controller.ts 的索引缓存和 Explorer 枚举、authoring-project-index.ts、pack-source.ts、world-authoring-source.ts、runtime.ts 试播入口。恢复项由包内辅助数据投影；旧信封 UI 统一由 P10 退出。

## 开工依赖与边界

P05 与 P06 首链验收通过。三条消费者切片按既有地址和命令独立开发，合入时核对公共文件接口。完整版发布另等待 P07、P08 及 P10。沿用 [[ai/plan/0485-storage-and-lifecycle-design|文件存储与生命周期设计]]。

## 失败与重试

旧异步索引结果不能覆盖新版。坏文件能定位且健康文件仍可打开。试播解析、构建或启动失败都保持正式 Registry。

## 独立验收

同 ModId 不同记录各显示自己的路径；重启后引用能从存储重建。固定试播后另窗口提交新头，试播仍使用旧输入；坏文件、过期查询、双包隔离和清单变动均有实际断言。

## 施工记录

Explorer 和引用索引按作者会话读取。试播先固定并核对已保存的作者头；健康声明不依赖旧解析包。 定向自动化覆盖原有命令和新存储首链。返回 [[ai/plan/task-0485-authoring-pack-owns-files|0485 总索引]]。
