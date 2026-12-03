# M04 作者项目会话与草稿服务

0485 已将 `/game` 的持久化所有权落到编辑态包，旧 `work:`、Story Draft、Runtime Draft 随 v3 升级退出。下文保留会话原型形成过程。见 [当前编辑器合同](../../docs-830/07-tooling/runtime-editor-and-project-checks.md)。

## 1. 现况与改造原因

独立 EditorModel 用 table/index/path 持有数据，提交时制作快照并 Undo/Redo；Story Editor 有自己的 Story、Entry、Pool 草稿、来源及保存流程；Runtime Editor 另有字段编辑和受限在线写入。它们的编辑状态和提交对象不同（A04、A06–A08）。当前 BrowseInstanceManager 管的是浏览实例生命周期，而不是全部作者数据。不能直接把草稿放进实例 Manager，或者在每个 Provider 再建一份数据底稿。

建设与界面无关的内容服务，按稳定的原始包身份管理原始版本和唯一可写工作副本，统一负责文件内容、未完成输入、撤销、恢复和保存。作者侧产品验收取 `/game` 高级编辑器。底层服务可供文件宿主和 CLI 复用。玩家状态、运行应用、界面布局和焦点各归相应模块。施工约束见 [文件内容所有权与迁移验收](../engineering-modularization/07-file-content-ownership.md)。

## 2. 目标数据结构

```ts
interface EntityLocation {
  owner: Owner; source: SourcePoint; fileRevision: string;
}
interface WorkingFile {
  path: string; baseDigest: string | null; fileRevision: string;
  content: Uint8Array | null; // null 表示删除；清单亦可引用未改动基线的字节
}
interface WorkingCopy {
  id: string; originalPackId: string; baseRevision: string; workingRevision: string;
  files: readonly WorkingFile[]; // 完整逻辑文件集合由底稿与变更合成
}
type DraftEdit =
  | {kind:'replace-field'; entity: EntityLocation; field: string; nextValue: unknown}
  | {kind:'create'; path: string; expectedFileRevision: string | null; value: unknown}
  | {kind:'delete'; entity: EntityLocation}
  | {kind:'replace-text'; path: string; expectedFileRevision: string; start: number; end: number; text: string};
interface EditTransaction {
  label: string; workingCopyId: string; expectedWorkingRevision: string; actions: DraftEdit[];
}
interface DraftEditResult {
  status: 'updated' | 'rejected'; workingRevision: string;
  changedFiles: string[]; diagnostics: Diagnostic[];
}
```

工作副本可采用带差量的持久结构，表单与文本视图访问相同的当前文件内容。`EntityLocation` 是派生的地址。表单无法把原始输入解析成合法值时，也通过对应位置写入同一缓冲。无法可靠定位时返回诊断并切到文本修复。内容服务保存逆操作或事务前后值，每次撤销和重做按新修订执行。标签共享文件句柄与撤销历史。

## 3. 服务行为

`openProject(selection)` 调 M01 取得源文件并定位工作副本。`openOwner(owner)` 取得唯一声明与文件位置，重复定义要求先选择具体来源。`edit(transaction)` 检查地址及版本，整批写入缓冲并产生新修订。`readDraft()` 由指定工作修订生成 `ProjectRead`，供 M02/M03 检查。`undo/redo` 修改工作修订。工作副本保存持久化当前文件内容与恢复记录。显式写回源时，`planSave(selection)` 生成 M01 的 FilePlan，`save(plan)` 只推进物理写回成功的底稿。外部刷新核对源版本，保留冲突内容。关闭视图只释放它的句柄和订阅。

### 3.1 草稿合法性与身份

- 普通文字保存允许语法错误、缺引用及尚未完成字段。详细结构弹窗确认必须满足本次操作的结构与领域编辑约束，但未完成的项目引用可明确保留。正式 build 由 M03 拒绝阻断问题。
- 名称变化不改逻辑键。ID 改名是包含所有可改写引用和源声明的事务；从 M02 取得影响，用户审阅只读、动态、未知及运行兼容影响。未确认不可自动写。删除可以在草稿中表示待删，但存在引用时不得把“正式可发布”标为通过。
- 局部节点编辑身份与运行保存 ID 分开：Story/Map 的真实稳定局部键保留；无 ID 的条件/Effect 临时键由 M06 维护，不进入 Def。插删前先重查目标草稿版本。

### 3.2 保存冲突和多视图

同项目打开地图引用与文件树的同一 Area，数据共享，视图选择/滚动分开。外部改变原文件时，M01 以 baseDigest 阻止旧计划；会话显示基础、磁盘和拟保存内容。文件移动后若同 Owner 唯一可重新定位，提示换源；外部删除/重复时明确冲突，不另造同名实体。保存同一文件中的一条定义时要纳入该文件其它未保存编辑，或让用户选择哪些实际修改写入；不能先保存 A 后用 B 的旧整文件覆写。首轮采用同文件统一保存范围。部分写入后的其它草稿继续可用，逐文件标明状态。

Undo 在工作副本生成反向修订；改变物理源需新的写回。关闭最后一个编辑视图只释放该视图。工作副本需支持保存并跨重启恢复，沿统一入口显式丢弃或恢复。物理源写回、工作副本持久化与发布分别给出回执。

## 4. 具体迁移目标

| 旧实现 | 新职责 |
| --- | --- |
| 平行文件／实体编辑模型 | 以 `/game` DATAPACK-FILES、Story 和 IAS 为真实消费者，接管表级修改、历史和数据所有权 |
| Story `authoring-model.ts`、Story／Entry／Directory 草稿 | 保留领域命令与正文检查，所有写入落到 M04 定位的文件位置。旧草稿作为迁移输入 |
| `saveStoryAuthoringToPack`、`saveStoryDirectoryToPack` | 已迁包由工作副本生成派生包快照，退出直接修改包记录内容 |
| Runtime 热 CRUD 和编辑态回写 | 独立的玩法状态写入按领域保留。已迁包的作者编辑经 M04，游戏接收 0454 的固定快照全量应用 |
| BrowseInstanceManager | 继续持有实例、激活和退出；只引用 session+owner，不持有另一份实体底稿 |

## 5. 制作阶段

M04-A：`/game` DATAPACK-FILES 接文件服务，验证非法文本的持久化、撤销及跨重启恢复。M04-B：用 Spot、Area 引用和 Story／Entry／Directory 做实际消费者验证，按包一次切换写入所有权。M04-C：接 M01 原文件写回，支持同文件多实体、外部冲突、只读、移动后重定位；接 M06 复杂字段和 M07 文本。M04-D：退出重复草稿、直接改包和旧作者回写；用 0454 验收同一固定快照能完成游戏全量应用和失败回退。

验收以 `/game` 真实 UI 和文件为准。未应用时正式 Registry 继续用原代次。两个标签及 JSON／表单看到同一文本修订，包括非法字段值，并共用撤销和恢复。无效文件可保存工作副本，build 给出文件定位并拒绝应用。外部改动和旧异步回执保全较新的内容，关闭标签保全工作副本。已迁包的所有旧写入口用负向测试验证不可写。测试参考现有项目读及 Story 来源路径，证明同一包只有一个写方。
