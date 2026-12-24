# Task 0917 · 工具导航、目录与浏览实例

状态：待处理

## 1. 任务目标与范围

统一从目录点击到工具实例建立与位置恢复的链路。

## 2. 当前实现

editor-explorer-service、editor-directory、single-tree、browse-instance-manager 与 author-navi 共同处理目录及实例。

主责索引 0917 共 22 条。基准路径样本 `src/ui/workspace/author-bookmarks.ts`、`src/ui/workspace/author-navi.ts`、`src/ui/workspace/author-reference.ts`。关联验证样本 `tests/engineering-modularization/author-bookmarks.test.ts`、`tests/engineering-modularization/author-navi.test.ts`。

## 3. 目标设计

目录查询、展示实例、当前位置与返回历史分别有权威来源。多个筛选共用正式树，不重复构建平行目录。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。核对首次点击、加载中切换、搜索、重试、跨工具定位与返回。按请求和来源身份丢弃过期结果，分离数据构建与 DOM 行为。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/editor-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0916，只以本项实际消费的既有成果为前置。保留现有工程读写、三种版本、历史与工具跳转。测试使用隔离作者工程，不写真实工作稿。作者数据服务本身跨组交给 0933–0935。

## 6. 验收标准

大目录下首次点击能进入，旧响应不覆盖新页。不同筛选和同实体不同位置返回正确，现有 Explorer 行为回归通过。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 核对首次点击、加载中切换、搜索、重试、跨工具定位与返回。
- [ ] 大目录下首次点击能进入，旧响应不覆盖新页。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
