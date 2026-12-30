# Task 1279 · 核对旧协议消费者与现行职责

状态：待处理

## 1. 任务目标与范围

确认哪些旧协议调用可以退出，哪些仍保护现行工作。为 1263 提供具体到符号的处理意见。

## 2. 当前实现

从 ui/main.ts 的 retireLegacyAuthoring 追入 runtime.ts、runtime-ui-host.ts、package-library.ts、pack-storage.ts 和 pack-working-files.ts。fileOnlyAuthoring、legacyAuthoringRetired 同时影响旧存储、整包直写和会话能力。Story document-session.ts 的 save 还负责结束行内输入。

## 3. 目标设计

逐处记录调用方、触发条件、现行副作用、保留位置和验证手段。区分正式 /game、临时会话、测试宿主及真正不可达分支。分别判定保留正式行为、先拆分、可退出、缺证。禁止将布尔值整体替换。

## 4. 施工方案

追踪 Story save、persist、prepareTransition 以及 Runtime flushRuntimeEditorDraft 到输入、挂起、文件提交和恢复。核对 runtime-draft 注册、恢复树与旧弹窗的实际可达性。检查 openGameLibrary 的构造参数及非正式升级分支对 work: 键范围的处理，确保后续变更不会激活删除。用既有测试补足关键反例。

## 5. 依赖与施工边界

承接 1277，与 1278 并行。以调查和测试为主，必要时仅整理现行职责，保持行为不变并单独记录差异。禁止删除旧协议、改变数据库版本、触碰真实存储或重试旧拒绝方案。

## 6. 验收标准

证明组合输入期间不误提交，离开时正常结束输入，失败保留原稿可重试，历史与旧实例不可写，整包直写受阻，临时会话不扩大权限。逐项关联证据，未验证项转交 1280。禁止空实现、假成功或清挂起状态。

## 7. 工作项

- [ ] 追踪启动、存储、权限与旧路由
- [ ] 核对输入和保存生命周期，交付消费者清单

## 8. 施工记录

待施工。
