# Task 1347 · 稳定只读依赖的项目缓存身份

状态：待验收

## 1. 任务目标与范围

避免相同正式只读依赖因每次克隆而反复编译。

## 2. 当前实现

WorkbenchAuthorSources.worldAuthoringSources 以 fixed.datapack 对象身份判定命中。runtime-ui-host.ts 和 runtime-ui-read-model.ts 存在克隆边界，项目对象变化会继续影响上层索引。

## 3. 目标设计

优先复用已发布且能证明内容不变的来源身份。区分正式代次、记录和内容版本。证据不足时安全重建，保留数据隔离。

## 4. 施工方案

先经真实 host 测可编辑 A 与只读 D。连续读取并修改 A，记录 D 取包、编译和索引构建次数。尽量在深拷贝前命中。复测同 ID 更换内容、撤权、重新采用和销毁。

## 5. 依赖与施工边界

独立，可与 1341、1344 并行。不得共享可变 Registry、每次序列化全包或以 modName 单独作为键。 遵循 [[ai/initiatives/author-source-correctness/README|专题约定]]。

## 6. 验收标准

稳定 D 不重复编译，变更后首次访问仅重建一次，退出作用域释放引用。A 的新修订仍可及时查询。报告相同样本前后计数与耗时，不冻结机器耗时阈值。

## 7. 工作项

- [x] 测量真实克隆路径
- [x] 修复缓存并验证失效与释放

## 8. 施工记录

实际 Runtime host/read model 的采用 A 与只读 D，六次连续查询的 D 完整包读取、编译及索引次数均由 6 降到 1；本次样本前 15.18ms、后 2.06ms（不设耗时阈值）。基于发布向量与 exact library owner 未变才复用冻结来源行，缓存于取包前命中。A 修改保存不使 D 重编译；同 ID 内容变化重新读取/编译一次，退出后不再读，重新采用或释放后首读重建，后续稳定。固定依赖缓存不共享可变 Registry。author-source-coalescing.test.ts 2/2。
