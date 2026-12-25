# Task 0994 · 独立 Story 与 Entry 目录操作

状态：待验收

## 1. 任务目标与范围

让目录管理与文档内容编辑分别演进。

## 2. 当前实现

story-editor/controller.ts 的 buildDirectoryManagement、editEntryCatalog 同时涉及目录呈现及修改。

## 3. 目标设计

目录工具负责树、筛选和选中目标。正式关系由现有作者数据接口维护，文档仅接收定位与失效通知。

## 4. 施工方案

追踪移动、改名、删除及失败恢复。沿用统一目录树，处理多处引用、当前节点消失和版本切换，删除重复构树路径。

目录树可直接请求打开有类型的文档目标。保持工作台内部定位，不把筛选、树节点开合和文档选区提升为游戏路由。

## 5. 依赖与施工边界

顺序接续 0993，以实际消费的成果为前置。遵循 [[ai/initiatives/editor-document-ownership/README|本组设计]] 与 [[ai/initiatives/navigation-commit/runbook|连续施工总纲]]。保留三版本记忆、非当前态只读、首次点击加载、失败原位重试、延迟保存回执和版本分析。避免每个字段一个类。按共同变化的属性族分片，允许复用现有会话和普通函数。

## 6. 验收标准

目录变化后选中与展开可解释，非法变更不留下半棵树。切换工具与版本不串目录或误写只读来源。

## 7. 工作项

- [x] 从实际消费者核对上述入口、状态归属和对应测试。
- [x] 让目录管理与文档内容编辑分别演进，核查实际接线及旧路径去向。
- [x] 执行第六节对照，记录结果、差异和未验项。

## 8. 施工记录

实际目录实例的创建、三版本投影、统一 `createStoryDirectoryManagement` 树、归档/移动/目录验证、Entry catalog 及目录身份同步迁入 `StoryDirectoryTools`。正式 Workbench provider、Ribbon 和打开文档消费者直接调用工具所有者，不保留旧总控转发入口。沿原 author copy 写入与事务/撤销；历史投影无管理写绑定。目录引用解析的异步读取按 workbench session、活动 browse、resource 和 copy 归属合并；离开后读结果可留缓存而不能重绘新页。

StoryEditorController 2910→2378。首轮 7 套件 35/37，两个失败为原测试 spy 已删除的 buildDirectoryManagement；修订为真实 DirectoryTools 调用后 2 套件 11/11。实际 World/Story 自动保存、采用后回游和精确重启、跨两个文件目录顺序的一次修订和一次撤销等业务通过。TypeScript、架构、diff 通过。
