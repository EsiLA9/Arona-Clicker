# Task 0919 · 故事编辑会话与编辑源生命周期

状态：待处理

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

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 核对初始化与重建时机，分离来源同步和局部呈现，沿版本切换、保存和包切换转接正式调用。
- [ ] 不同工程同名故事不串，版本切换不丢当前编辑态。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
