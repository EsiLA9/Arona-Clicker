# Task 0969 · 建立唯一已提交路由并迁移读写双方

状态：待验收

## 1. 任务目标与范围

使当前页无需在业务字段冲突时重新猜测。

## 2. 当前实现

workspace/app-route.ts、workspace/workspace-navigation.ts、workspace/workspace-router.ts 与 controller/controller.ts 的 installWorkspaceRoute 分担身份读写。

## 3. 目标设计

正式导航记录只在提交点更新。旧 service、workspace 可携带业务数据或只读派生结果。历史输入在初始化边界转换一次。

## 4. 施工方案

先迁移写入者再迁移 HUD、渲染选择、局部更新和返回读取。过渡期比对两种结果并解释差异，最后删除运行期双向推导。

保持身份层级。外层进入编辑器与内层换文档分开建模。目标预览使用候选输入，不能临时污染正式状态再让全局读者猜测。检索测试夹具及旧入口构造的 PanelState，区分初始化适配和真实运行时写入。

## 5. 依赖与施工边界

顺序接续 0968，以实际消费的成果为前置。遵循 [[ai/initiatives/route-authority/README|本组设计]] 与 [[ai/initiatives/navigation-commit/runbook|连续施工总纲]]。只在真实跨页边界记录返回。enter 保留来源，replace 替换当前目标，suspend 保留可恢复业务，resume 校验后恢复，reset 重建实例根。focus 和 overlay 默认留在本页。名称可按现有 API 调整。

## 6. 验收标准

故意保留过期标签或旧 workspace 不改变正式身份。旧入口能正确启动，同页换参数、主题切换及 Next 缺页回退不多记历史。

## 7. 工作项

- [x] 从实际消费者核对上述入口、状态归属和对应测试。
- [x] 使当前页无需在业务字段冲突时重新猜测，核查实际接线及旧路径去向。
- [x] 执行第六节对照，记录结果、差异和未验项。

## 8. 施工记录

NavigationCommit 持有候选及原提交来源；正常路由解析优先唯一 workspaceNavigation.current，过期 service/workspace 不覆盖已声明身份。候选投影和正常读者区分；Next Area 命令查正式来源。 见 [[ai/initiatives/route-authority/verification]]；跨应用宿主的最终浏览器验收留 0999。
