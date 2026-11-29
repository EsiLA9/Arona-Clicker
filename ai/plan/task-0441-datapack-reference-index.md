# Task 0441 · 作者侧公共引用识别与关系查询服务

状态：待验收

## 目标、现状和边界

交付 [M02-B](../../docs/prototype-blueprints/AC-module-blueprints-v3/02-definition-catalog.md) 的正向与反向引用查询。依赖 [[ai/plan/task-0440-datapack-definition-catalog]] 的声明目录。CLI `refs` 首先接入，供作者和 Agent 调查数据与定位来源，随后由 [[ai/plan/task-0442-datapack-reference-consumers]] 和 [[ai/plan/task-0432-editor-entity-relations]] 接入独立编辑器和 Workbench。

现有 `src/data-services/registry/runtime-content-browser.ts` 的 `buildSnapshot` 组合 `collectDefinitionReferences`、`collectOperationReferences`，由 `diagnosticFor` 生成诊断，再为匹配目标归集入向边。目前键以 `RuntimeDefinitionRef` 表示已运行的有效定义，不能表示同键多声明。普通引用规则已覆盖 Init/Area、Story/Entry 和 Spot 部分主题字段。AreaMap 的 `action.areaId/mapId` 目前按路径匹配，未核对 `kind`，普通规则未覆盖局部边端点。Operation 独立规则和 `scope: 'candidate'`、`confidence: 'inferred'` 已存在，应保留其语义。

超级图鉴及其他旧式查询界面进入 Deprecated 维护状态，现有入口继续运行。取消本任务原定的图鉴改接、新增规则同步和旧界面更新。确因共享规则变更影响现有调用时，修复实际回归即可。在施工确实触及的旧入口可加简短维护标注，指向作者侧服务并注明冻结功能建设。旧 Runtime 编辑面板只维持原有操作，其中 Datapack 编辑态入口、Draft 应用和导出仍有实际调用。现有入口的退役随替代能力和其调用方确认后另行决定。游戏时查询服务待作者侧系列模块基本完成后统一设计。

## 目标设计

基础数据服务消费 `ProjectRead` 构建的 0440 目录及调用方显式提供的依赖目录。同一次查询范围内用 `(packageRef, occurrenceId)` 区分物理声明，用 `(table, key)` 查找逻辑目标。返回出向和入向关系、字段相对路径与可证实的源文件定位、原值、目标类型、作用域、置信度、候选声明及解析状态。查询结果对应这次输入，未来 Draft 消费者可显式提交自己的只读投影。0441 首批仅交付导入源查询，现有 Runtime 端口、快照、缓存与展示结构均不构成新服务合同。

## 施工方案

1. 从两个现有提取器及其测试梳理 Condition、Effect、Story、Entry、Operation 已覆盖的字段、分支和候选规则，复用领域逻辑及可独立提取的实现。按作者声明的上下文组织提取、匹配及入/出向索引，允许重构共享规则。同步核对已消费普通提取器的 Story `relations-model.ts` 与 `authoring/story-identity.ts`，保持潜在调用、Flag 与重命名影响分析的现有行为。
2. AreaMap 的 `areaId/mapId` 按 `attemptAreaTravel` 与 `openMap` 分别识别。对 `edges[].fromNodeId/toNodeId` 在该地图**当次声明的** `nodes` 列表中解析，重名的另一地图和同键的另一声明不可误入候选。覆盖 Init.defaultAreas、Area.initId/defaultSpots/navigationMapId、Spot.areaId/色组、Story.startContext、Active/Passive Entry.storyId/availableInits、AreaMap 图片。记录已继承的复杂字段覆盖与置信度，动态语义无确切规则时标未查或候选。
3. 源定位优先拼接 `DefinitionRecord.source.documentPointer` 和已知字段段并做 RFC 6901 转义。旧 Entry 派生字段及无法证明能映射回原文的字段保留相对路径与声明级定位。禁止把合并后数组下标拿回源文件使用。对多个匹配声明返回歧义，对不完整范围内没有候选的请求返回未核实。唯一命中附覆盖状态。反向查询分别标出准确边与可能候选边。
4. 在 0440 的 CLI 接 `refs <输入> --table <表> --id <键> --direction in|out|both`，同键多声明可以按 `--occurrence` 细查，并输出指向每条声明的文件及字段。CLI 通过现有作者项目读取入口执行只读查询，状态与未查范围从共同结果返回。

## 验收

用实际 CLI 从 addition-test 的 `addition-test:activestory:welcome` 正查 `addition-test:story:welcome`，从后者反查入口，源定位到 `02-story.json#/activeStories/0/storyId`。Story 再正查 Area。用 `base:area-map:schale_office` 的 `schale_main` 节点核对真实 travel 边。用测试副本补 `openMap`、inspect 附带无效字段、两个地图存在同名节点及本图缺少端点的反例。覆盖同键两处、坏文件、未提供依赖、字段只能到声明级，以及继承的 Condition、Effect 和 Operation 已确认边、推断边和候选边。共享代码受影响时运行相应 Runtime、Story 关系或重命名回归，验证旧行为仍可用。

## 工作项

- [x] 继承有效领域规则，交付作者侧解析与双向邻接查询，纠正 AreaMap 联合动作及局部边。
- [x] 接作者目录和 CLI，验证物理声明区分、来源定位与覆盖状态。

## 施工记录

已实现 `src/data-services/authoring/reference-index.ts:createReferenceIndex` 和 CLI `refs`。复用两个共享提取器，以声明身份区分局部上下文。旧 Entry 逐条沿用现有迁移，`activation.when.storyId` 可证实时回到 `pushAfterStory`，遇到无法确认的键路径降级到声明。增加 Story、Entry 和 StoryDirectory 的显式归档边。

通过 addition-test 检查 welcome 正反查及字段位置，使用 Base 的夏莱地图核对 travel 边和本图端点。添加 Base 为显式依赖后，scanner 的信用点引用返回两个实际声明。回归覆盖坏文件、缺依赖、歧义、候选、Condition、Effect、Operation 以及旧图鉴和 Story 重命名。
