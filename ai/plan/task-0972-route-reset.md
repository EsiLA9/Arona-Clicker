# Task 0972 · 隔离世界线、实例与渲染器切换

状态：待验收

## 1. 任务目标与范围

让换档和重建实例后旧返回记录不能复活。

## 2. 当前实现

controller/controller.ts 的 nextGameOwner、openNextSystemService 与 workspace/next-page-host.ts 共同涉及 owner、selector 和 renderer。

## 3. 目标设计

新实例正式采用后才重置导航根，清除旧候选与订阅。同实例换主题或渲染器保留业务身份。

## 4. 施工方案

追踪加载成功、加载失败、重新进入同世界线及回选择器。为恢复目标失效设置现有安全落点，清退通过 renderer 判断页面身份的分支。

设置两个不同失败点。新实例采用前失败保留原实例和历史。正式采用成功后首帧失败，从新实例重建可操作页面，不能恢复旧实例的返回记录，也不能再次加载同一存档。

## 5. 依赖与施工边界

顺序接续 0971，以实际消费的成果为前置。遵循 [[ai/initiatives/route-authority/README|本组设计]] 与 [[ai/initiatives/navigation-commit/runbook|连续施工总纲]]。只在真实跨页边界记录返回。enter 保留来源，replace 替换当前目标，suspend 保留可恢复业务，resume 校验后恢复，reset 重建实例根。focus 和 overlay 默认留在本页。名称可按现有 API 调整。

## 6. 验收标准

同世界线两个存档交替加载不串历史。加载失败原页可返回。Next→Legacy→Next 保留允许恢复的焦点与唯一会话。

## 7. 工作项

- [x] 从实际消费者核对上述入口、状态归属和对应测试。
- [x] 让换档和重建实例后旧返回记录不能复活，核查实际接线及旧路径去向。
- [x] 执行第六节对照，记录结果、差异和未验项。

## 8. 施工记录

EditorReturn 记录真实 owner 而非仅 Init ID；旧实例回执不得操纵新实例，来源重置和服务镜像同步。保留 Next 偏好。 见 [[ai/initiatives/route-authority/verification]]；跨应用宿主的最终浏览器验收留 0999。
