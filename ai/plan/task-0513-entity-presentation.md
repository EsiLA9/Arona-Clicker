# Task 0513 · 图片资源显示与标签

状态：待处理

## 交付与依赖

[高级编辑器实体分区与逐类编辑](../initiatives/workbench-entities/README.md) · 0504 后补齐特殊键写入。复用 0503 的分区描述和 0504 的文档生命周期。

表现 / 图片、资源显示、标签。负责 `pics`、`resourceDisplays`、`tags`。

## 建设路径

从 authoring/definition-catalog.ts 已有取键逻辑追到 datapack/working-definitions.ts 的 id 限制。为 resourceDisplays 提取按表取键并用于查重、定位、创建、替换和回读。实体路径沿 entity-file-layout.ts。pics 与 tags 保持原 id。

图片中栏编辑 src、label，右栏按包预览，加载失败保留路径；资源显示编辑 label、order，resourceId 作主键；标签依 common.ts 编辑并显示使用方。搜索同时匹配展示名和原键。角色档案可打开图片，资源显示只描述资源。

## 接入与失败处理

在 /game 通过 EditorWorkbench 的 Explorer 提供左树，沿 Controller 的实例切换进入中栏。以 0493 成功装载范围为通用入口。普通包只读，编辑态按来源记录与修订写入工作副本。标签 parent 可跨包，遇环截断并保留原键。列表筛选与折叠不修改数据。保留未展示字段，失效引用显示原键，0500 回填前复查类型和范围。切换时保存选中子项与输入现场，迟到结果不得更新新实例；冲突保留草稿并给出来源路径。硬保存与运行状态沿用 0494。

## 验收

基础包 5 图片、2 资源显示及 addition_test 的 3 标签逐类读写。新建和修改显示后文件无额外 id，同包重复键阻止覆盖，跨包同键分开。坏图片不影响下一项预览，旧加载回调不串图。

通过 npm test 运行相关行为回归，以实际来源重读结果核对写入边界。在 /game 记录可重放的操作、实际结果与未验项，负责人体验另记。
