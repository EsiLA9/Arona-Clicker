# 1261 · 正式入口冷启动、作者工作和真实导入回读

以 7db2900e 当前运行源码、真实 Vite /game、两个独立临时 Edge profile 执行。没有读取实际用户浏览器资料；只使用测试包。现行服务均正常启动。操作入口采用游戏选择 Init、设置进入高级编辑器、包管理创建及采用 A；B 为另一份同 Mod 同 ID 未采用的工作副本。

## 第一旅程

1. B 的 Init/Area/Story 打开的是 B 文件而非已采用 A；确认前置高级选择器可开、取消而不改变值。现行父子候选/失败保护的更深分支另见 1241、1259。
2. 编辑 B 的 Init 说明，真实自动保存一次 r1。再改说明，精确定位 B 的下一份 author-receipts 原生 IndexedDB 请求，在请求 success 后对真实事务 abort（不是替换工作副本或伪造保存回执）。磁盘 head、文件、receipt、其他记录均与事务前深比较相等；UI 明确 failed，新原文保留。
3. 切到 Area 后返回原 Init 实例，原文仍在；点击真实重试控件。B 最终 revision=2、saved=2、IndexedDB head=2、dirty=false，邻居 Area 与其他包原件相同。
4. 历史基线显示精确原文且禁编辑、不提供冒充当前引用的跳转，返回当前值正确；B Story 真实试演并返回原实例。
5. 通过当前工具导出 B 的实际 editing ZIP，独立读取两个原始文件 Init/Area，比对确切 ID 和字节；刷新正常重开 B，内容精确。A 与运行中的游戏状态全等。

证据：.test-artifacts/neo1261-production-journey-result.json；实际 .test-artifacts/neo1261-production-journey-editing.zip（2.73MB）；对应 first-saved、native-save-failed、retry-persisted、history-origin、story-preview、exported、reopened 七张截图。浏览器异常 0。

## 第二旅程 · 真实导入独立回读

另一个全新隔离正式 /game 以实际包管理入口导入第一旅程输出的 editing ZIP，创建新的 B 包记录，保持 enabled=false，不采用。真实作者文件的 Init 与 Area 和 ZIP 原始 bytes 一致，导入 Init fileRevision=1，Area=0，record head=1/revision=1/saved=1；冷重载后仍完全一致。原 A 与运行状态保持不变。

证据：.test-artifacts/neo1261-import-readback-result.json，editing-import、areas-imported、inits-imported 截图；浏览器异常 0。

## 旧协议及边界

真实 profile 中测试哨兵 acprogram_story_editor_drafts、acprogram_runtime_editor_draft 原值不变；两次旅程对这两旧键所观测 get/set/remove 均为空，并实际断言。没有关闭、阻断或改写现行服务来伪造独立；注入仅为精确测试一次现行原生事务失败，生产代码未因专项修改。1249另有无旧键profile 与哨兵profile 对照，1259另验冲突/迟到回执/精确删除保护。

这证明所走正式路径的真实业务独立，不宣称所有混合模块无旧分支，不保证浏览器崩溃、断电的异步保存，也不代替负责人审美与手工验收。物理退役后的复验尚未执行，另需 1262 技术裁定和负责人操作授权。
