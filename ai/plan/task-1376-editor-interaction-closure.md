# Task 1376 · 统一 Navi 选择行为并迁移独立入口

状态：待验收

## 1. 任务目标与范围

依据 1375 消除经核实的分叉，保留已共享的字段流程。独立入口逐个判定能否等价迁移。

## 2. 当前实现

src/ui/components/shared/navi.ts 中字段 session.commit 会校验并调用 provider.save。独立挂载的 NaviChooserState.commit 由调用方提供，不能假定自动继承字段校验。参照 components/shared/condition-reference-picker.ts、workspace/neo-map-discovery-picker.ts 的实际挂载与释放方式。

## 3. 目标设计

- Entry 关联剧情沿用 storyId 单值。快速确认替换一次，高级浏览不写入，明确确认才替换。未变更不重复保存。
- 适用 Init 沿用 availableInits 数组。快速追加去重，高级从现有集合开始，跨搜索与目录保留选择，取消丢弃临时变更，确认一次交付完整结果。保留既有清空和顺序语义，不扩展重复元素、排序或附加参数。
- 快速「查看全部」沿用当前查询与选择上下文。直接打开高级面板从当前字段建立等价上下文。不得另建候选缓存、搜索器、保存队列或新组件框架。

## 4. 施工方案

1. 优先复用现行 renderNaviChooser / bindNaviChooser。独立选择沿用所需展示参数，使用业务 commit。禁止挂假字段、用空保存冒充成功，或把定位和预览写成字段修改。
2. workspace/author-organization-controls.ts 从 groupRows() 定位原行，重验 current()、busy 和 authorSnapshot(id) 与 origin 的一致性。仅更新 selectedGroupPath、stageFilter 并 renderGroups()，保留空阶段与原筛选语义，禁止触发 group-save。
3. workspace/author-diagnostic-review.ts 保留 live()、busy、query/report、repair/row 校验。report.effective 必须唯一且 recordId 对应候选来源。只生成 repair-entry-story 的 showPlan，另行确认才运行 apply()。取消或过期不得生成新计划。
4. 对独立入口用可唯一还原原行的选择键，确认时重查来源与有效性。拒绝歧义、迟到结果和失效弹窗，不按显示名、裸 ID 或首条匹配。临时选择键不得写进实体。保留查询、阶段筛选和取消语义。
5. Story 专用入口有活调用时逐项验证搜索、目录、预览及选择语义，再决定复用或保留。仅移除证实无调用的界面与绑定，保留活查询函数及附件服务。

## 5. 依赖与施工边界

依赖 1375。不能等价的入口保持可用并记录缺口。不要整删 author-navi.ts 或扩大 Story 业务依赖。与 1379 协调 controller.ts、view.ts 和 document-projection.ts。 参见 [[ai/initiatives/editor-interaction-closure/README|专题约定]]。

## 6. 验收标准

补充或复用 tests/engineering-modularization/author-pack-browser/organization.ts、tests/ui/workspace/author-diagnostic-review.test.ts 和 1375 的字段测试。验证正常选择、取消、无匹配、重复身份、切包及修订过期。断言选择后具体业务结果与写入次数，定位和修复预览均为零实体写入。

## 7. 工作项

- [ ] 完成单选和集合多选的共享行为核对。
- [ ] 分别迁移或记录两处独立入口的保留证据。
- [ ] 核实 Story 专用路径去留并回写定向验证结果。

## 8. 施工记录

两独立入口共用生产 Navi chooser 及明确确认；保留父弹窗、原查询/阶段筛选、原行来源校验、零实体写入的业务边界。定向 5 文件 28 测试通过，真实 Chrome 组织/资料及 Entry 单多选测试通过。
