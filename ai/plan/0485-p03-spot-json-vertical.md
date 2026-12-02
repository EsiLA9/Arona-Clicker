# 0485 / P03 · Spot 和 JSON 共用一个作者文件

状态：施工规格草案，未分配正式 Task 编号。

## 目标行为

打开 A 的 Spot → 读取单文件 → 修改合法字段 → 自动保存新 Blob → 订阅者刷新 JSON 的相同路径 → 关闭再打开读回。JSON 声明坏文原样保存，有关文件显示诊断；相邻文件独立可读。

## 当前实现

world-browser.ts 使用 workingDefinitionFiles 与 changeWorkingDefinitions；pack-working-files.ts 的 JSON 写 PackWorkingCopies；pack-working-definitions.ts 通过 readWorkingProject 刷新。 文件路径和调用者见 [[ai/plan/0485-current-data-map|当前数据地图]]。

## 数据与施工

文件地址含 recordId、path、声明与基础版本；JSON 读真实文件。会话可记未提交文本与状态，保存返回新头及文件版本；索引是派生。

world-browser.ts、working-definitions.ts、pack-working-files.ts、project-source.ts，沿用现有文件地址和订阅语义。首链用明确的试点记录或入口，在命令层保证已有新根时旧写入口不能消费该包；其余消费者尚按旧行为，最终切换由 P09a–P09c 及 P10 完成。

结构与统一约束见 [[ai/plan/0485-storage-and-lifecycle-design|文件存储与生命周期设计]]。

## 开工依赖与边界

P01；P02 提供正常打开与初始化。第一组垂直样本限一个 Spot 文件和 JSON 入口。

## 失败与重试

写失败保留带状态的页面输入及可读的上次头；旧标签 save 冲突显示基础／现版并提示重读。单文件读失败定位路径。

## 独立验收

真实存储重开，A Spot 和 JSON 都读 r1，同 ModId B 的头、文件、引用未变化。坏 JSON 保存后重开读原文。验证查看不写入、过期标签失败及旧直写被拒。

## 工作项

- [ ] 接通所列入口和数据变化。
- [ ] 跑本切片的正常、失败、重开、隔离与冲突检查，记录实际结果。

## 施工记录

待施工。返回 [[ai/plan/task-0485-authoring-pack-owns-files|0485 总索引]]。
