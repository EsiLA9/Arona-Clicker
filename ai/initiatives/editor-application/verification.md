# 0973～0977 · 编辑器应用和外层分治

游戏外壳创建一次 EditorApplication。应用持有原 EditorWorkbench 和原 StoryEditorController（具体文档行为保留），由独立 EditorNavigation 管理内部切换、位置历史、来源迟到处理和候选提交；EditorWorkbenchView 管理挂载、区域 DOM、监听、焦点、滚动；WorkbenchAuthorSources 管理作者文件读取、订阅、索引缓存。已有文档协议供静态注册使用。迁出 workbench-documents.ts 至 editor-application/documents.ts；StoryEditorHost 明确共享读模型、命令、文件和编辑器能力，不持完整 UIController。

外层才保有游戏导航、运行实例采用、资源释放和共同投影宿主；目前仍暴露一些跨应用主题/刷新衔接，后续 0987～0991 收敛。StoryEditorController 大型文档属性/数据操作仍留 0992～0996。Runtime Editor 旧恢复能力通过明确回执桥接，留 0996 整理，不承诺已退出该层。UIController 5673→4001 行，本组不是靠删除空行达成：候选切换/真实挂载/文件读身份与缓存职责迁出。共享读模型仍作为显示上下文；正式写权沿原命令。新增代码包含显式能力边界，不采用 DI 容器。

## 反例和实测
- 第一轮职责迁移 6 套 61/61。完整组 12 套 111/112；唯一失败是注入私有旧 activeWorldTarget 的测试接线失效。发现另外两套故障注入 bind 的 this 也须切到真实应用，修正后不再以错误的 this 冒充预期挂载故障。重跑这三套 16/16，通过实际候选绑定失败、原根恢复、失败重试、工具退出和定位。新只读工具不实现空 lifecycle hook，真实 Ribbon 点击、重复关闭/退出、保持游戏区域；已有注册测试验证旧监听 abort 与异常回滚。
- TypeScript 通过；架构检查通过且原新增混合环告警消失。仍保留旧巨型模块告警，待后续组处理。
- 手工浏览器最终验收在 0999。当前只读工具实验为实际挂载测试，不将样例登记到产品。

真实回归命令：
```sh
npm test -- tests/engineering-modularization/workbench-registration.test.ts tests/engineering-modularization/author-world-entity-sources.test.ts tests/engineering-modularization/r1-regressions-document-lifecycle.test.ts tests/engineering-modularization/r1-regressions-layout-recovery.test.ts tests/engineering-modularization/author-version-provider-targets.test.ts tests/ui/controller/ui-host-lifetime.test.ts tests/ui/controller/author-adoption-workflow.test.ts tests/ui/workspace/author-content-version-workbench.test.ts tests/ui/workspace/next-area-page-integration.test.ts tests/ui/theme/editor-theme-memory.test.ts tests/ui/workspace/content-columns.test.ts tests/ui/workspace/dev-navigation-routing.test.ts
```
