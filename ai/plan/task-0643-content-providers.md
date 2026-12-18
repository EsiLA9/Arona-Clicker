# Task 0643 · 迁移 Story、Entry、World、实体与文件工具并退出历史投影

状态：待处理

## 1. 任务目标与范围

把所有提供版本切换的业务组件接到同一文档服务，删除单独构造的历史编辑器。以跨文件 Entry → Story 为首条完整交付线，再逐类迁移。

## 2. 当前实现

src/ui/story-editor/controller.ts 的 historicalBusinessProjection 与 historicalDirectoryViews、historical-view.ts 的 mergeFragments([]) 和节点白名单构造独立展示环境。runtime-editor/world-browser.ts、workspace/entity-workbench.ts 各自提取历史值。pack-working-files.ts 与 pack-working-definitions.ts 各自实例化选择器。

## 3. 目标设计

Story 与 Entry 走既有普通组件的字段和节点映射。当前可写草稿从工作副本受理，历史值经同一只读数据适配进入同一布局。不得把历史值注册成可自动保存的草稿。节点类型、入口字段、资源说明只维护一套。关联剧情使用 0637 的打开入口，显示普通 ID，无“打开当前编辑”旁路。历史 Entry 不要求 Story 与其同文件，B 已选择上次可运行时点击必须展示 B 所选值。

世界、实体、设置与目录复用各自正常投影。目录结构浏览、搜索命中、资源查看和选区切换照常工作；重命名、归档、重排按实际写入对象检查权限。左树保持当前工程的导航范围，不随活动历史文档缩成历史文件清单。声明工具使用同一个管理器；原始文件、多声明文件、非结构化资源仅提供明确的文件操作，不能让一次文件浏览覆盖所有声明选择。无声明身份时不伪造 ContentId。

移除历史专属临时 Registry、草稿、引用按钮、原文包裹、样式分支和多余监听。保留正常组件所需的只读属性和文件工具自身的原文查看。格式异常用既有组件错误位显示定位与原因，不拼当前字段补齐历史。

## 4. 施工方案

按 Story/Entry、世界与实体、设置与目录、工作文件和声明工具分批替换。每批列明生产入口、退役符号和行为测试。复查 author-linked-story-navi、author-version-provider-targets、author-integrated-buttons 及 author-story-view-save 测试。最后查全仓 historicalStoryProjection、authorVersionRow、AuthorFileVersionSelection 和 data-author-semantic-reference 的剩余用途。

## 5. 依赖与施工边界

依赖 0640–0642。禁止制作通用万能表单、大改美术主题、借迁移增加新业务编辑器或把物理文件与声明混设。若有仍需的文件只读工具，记录其入口和职责。

归属 [[ai/initiatives/editor-content-versions/README|高级编辑器统一内容服务]]。本任务不要求兼容旧实现。

## 6. 验收标准

在 /game 分别打开 Story、两类 Entry、World、实体、设置、目录及工作声明，记录各模式下字段、引用、浏览、写入和确认结果。对相同值比较布局，历史大文件末尾节点可选。A1 引用 B2 后可试播、返回 A1，普通编辑 B 不改 A。无声明工具不出现误导性声明回退按钮。

## 7. 工作项

- [ ] 迁移剧情与入口
- [ ] 迁移世界、实体与其他工具
- [ ] 移除重复历史展示并留逐类证据

## 8. 施工记录

待施工。
