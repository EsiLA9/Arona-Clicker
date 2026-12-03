# 0485 / P10 · 退出旧 WorkingCopy 与 Draft

状态：产品入口已切换，旧作者数据按命名空间退出。

## 目标行为

启动新版本 → 原子切断 IDB 旧存储并删确切键 → 忽略并可重复清理 localStorage 草稿 → 打开原编辑态记录 → 从已有新文件或包库正规记录初始化。旧入口从按钮、命令到服务都撤掉或拒绝，隔离试播与非作者工具按实际用途界定。

## 当前实现

main.ts 恢复全部 work:；StoryDraftPersistence 和 RuntimeEditorDraftPersistence 分别从 localStorage 恢复。恢复 Explorer 由 UIController 汇入，Story review 有导入回调；Runtime 热改与包对象直写另有命令入口。 文件路径和调用者见 [[ai/plan/0485-current-data-map|当前数据地图]]。

## 数据与施工

删除限 work: 精确键前缀及两个确切 localStorage 键，数据不解释、不迁移。换代时标记新 schema 清理完成；启动无条件忽略旧信封。保留正式快照、玩家档、启用方案、固定包及来源文件。

main.ts、pack-storage.ts、story-editor 与 runtime-editor 的 persistence/recovery、controller.ts 的恢复路由和 Runtime 命令合同。移除 openLegacyDraftReview 与认领。按实际消费者处理 saveStoryAuthoringToPack、persistRuntimeEditingPack 等，不能只藏按钮。

结构与统一约束见 [[ai/plan/0485-storage-and-lifecycle-design|文件存储与生命周期设计]]。

## 开工依赖与边界

P07、P08、P09a–P09c。一次明确切换；先部署新存储能力时不执行清理。

## 失败与重试

IDB 升级失败时整个事务旧结构仍可读，显示重开／重试。localStorage 清理失败时旧值仍不可达，之后可再清。旧客户端的迟写不能重新激活；核对 versionchange 关闭与新连接打开旧版本失败。

## 独立验收

注入正常、损坏、孤儿和同源多记录的旧数据，切换后均不能影响新包或应用；快照、源档和存档保持。两窗口、失败升级及重启验证；从命令层断言旧写被拒。

## 工作项

- [x] 产品启用 v3 清理，并停止读取和写入旧作者数据。
- [x] Chromium 验证物理旧键、应用快照、包文件与写入护栏。

## 施工记录

产品入口在 v3 升级事务中按 `work:` 前缀删除旧键，关闭旧连接，切换后不读旧稿也不认领。成功启动移除两个 localStorage 草稿键，Story/Runtime 恢复与对象直写路径由产品模式拒绝。Chromium 测试直接查数据库确认旧键已物理删除，文件包和已应用版本可读，旧 schema、旧工作副本及解析对象直写被拒；无关本机键存活。旧实现仅供未启用此产品模式的兼容回归入口使用。返回 [[ai/plan/task-0485-authoring-pack-owns-files|0485 总索引]]。
