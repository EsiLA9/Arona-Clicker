# Task 0919 · 故事编辑会话与编辑源生命周期

状态：待验收

## 1. 任务目标与范围

为每次故事编辑建立一份可释放的会话，禁止隐式跨工程复用。

## 2. 当前实现

StoryEditorController 构造器持有 UIController，syncSource、observeWorkingSource 与 releaseWorkingSource 连接 pack-source、workspace-session 和 persistence。

主责索引 0919 共 6 条。基准路径样本 `src/ui/story-editor/controller.ts`、`src/ui/story-editor/pack-source.ts`、`src/ui/story-editor/persistence.ts`。关联验证样本 `tests/engineering-modularization/author-story-view-save.test.ts`、`tests/engineering-modularization/r1-regressions-story-forms.test.ts`。

## 3. 目标设计

故事编辑会话只持必要宿主能力，集中管理来源、当前文档、订阅、请求代次和销毁。目录、属性与预览通过会话公开操作协作。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。核对初始化与重建时机，分离来源同步和局部呈现，沿版本切换、保存和包切换转接正式调用。避免复制工作稿或二次持久化。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/editor-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0918，只以本项实际消费的既有成果为前置。保留现有工程读写、三种版本、历史与工具跳转。测试使用隔离作者工程，不写真实工作稿。作者数据服务本身跨组交给 0933–0935。

## 6. 验收标准

不同工程同名故事不串，版本切换不丢当前编辑态。关闭再开无重复订阅，保存中切页不误清其他文档。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 核对初始化与重建时机，分离来源同步和局部呈现，沿版本切换、保存和包切换转接正式调用。
- [x] 不同工程同名故事不串，版本切换不丢当前编辑态。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

- 从原 StoryEditorController.syncSource、readScopedSource、observeWorkingSource 等真实入口迁往 `src/ui/story-editor/source-session.ts`。新 StorySourceSession 持有原活跃来源的投影版本、解析请求代次、last-good catalog 缓存及真实订阅；以工作台 session、确切 workingCopies 对象和 packRecordId 为租约身份，同名记录跨工程不共享订阅。实际状态仍为原 StoryEditorState／原 BrowseInstance；没有复制、覆盖或二次持久化草稿。保留 legacy recovery 选择、活跃/parked 草稿归类、历史原型、不可用文档保留、重新载入、编辑态资格、引用作用域和来源缺失回退。延迟 readWorkingProject 由同一原 copy/请求代次去重，响应仅在原 session、当前/请求实例、实际 workingCopies/copy 与 running revision 仍一致时通知；切源/关闭释放 observer，真正结束工作台时清掉租约 owner 和来源缓存、不丢稿。原目录/explorer 公开入口仍调用实取来源，不注入第二个索引；目录级组织另由 0921 接管。
- 每个活跃 browse view 的 native 保存完成观察迁往 `working-document-save-session.ts`，使用原 AuthorViewSave 约束 exact working revision；lease 的实际身份含工作台 session、精确 workingCopies、browse state owner、pack ID/table/document ID/running revision，写入生成代次与 accepted copy 仍分别记录。仅销毁 UI 观察，不取消已受理的存储写入，不把较早保存回执误认为较晚输入已保存。关闭计划比对 accepted record 的确切副本和实际 store，保留跨打开的原 view 未保存受理记录。原 AuthorViewSave 仍是一次 native 队列；保留原 cancel/retry/failed/fenced/close plan 和版本 replacementBlocked 保护。历史绑定和 source guard 仍调用真实文档身份，并非把文件工作副本转换为新的 draft owner。
- StoryDraftPersistence 已有独立 legacy recovery 保存，保留现有 storage key、恢复和 retired 判断；workspace-session.ts 保留真正每一 BrowseInstance 的视图/滚动/访问历史和 input 记录，未把 view snapshot 当成业务文件。pack-source.ts 保留纯 source catalog/project 映射，实际读入与重建时机由 source session 接管。UIController 组合入口一次供应 AuthorFileActions，原 Story 工作文件及 legacy recovery review 不再从叶子构造 UIController adapter。StoryEditorController 仍持有作者工作台应用协调（当前工作文件位置、浏览、UI 状态），其他 domain 动作和 inspector/preview 由同组各片继续分治。
- 开工基线 4 文件 17/17 通过（author-story-view-save、r1-regressions-story-forms、author-version-provider-targets、author-story-effective-relations-ui）。真实迁移后增加 editor-frame-geometry / entity-document-close，共 6 文件 22/22；覆盖真实 Ribbon 的延迟保存、重复保存不增交易、切换三版本不丢工作稿、关闭取消、新er revision 仍可保存、同名/独立 tab、不同来源实际 Entry/Story/关系、保存/回执隔离。新 `tests/engineering-modularization/story-source-session.test.ts` 3/3，证明同 recordId 的不同工程各自绑定、旧订阅及延迟读不可发布、重复读去重、关闭重新打开仅一套订阅（及绑定测试）。最终 store receipt fence 后 native-save / document-close / source-session 3 文件 5/5；最终完整 release 清理后 view-save + source-session 2 文件 4/4。
- `node node_modules/typescript/bin/tsc --noEmit --pretty false` exit 0，`npm run check:architecture` 通过（同时施工的 action-ports/controller 混合边与超长文件仅 review，未调高门禁）。实际浏览器验收由组末统一，未声称本片全量回归。
