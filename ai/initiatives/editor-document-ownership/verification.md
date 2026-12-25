# 编辑文档与工具归属（0992–0996）

| Task | 实际持有者 | 回归 |
|---|---|---|
| 0992 | StoryDocumentSession、StorySourceSession、WorkingDocumentSaveSession | 8 套件 39/39；隔离 Linked Story 1/1。旧同目标异步回执受访问代次隔离。 |
| 0993 | StoryEntryActions、StoryIdentityActions、StoryAuthoringFields | 6 套件 29 通过、1 跳过；三态直接写入拒绝。 |
| 0994 | StoryDirectoryTools | 初轮 35/37（两旧探针已删方法）；迁移真实工具后的 2 套件 11/11。二文件目录排序保留一次修订/撤销。 |
| 0995 | StoryDocumentProjection、preview-preparation | 8 套件 31/31；历史分析、试播及工作文件。 |
| 0996 | RuntimeEditorHost、collection-actions、form-drafts、apply-actions | 8 套件 30/30；实际文件、保存/采用/重启、图鉴与支付控件。 |

TypeScript、架构、差异检查已过。不是恢复旧 API：旧测试探针改为所调用的真实服务，原业务断言未删除。控制器仍有具体视图装配与交互入口，不将拆成模块等同于完全达到行数目标。后续 0997–0999 进行同口径复算、实际扩展与综合浏览器验收。
