# Task 1271 · 统一已加载包的编辑器准入规则

状态：待验收

## 1. 任务目标与范围

从实际加载快照按精确包记录建立唯一准入判断。读权限、写权限与版本可用性分开。

## 2. 当前实现

src/ui/workspace/runtime-pack-source.ts 的 editorPackSources 在运行来源外追加全部 editing 包及依赖；配置 enabledIds 与已采用来源可能不同。

## 3. 目标设计与施工方案

核实运行来源发布、恢复、采用成功与失败的时点。优先复用现有运行快照和修订，禁止按 modName、包库唯一候选、editingMode 或待采用配置扩大范围。无可信来源时拒绝并提供重试。包管理仍可管理库与正式采用。

### 施工复核要点

正式采用快照是准入依据。核实 runtime.ts 的 getRunningPackSources() 对 temporary、预览覆盖和缺失记录的处理。试播期间维持原正式集合，不把临时来源加入，也不误撤原记录。启用草案、上次成功记录、库内唯一候选都不能单独授权。只在正式采用成功后发布新集合。授权键用精确 packRecordId，工作稿修订单独判断。

## 4. 依赖与施工边界

1262 交付后，可与 1270 并行。遵循 [[ai/initiatives/editor-preflight/README|来源隔离与交接复验]]，禁止提前退役或修改用户原始存档。

## 5. 验收标准

同 Mod 两份记录只认已加载的那份。已启用待采用不可打开，采用失败维持原集合。已加载只读包不能因同名编辑副本获得写权。列出唯一准入服务与实际消费者。

## 6. 工作项

- [x] 统一已加载包的编辑器准入规则
- [x] 记录实际修订、验证入口、结果及未覆盖项

## 7. 施工记录

3eeb671e、a82017e2 实装正式采用记录准入：runtime.ts getEditorPackSources() 发布当前正式集合；runtime-pack-source 和 UI Host 消费精确 recordId、editingMode。author-unadopted-source 等四项验证实际 A→B→A、待采用 C、失败保留 A、只读与工作稿不影响运行。最终 bd3037a7 全仓通过；正式 /game 的真实 B 拒绝、正式采用 B 后可编辑、再采用 A 保留原件已通过。
