# Task 0459 · 从作者文件打开 Story、Entry 和 Directory

状态：待处理

## 1. 任务目标与范围

在未应用的包中直接浏览并打开 Story、Entry 或 Directory，选中的包和文件可追认。本切片对应 M04-B 的 P1b-S，由 [[ai/plan/task-0456-authoring-form-save-apply-restart|0456]] 跟踪。

## 2. 当前实现

`story-editor/controller.ts` 的 `getStoryPackSources()` 与 `packQuery` 仍供来源读取，已有工作副本分支使用 `workingDefinitionFiles()` 查故事和 Entry。目录管理混用工作文件行、包投影及目录实例。

## 3. 目标设计

`stories`、`activeStories`、`passiveStories`、`storyDirectories` 的声明及展示名从当前修订派生。目录的 `initId`、明确路径和自动分组分别使用当前定义及纯投影，标签保留资源引用与界面状态。

## 4. 施工方案

分别改接 Story Explorer、资源打开资格和 Directory 展示入口。沿文件身份重新定位 Entry 或目录。删除资源后让旧标签卡在明确失效状态，保留其他实例。保留独立 Preview 所用的固定输入入口。

### Step 1 · 按包打开和标签失效

打开仍以包记录、声明表和 ID 为锚点，标签订阅该包的工作修订。使用通用定义编辑删除一条 Story 后，同来源标签立即进入「资源已删除」状态，已删除声明不再允许写入。相同 ID 的另一个来源和其标签仍正常。复制标签沿 `duplicateActiveResource()`，只复制视图状态的必要引用。

### Step 2 · Story 的新建、内容复制和 ID 修改

在 `story-editor/controller.ts::createStoryInMod()` 的现有选包续接明确的目标文件与 `stories` 列表。用 `StoryDef` 当前最小声明创建新文件行，再通过 Step 1 打开。`data-authoring-copy` 与 `copyStoryIdentity()` 属内容复制，用户选择新 ID 和目标后添加一个声明，原 Story 保持原内容。保存失败时保留当前工作修订，并显示可重试状态。

概述「更改 ID」继续由 `changeStoryId()`／`planEditorStoryRename()` 的当前规则预览定义和引用。若旧 `StoryDef.id` 从 `base:story:schale_welcome` 改为 `base:story:schale_welcome_v2`，命令按规则更新指定同包 Entry 的 `storyId` 及受支持的其他引用。跨文件联动使用 [[ai/plan/task-0463-author-multi-file-commit|0463]]，缺文件、唯一性不明、其他来源引用不可写时在执行前阻断。成功后重新绑定同来源活动标签，其他标签依据自身地址更新或显式失效。仓库已有的「删除草稿」只删旧草稿，实际文件删除继续使用 0463 核对的通用入口。验收新建、复制、确认改名与取消各一次，比较文件与打开状态，再退出对应旧草稿和 `renameStoryInPack` 文件包分支。

## 5. 依赖与施工边界

在 [[ai/plan/task-0461-author-field-autosave|0461]] Step 1 读写闭环通过后接入。Story 资源操作按正文 Step 处理，Entry 和 Directory 的内容操作分别交 0470、0478。只改目录和打开。复合表单、目录命令和试播内部迁移另有归属。

## 6. 验收标准

同名不同包、主动与被动 Entry、分片源、未启用包与已删资源均可明确区分。跨标签打开和返回保留原导航，不创建旧草稿。测试按公共机制、领域消费者或应用归属，优先在对应主题测试中补行为回归。

## 7. 工作项

- [ ] 将 Story、Entry、Directory 的来源、树和打开资格接到作者文件。
- [ ] 通过行为回归并更新 [[ai/plan/m04-b-authoring-delivery-ledger|交付台账]] 对应行。

## 8. 施工记录

待施工。交给 Story、Entry 与 Directory 控件任务统一的打开上下文。
